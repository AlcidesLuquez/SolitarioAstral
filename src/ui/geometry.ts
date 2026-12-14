/**
 * Geometría de la mesa, pura y testeable: tamaño de carta, nivel de detalle, posición de cada
 * pila y de cada carta. Sabe de `LayoutDescriptor` y de cartas boca arriba/abajo, no de
 * variantes.
 */
import type { Card, LayoutDescriptor, Pile, PileSlot } from '../engine';
import type { CardDetail } from '../design/card';

export const CARD_RATIO = 1.4; // alto / ancho (5:7)

export interface GeometryParams {
  readonly width: number;
  readonly height: number;
  /** Debajo de este ancho de carta se usa el nivel compacto. */
  readonly compactBelow: number;
  /** Fracción del alto que queda visible al solapar (de los tokens). */
  readonly stripFull: number;
  readonly stripCompact: number;
  readonly stripFaceDown: number;
  /** Ancho máximo de carta (tablets y escritorio). */
  readonly maxCardWidth?: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface CardPlacement {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly pileId: string;
  readonly index: number;
  /** Tapada por completo por la carta siguiente (sin sombra, para que no se acumulen). */
  readonly buried: boolean;
}

export interface Geometry {
  readonly cardW: number;
  readonly cardH: number;
  readonly detail: CardDetail;
  /** Rectángulo base de cada pila (donde va su primera carta / la runa vacía). */
  readonly slots: ReadonlyMap<string, Rect>;
  /** Zona de cada pila incluidas sus cartas desplegadas (para soltar y para tocar). */
  readonly zones: ReadonlyMap<string, Rect>;
  readonly cards: ReadonlyMap<string, CardPlacement>;
}

const PAD = 6;
const GAP_RATIO = 0.08; // separación entre columnas, relativa al ancho de carta
const ROW_GAP_RATIO = 0.14; // separación entre filas, relativa al alto de carta
const FAN_RIGHT_RATIO = 0.26; // desplazamiento del abanico horizontal (waste de a 3)
/** Cartas solapadas que una columna tiene que poder mostrar sin comprimir, si el layout no dice. */
const DEFAULT_FAN_DEPTH = 5;

/** Ancho de carta que entra a lo ancho y a lo alto de la mesa. */
export function fitCardWidth(layout: LayoutDescriptor, p: GeometryParams): number {
  const cols = layout.columns;
  const byWidth = (p.width - 2 * PAD) / (cols + (cols - 1) * GAP_RATIO);
  const rows = new Set(layout.slots.map((s) => s.row)).size;
  const fanned = layout.slots.some((s) => s.fan === 'down');
  const heightUnits =
    rows +
    (rows - 1) * ROW_GAP_RATIO +
    (fanned ? (layout.fanDepth ?? DEFAULT_FAN_DEPTH) * p.stripFull : 0);
  const byHeight = (p.height - 2 * PAD) / (heightUnits * CARD_RATIO);
  return Math.max(16, Math.floor(Math.min(byWidth, byHeight, p.maxCardWidth ?? 130)));
}

function fanDownOffsets(
  cards: readonly Card[],
  cardH: number,
  available: number,
  stripUp: number,
  stripDown: number,
): number[] {
  // Desplazamiento de cada carta respecto de la anterior (la primera, 0).
  const raw = cards.map((_card, i) =>
    i === 0 ? 0 : (cards[i - 1]?.faceUp ? stripUp : stripDown) * cardH,
  );
  const needed = raw.reduce((a, b) => a + b, 0);
  if (needed <= available || needed === 0) return raw;
  // Se comprime primero lo boca abajo (hasta 4px) y después, proporcionalmente, lo demás.
  const minDown = Math.min(4, stripDown * cardH);
  const downIdx = raw.map((_, i) => i > 0 && !(cards[i - 1]?.faceUp ?? false));
  const downTotal = raw.reduce((a, v, i) => a + (downIdx[i] ? v : 0), 0);
  const downSaving = downTotal - downIdx.filter(Boolean).length * minDown;
  if (needed - downSaving <= available) {
    const factor = (downTotal - (needed - available)) / downTotal;
    return raw.map((v, i) => (downIdx[i] ? v * factor : v));
  }
  const squeezed = raw.map((v, i) => (downIdx[i] ? minDown : v));
  const upTotal = squeezed.reduce((a, v, i) => a + (downIdx[i] ? 0 : v), 0);
  const upAvail = Math.max(0, available - (needed - downSaving - upTotal));
  const factor = upTotal > 0 ? upAvail / upTotal : 1;
  return squeezed.map((v, i) => (downIdx[i] ? v : v * factor));
}

export function computeGeometry(
  layout: LayoutDescriptor,
  piles: readonly Pile[],
  p: GeometryParams,
): Geometry {
  const cardW = fitCardWidth(layout, p);
  const cardH = Math.round(cardW * CARD_RATIO);
  const gap = Math.max(3, Math.round(cardW * GAP_RATIO));
  const rowGap = Math.round(cardH * ROW_GAP_RATIO);
  const detail: CardDetail = cardW < p.compactBelow ? 'compact' : 'full';
  const stripUp = detail === 'full' ? p.stripFull : p.stripCompact;

  const boardW = layout.columns * cardW + (layout.columns - 1) * gap;
  const left = Math.max(PAD, Math.floor((p.width - boardW) / 2));
  const top = PAD;
  const rowY = (row: number): number => top + row * (cardH + rowGap);

  const slots = new Map<string, Rect>();
  const zones = new Map<string, Rect>();
  const cards = new Map<string, CardPlacement>();
  const pileById = new Map(piles.map((pile) => [pile.id, pile]));

  layout.slots.forEach((slot: PileSlot, slotIndex) => {
    const x = left + slot.column * (cardW + gap);
    const y = rowY(slot.row);
    slots.set(slot.pileId, { x, y, w: cardW, h: cardH });
    const pileCards = pileById.get(slot.pileId)?.cards ?? [];
    const zBase = slotIndex * 200;
    let zone: Rect = { x, y, w: cardW, h: cardH };

    if (slot.fan === 'down') {
      const available = p.height - PAD - y - cardH;
      const offsets = fanDownOffsets(pileCards, cardH, available, stripUp, p.stripFaceDown);
      let cy = y;
      pileCards.forEach((card, i) => {
        cy += offsets[i] ?? 0;
        cards.set(card.id, {
          x,
          y: cy,
          z: zBase + i,
          pileId: slot.pileId,
          index: i,
          buried: false,
        });
      });
      zone = { x, y, w: cardW, h: Math.max(cardH, cy - y + cardH) };
      // La zona de una columna llega hasta abajo: soltar "debajo" de la última carta vale.
      zone = { ...zone, h: Math.max(zone.h, p.height - y) };
    } else if (slot.fan === 'right') {
      const visible = Math.min(slot.maxVisibleFan ?? 1, pileCards.length);
      const firstFanned = pileCards.length - visible;
      pileCards.forEach((card, i) => {
        const shift = i > firstFanned ? (i - firstFanned) * cardW * FAN_RIGHT_RATIO : 0;
        cards.set(card.id, {
          x: x + shift,
          y,
          z: zBase + i,
          pileId: slot.pileId,
          index: i,
          buried: i < firstFanned,
        });
      });
      const extra = Math.max(0, visible - 1) * cardW * FAN_RIGHT_RATIO;
      zone = { x, y, w: cardW + extra, h: cardH };
    } else {
      pileCards.forEach((card, i) => {
        cards.set(card.id, {
          x,
          y,
          z: zBase + i,
          pileId: slot.pileId,
          index: i,
          buried: i < pileCards.length - 1,
        });
      });
    }
    // Margen de tolerancia para soltar: media separación alrededor.
    zones.set(slot.pileId, {
      x: zone.x - gap / 2,
      y: zone.y - rowGap / 2,
      w: zone.w + gap,
      h: zone.h + rowGap,
    });
  });

  return { cardW, cardH, detail, slots, zones, cards };
}

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Entre los destinos legales, el que más se superpone con la carta arrastrada. */
export function bestDropTarget(
  dragged: Rect,
  targets: readonly string[],
  zones: ReadonlyMap<string, Rect>,
): string | null {
  let best: string | null = null;
  let bestArea = 0;
  for (const id of targets) {
    const zone = zones.get(id);
    const area = zone ? overlapArea(dragged, zone) : 0;
    if (area > bestArea) {
      best = id;
      bestArea = area;
    }
  }
  return best;
}
