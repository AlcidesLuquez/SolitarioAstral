/**
 * Renderer genérico de la mesa. Dibuja las pilas que describe el `LayoutDescriptor` y las cartas
 * del estado, sin saber qué variante es. Las cartas son elementos persistentes (por id): al
 * cambiar el estado se reposicionan con animaciones FLIP (solo `transform` y `opacity`).
 */
import type { Card, EmptyHint, GameState, LayoutDescriptor } from '../engine';
import { compactThresholdPx, createCardElement, type CardDetail } from '../design/card';
import { cardBackName, cardName, type Locale } from '../design/labels';
import { computeGeometry, type Geometry, type Rect } from './geometry';
import type { Translator } from './i18n';
import { normalizeCursor, type Cursor } from './keyboard-nav';

const SVG_NS = 'http://www.w3.org/2000/svg';

export type RenderMode = 'instant' | 'animate' | 'deal';

/** Alto que se deja libre abajo para el panel de victoria. */
const VICTORY_PANEL_RESERVE = 150;

interface CardEl {
  readonly wrap: HTMLDivElement;
  readonly inner: HTMLDivElement;
  faceUp: boolean;
  detail: CardDetail | null;
  locale: Locale | null;
  x: number;
  y: number;
  z: number;
}

const RUNE_OF: Readonly<Record<EmptyHint, string>> = {
  foundation: 'rune-foundation',
  king: 'rune-king',
  any: 'rune-any',
  stock: 'rune-stock',
  cell: 'rune-cell',
};

function cssNumber(style: CSSStyleDeclaration, name: string, fallback: number): number {
  const value = Number.parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

/** Duración de un token (`220ms` o `0.22s`) en milisegundos. */
function cssDuration(style: CSSStyleDeclaration, name: string, fallback: number): number {
  const raw = style.getPropertyValue(name).trim();
  if (raw.endsWith('ms')) return Number.parseFloat(raw);
  if (raw.endsWith('s')) return Number.parseFloat(raw) * 1000;
  return fallback;
}

function translate(x: number, y: number): string {
  return `translate3d(${String(x)}px, ${String(y)}px, 0)`;
}

export class Board {
  readonly element: HTMLDivElement;
  private readonly slotLayer: HTMLDivElement;
  private readonly highlightLayer: HTMLDivElement;
  private readonly cardLayer: HTMLDivElement;
  private readonly cursorLayer: HTMLDivElement;
  /** Teclado: carta señalada y cartas levantadas (se dibujan sobre las cartas). */
  private cursor: Cursor | null = null;
  private selection: Cursor | null = null;
  private readonly cardEls = new Map<string, CardEl>();
  private slotEls = new Map<string, HTMLDivElement>();
  private layout: LayoutDescriptor | null = null;
  private state: GameState | null = null;
  private geometry: Geometry | null = null;
  private translator: Translator;

  constructor(parent: HTMLElement, translator: Translator) {
    this.translator = translator;
    this.element = document.createElement('div');
    this.element.className = 'board';
    this.element.setAttribute('role', 'group');
    this.slotLayer = this.layer('board__slots');
    this.highlightLayer = this.layer('board__highlights');
    this.cardLayer = this.layer('board__cards');
    this.cursorLayer = this.layer('board__cursor');
    parent.appendChild(this.element);
    this.updateLabels();
  }

  private layer(className: string): HTMLDivElement {
    const el = document.createElement('div');
    el.className = className;
    this.element.appendChild(el);
    return el;
  }

  get currentGeometry(): Geometry | null {
    return this.geometry;
  }

  setTranslator(translator: Translator): void {
    this.translator = translator;
    this.updateLabels();
    if (this.state && this.layout) this.render(this.state, this.layout, 'instant');
  }

  private updateLabels(): void {
    this.element.setAttribute('aria-label', this.translator.t('board'));
  }

  /** Duraciones de los tokens (0 con `prefers-reduced-motion`). */
  motion(): { fast: number; medium: number; slow: number } {
    const style = getComputedStyle(document.documentElement);
    return {
      fast: cssDuration(style, '--motion-fast', 150),
      medium: cssDuration(style, '--motion-medium', 220),
      slow: cssDuration(style, '--motion-slow', 300),
    };
  }

  /** Índices grandes siempre (nivel compacto a cualquier tamaño): accesibilidad. */
  private largeIndices = false;

  setLargeIndices(enabled: boolean): void {
    this.largeIndices = enabled;
  }

  /** Reverso y orla elegidos (coleccionables). Fuerza a redibujar las cartas en el próximo render. */
  private back = 'classic';
  private orla = 'none';

  setCosmetics(back: string, orla: string): void {
    if (back === this.back && orla === this.orla) return;
    this.back = back;
    this.orla = orla;
    for (const el of this.cardEls.values()) el.detail = null;
  }

  /** Qué cartas se dibujan atenuadas (lo decide la app; la mesa no conoce las reglas). */
  private dimmer: ((state: GameState) => ReadonlySet<string>) | null = null;
  private dimmed: ReadonlySet<string> = new Set();

  setDimmer(dimmer: ((state: GameState) => ReadonlySet<string>) | null): void {
    this.dimmer = dimmer;
  }

  private measure(layout: LayoutDescriptor, state: GameState): Geometry {
    const style = getComputedStyle(document.documentElement);
    return computeGeometry(layout, state.piles, {
      width: this.element.clientWidth,
      height: this.element.clientHeight,
      compactBelow: this.largeIndices
        ? Number.POSITIVE_INFINITY
        : compactThresholdPx(document.documentElement),
      stripFull: cssNumber(style, '--card-index-strip-full', 0.34),
      stripCompact: cssNumber(style, '--card-index-strip-compact', 0.31),
      stripFaceDown: cssNumber(style, '--card-facedown-strip', 0.1),
    });
  }

  private ensureSlots(layout: LayoutDescriptor): void {
    if (this.layout === layout) return;
    this.slotLayer.replaceChildren();
    this.slotEls = new Map();
    for (const slot of layout.slots) {
      const el = document.createElement('div');
      el.className = `slot slot--${slot.kind}`;
      el.dataset['pile'] = slot.pileId;
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'slot__rune');
      svg.setAttribute('viewBox', slot.emptyHint === 'stock' ? '0 0 30 30' : '0 0 20 30');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG_NS, 'use');
      use.setAttribute('href', `#${RUNE_OF[slot.emptyHint]}`);
      svg.appendChild(use);
      el.appendChild(svg);
      this.slotLayer.appendChild(el);
      this.slotEls.set(slot.pileId, el);
    }
    this.layout = layout;
  }

  private createCardEl(card: Card): CardEl {
    const wrap = document.createElement('div');
    wrap.className = 'card-wrap';
    wrap.dataset['card'] = card.id;
    const inner = document.createElement('div');
    inner.className = 'card-inner';
    wrap.appendChild(inner);
    this.cardLayer.appendChild(wrap);
    const el: CardEl = {
      wrap,
      inner,
      faceUp: card.faceUp,
      detail: null,
      locale: null,
      x: 0,
      y: 0,
      z: 0,
    };
    this.cardEls.set(card.id, el);
    return el;
  }

  private paint(el: CardEl, card: Card, detail: CardDetail): void {
    const locale = this.translator.locale;
    if (
      el.detail === detail &&
      el.locale === locale &&
      el.faceUp === card.faceUp &&
      el.inner.firstChild
    ) {
      return;
    }
    el.inner.replaceChildren(
      createCardElement(document, {
        suit: card.suit,
        rank: card.rank,
        faceUp: card.faceUp,
        detail,
        locale,
        back: this.back,
        orla: this.orla,
      }),
    );
    el.wrap.setAttribute('aria-label', card.faceUp ? cardName(card.suit, card.rank, locale) : '');
    el.detail = detail;
    el.locale = locale;
    el.faceUp = card.faceUp;
  }

  /** Dibuja el estado. `animate`: FLIP desde la posición anterior; `deal`: desde el mazo. */
  render(state: GameState, layout: LayoutDescriptor, mode: RenderMode): void {
    this.ensureSlots(layout);
    // Una jugada (o deshacer) invalida las cartas levantadas con el teclado.
    if (state !== this.state) this.selection = null;
    const geometry = this.measure(layout, state);
    this.geometry = geometry;
    this.state = state;
    this.dimmed = this.dimmer?.(state) ?? new Set();
    const { cardW, cardH } = geometry;
    this.element.style.setProperty('--card-w', `${String(cardW)}px`);
    this.element.style.setProperty('--card-h', `${String(cardH)}px`);

    for (const [pileId, rect] of geometry.slots) {
      const el = this.slotEls.get(pileId);
      if (el) el.style.transform = translate(rect.x, rect.y);
    }

    const motion = this.motion();
    const animate = mode !== 'instant' && motion.medium > 0;
    const seen = new Set<string>();
    const stockRect = geometry.slots.get('stock') ?? { x: 0, y: 0, w: cardW, h: cardH };
    let dealOrder = 0;

    for (const pile of state.piles) {
      pile.cards.forEach((card) => {
        const place = geometry.cards.get(card.id);
        if (!place) return;
        seen.add(card.id);
        let el = this.cardEls.get(card.id);
        const isNew = !el;
        if (!el) el = this.createCardEl(card);
        const flipped = !isNew && el.faceUp !== card.faceUp;
        this.paint(el, card, geometry.detail);

        el.wrap.dataset['pile'] = place.pileId;
        el.wrap.dataset['index'] = String(place.index);
        el.wrap.classList.toggle('is-face-down', !card.faceUp);
        el.wrap.classList.toggle('is-buried', place.buried);
        el.wrap.classList.toggle('is-blocked', this.dimmed.has(card.id));

        const from =
          mode === 'deal'
            ? { x: stockRect.x, y: stockRect.y }
            : isNew
              ? null
              : { x: el.x, y: el.y };
        const moved = from !== null && (from.x !== place.x || from.y !== place.y);
        el.x = place.x;
        el.y = place.y;
        el.z = place.z;
        el.wrap.style.transform = translate(place.x, place.y);

        if (animate && moved) {
          const delay = mode === 'deal' ? dealOrder++ * 14 : 0;
          el.wrap.style.zIndex = String(10000 + place.z);
          const anim = el.wrap.animate(
            [{ transform: translate(from.x, from.y) }, { transform: translate(place.x, place.y) }],
            {
              duration: motion.medium,
              delay,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'backwards',
            },
          );
          const target = el;
          anim.finished
            .then(() => {
              target.wrap.style.zIndex = String(target.z);
            })
            .catch(() => {
              // Animación cancelada por un render posterior: ese render fija el z-index.
            });
        } else {
          el.wrap.style.zIndex = String(place.z);
        }
        if (animate && (flipped || (mode === 'deal' && card.faceUp))) {
          el.inner.animate([{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0deg)' }], {
            duration: motion.fast,
            delay: mode === 'deal' ? dealOrder * 14 : 0,
            easing: 'ease-out',
            fill: 'backwards',
          });
        }
      });
    }

    for (const [id, el] of this.cardEls) {
      if (!seen.has(id)) {
        el.wrap.remove();
        this.cardEls.delete(id);
      }
    }
    this.drawKeyboard();
  }

  /* ---------------- Teclado ---------------- */

  /** Cursor ya ajustado al estado actual. */
  get keyboardCursor(): Cursor | null {
    if (!this.layout || !this.state) return null;
    return normalizeCursor(this.layout, this.state, this.cursor);
  }

  get keyboardSelection(): Cursor | null {
    return this.selection;
  }

  setKeyboard(cursor: Cursor | null, selection: Cursor | null): void {
    this.cursor = cursor;
    this.selection = selection;
    this.drawKeyboard();
  }

  /** Rectángulo que cubre las cartas de una pila desde `index` (o el lugar vacío). */
  private spanRect(pileId: string, index: number): Rect | null {
    const geometry = this.geometry;
    const pile = this.state?.piles.find((p) => p.id === pileId);
    if (!geometry || !pile) return null;
    const rects = pile.cards
      .slice(Math.max(0, index))
      .map((c) => geometry.cards.get(c.id))
      .filter((r) => r !== undefined);
    if (index < 0 || rects.length === 0) return geometry.slots.get(pileId) ?? null;
    const x = Math.min(...rects.map((r) => r.x));
    const y = Math.min(...rects.map((r) => r.y));
    const right = Math.max(...rects.map((r) => r.x)) + geometry.cardW;
    const bottom = Math.max(...rects.map((r) => r.y)) + geometry.cardH;
    return { x, y, w: right - x, h: bottom - y };
  }

  private drawKeyboard(): void {
    this.cursorLayer.replaceChildren();
    const marks: [Cursor | null, string][] = [
      [this.selection, 'kbd-mark kbd-mark--selected'],
      [this.keyboardCursor, 'kbd-mark'],
    ];
    for (const [cursor, className] of marks) {
      const rect = cursor ? this.spanRect(cursor.pileId, cursor.index) : null;
      if (!rect) continue;
      const mark = document.createElement('div');
      mark.className = className;
      mark.style.transform = translate(rect.x, rect.y);
      mark.style.width = `${String(rect.w)}px`;
      mark.style.height = `${String(rect.h)}px`;
      this.cursorLayer.appendChild(mark);
    }
  }

  /** Nombre accesible de lo señalado: pila y carta (o "vacía"). */
  describeCursor(): string {
    const cursor = this.keyboardCursor;
    const slot = this.layout?.slots.find((s) => s.pileId === cursor?.pileId);
    if (!cursor || !slot) return '';
    const tr = this.translator;
    const card = this.state?.piles.find((p) => p.id === cursor.pileId)?.cards[cursor.index];
    const what = !card
      ? tr.t('kbdEmpty')
      : card.faceUp
        ? cardName(card.suit, card.rank, tr.locale)
        : cardBackName(tr.locale);
    const blocked = card && this.dimmed.has(card.id) ? `, ${tr.t('kbdBlocked')}` : '';
    return `${tr.t(`pile.${slot.kind}`)}: ${what}${blocked}`;
  }

  /** Pila e índice de la carta bajo un elemento tocado. */
  hit(target: EventTarget | null): { pileId: string; index: number } | null {
    if (!(target instanceof Element)) return null;
    const cardWrap = target.closest<HTMLElement>('.card-wrap');
    if (cardWrap?.dataset['pile'] !== undefined) {
      return { pileId: cardWrap.dataset['pile'], index: Number(cardWrap.dataset['index']) };
    }
    const slot = target.closest<HTMLElement>('.slot');
    if (slot?.dataset['pile'] !== undefined) return { pileId: slot.dataset['pile'], index: -1 };
    return null;
  }

  /** Elementos de las cartas de una pila desde `index` hacia arriba. */
  cardsFrom(pileId: string, index: number): HTMLDivElement[] {
    const pile = this.state?.piles.find((p) => p.id === pileId);
    if (!pile) return [];
    return pile.cards
      .slice(index)
      .map((c) => this.cardEls.get(c.id)?.wrap)
      .filter((w): w is HTMLDivElement => w !== undefined);
  }

  /** Mueve cartas levantadas siguiendo el dedo (sin animación). */
  dragTo(pileId: string, index: number, dx: number, dy: number): Rect | null {
    const pile = this.state?.piles.find((p) => p.id === pileId);
    if (!pile || !this.geometry) return null;
    const { cardW, cardH } = this.geometry;
    let lead: Rect | null = null;
    const lifted = pile.cards.slice(index);
    for (let i = 0; i < lifted.length; i++) {
      const el = this.cardEls.get(lifted[i]?.id ?? '');
      if (!el) continue;
      el.wrap.style.transform = `${translate(el.x + dx, el.y + dy)} scale(1.04)`;
      el.wrap.style.zIndex = String(20000 + i);
      el.wrap.classList.add('is-lifted');
      lead ??= { x: el.x + dx, y: el.y + dy, w: cardW, h: cardH };
    }
    return lead;
  }

  /** Devuelve cartas levantadas a su lugar con un rebote suave (move ilegal). */
  settle(pileId: string, index: number, dx: number, dy: number): void {
    const motion = this.motion();
    for (const wrap of this.cardsFrom(pileId, index)) {
      const el = this.cardEls.get(wrap.dataset['card'] ?? '');
      if (!el) continue;
      wrap.classList.remove('is-lifted');
      wrap.style.transform = translate(el.x, el.y);
      if (motion.medium > 0 && (dx !== 0 || dy !== 0)) {
        wrap
          .animate(
            [
              { transform: `${translate(el.x + dx, el.y + dy)} scale(1.04)` },
              { transform: translate(el.x, el.y) },
            ],
            { duration: motion.slow, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
          )
          .finished.then(() => {
            wrap.style.zIndex = String(el.z);
          })
          .catch(() => {
            // Cancelada por otro render.
          });
      } else {
        wrap.style.zIndex = String(el.z);
      }
    }
  }

  /** Limpia el estado "levantado" antes de un render que mueve las cartas a su destino. */
  release(pileId: string, index: number): void {
    for (const wrap of this.cardsFrom(pileId, index)) wrap.classList.remove('is-lifted');
  }

  /** Sacudida corta: tocar una carta que no tiene adónde ir. */
  shake(pileId: string, index: number): void {
    const motion = this.motion();
    if (motion.fast === 0) return;
    for (const wrap of this.cardsFrom(pileId, Math.max(0, index))) {
      wrap.animate(
        [
          { translate: '0 0' },
          { translate: '-4px 0' },
          { translate: '4px 0' },
          { translate: '-2px 0' },
          { translate: '0 0' },
        ],
        { duration: motion.slow, easing: 'ease-out' },
      );
    }
  }

  /**
   * Resalta los destinos legales (sobre la carta de arriba de cada pila o su lugar vacío).
   * `variant` agrega una clase modificadora (la pista pinta su destino distinto).
   */
  highlight(pileIds: readonly string[], variant = ''): void {
    this.highlightLayer.replaceChildren();
    const geometry = this.geometry;
    const state = this.state;
    if (!geometry || !state) return;
    for (const id of pileIds) {
      const pile = state.piles.find((p) => p.id === id);
      const top = pile?.cards.at(-1);
      const place = top ? geometry.cards.get(top.id) : undefined;
      const rect = place ? { x: place.x, y: place.y } : geometry.slots.get(id);
      if (!rect) continue;
      const glow = document.createElement('div');
      glow.className = variant ? `target-glow ${variant}` : 'target-glow';
      glow.style.transform = translate(rect.x, rect.y);
      this.highlightLayer.appendChild(glow);
    }
  }

  /**
   * Pista: resalta en verde (titilando) las cartas a mover, desde `index`, y en dorado (fijo)
   * el destino. Se borra con el próximo toque (`highlight([])`).
   */
  showHint(pileId: string, index: number, targetPileId: string | null): void {
    this.highlight(targetPileId ? [targetPileId] : [], 'target-glow--hint-target');
    const geometry = this.geometry;
    const state = this.state;
    if (!geometry || !state) return;
    const pile = state.piles.find((p) => p.id === pileId);
    const cards = pile ? pile.cards.slice(Math.max(0, index)) : [];
    const rects =
      cards.length > 0
        ? cards.map((c) => geometry.cards.get(c.id)).filter((r) => r !== undefined)
        : [geometry.slots.get(pileId)].filter((r) => r !== undefined);
    for (const rect of rects) {
      const glow = document.createElement('div');
      glow.className = 'target-glow target-glow--hint-source';
      glow.style.transform = translate(rect.x, rect.y);
      this.highlightLayer.appendChild(glow);
    }
  }

  /**
   * Victoria: las cartas se elevan y forman una figura que cambia según la ocasión (la estrella
   * de cinco puntas de siempre, un corazón, una luna creciente, una ola de aurora o una lluvia
   * de estrellas).
   */
  celebrate(shape: CelebrationShape = 'star'): Promise<void> {
    const motion = this.motion();
    const geometry = this.geometry;
    if (!geometry || motion.slow === 0) return Promise.resolve();
    const w = this.element.clientWidth;
    const h = this.element.clientHeight;
    // La figura ocupa el área libre sobre el panel de victoria (que va abajo).
    const freeHeight = Math.max(h * 0.5, h - VICTORY_PANEL_RESERVE);
    const cx = w / 2;
    const cy = freeHeight * 0.52;
    const radius = Math.min(w * 0.38, freeHeight * 0.46);
    const els = [...this.cardEls.values()];
    // Cartas chicas en proporción a la figura, para que se lea.
    const scale = Math.min(0.5, (radius * 0.16) / geometry.cardW);
    const { trace, outline } = celebrationPath(shape, cx, cy, radius, w, freeHeight);
    const points = els.map((_, i) => trace(i / els.length, i));
    const vertices = outline;

    const lines = document.createElementNS(SVG_NS, 'svg');
    lines.setAttribute('class', 'victory-lines');
    lines.setAttribute('viewBox', `0 0 ${String(w)} ${String(h)}`);
    if (vertices.length > 1) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute(
        'd',
        `M${vertices.map((v) => `${v.x.toFixed(1)} ${v.y.toFixed(1)}`).join(' L')}`,
      );
      lines.appendChild(path);
    }
    this.highlightLayer.replaceChildren(lines);

    const animations = els.map((el, i) => {
      const p = points[i] ?? { x: cx, y: cy };
      // `.card-wrap` escala desde su esquina superior izquierda (transform-origin: 0 0).
      const tx = p.x - (geometry.cardW * scale) / 2;
      const ty = p.y - (geometry.cardH * scale) / 2;
      const end = `${translate(tx, ty)} scale(${String(scale)})`;
      el.wrap.style.zIndex = String(30000 + i);
      return el.wrap.animate(
        [
          { transform: translate(el.x, el.y) },
          { transform: `${translate(el.x, el.y - h * 0.12)} scale(0.8)`, offset: 0.35 },
          { transform: end },
        ],
        {
          duration: motion.slow * 4,
          delay: i * 18,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      ).finished;
    });
    return Promise.all(animations).then(
      () => undefined,
      () => undefined,
    );
  }

  /** Termina la celebración y vuelve las cartas a su lugar. */
  clearCelebration(): void {
    this.highlightLayer.replaceChildren();
    for (const el of this.cardEls.values()) {
      for (const anim of el.wrap.getAnimations()) anim.cancel();
      el.wrap.style.zIndex = String(el.z);
    }
  }
}

export type CelebrationShape = 'star' | 'heart' | 'moon' | 'aurora' | 'starfall';

interface Point {
  x: number;
  y: number;
}

/**
 * Figura de la celebración: `trace(t, i)` da el lugar de la carta i (t en [0, 1)) y `outline`
 * la línea que se dibuja debajo (vacía si no hay).
 */
export function celebrationPath(
  shape: CelebrationShape,
  cx: number,
  cy: number,
  radius: number,
  width: number,
  height: number,
): { trace: (t: number, i: number) => Point; outline: Point[] } {
  const sample = (f: (t: number) => Point, n = 96): Point[] =>
    Array.from({ length: n + 1 }, (_, k) => f(k / n));
  switch (shape) {
    case 'heart': {
      // Curva clásica del corazón, escalada al radio.
      const f = (t: number): Point => {
        const a = t * 2 * Math.PI;
        const x = 16 * Math.sin(a) ** 3;
        const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
        return { x: cx + (x / 17) * radius, y: cy - (y / 17) * radius };
      };
      return { trace: (t) => f(t), outline: sample(f) };
    }
    case 'moon': {
      // Luna creciente: arco exterior y arco interior, recorridos como un contorno.
      const f = (t: number): Point => {
        if (t < 0.5) {
          const a = Math.PI / 2 + (t / 0.5) * Math.PI;
          return { x: cx + radius * Math.cos(a), y: cy - radius * Math.sin(a) };
        }
        const a = (3 * Math.PI) / 2 - ((t - 0.5) / 0.5) * Math.PI;
        return {
          x: cx - radius * 0.35 + radius * 0.75 * Math.cos(a),
          y: cy - radius * Math.sin(a),
        };
      };
      return { trace: (t) => f(t), outline: sample(f) };
    }
    case 'aurora': {
      // Tres ondas horizontales.
      const band = (t: number, row: number): Point => ({
        x: width * 0.08 + t * width * 0.84,
        y: cy + (row - 1) * radius * 0.42 + Math.sin(t * 4 * Math.PI + row) * radius * 0.18,
      });
      return {
        trace: (t, i) => band((t * 3) % 1, i % 3),
        outline: sample((t) => band(t, 1)),
      };
    }
    case 'starfall': {
      // Estrellas fugaces: diagonales paralelas repartidas en la mitad de arriba.
      return {
        trace: (_t, i) => {
          const lane = i % 7;
          const along = ((i * 0.618) % 1) * 0.9;
          const x0 = width * (0.05 + lane * 0.14);
          return {
            x: x0 + along * radius * 0.9,
            y: height * 0.1 + along * radius * 1.1 + lane * 6,
          };
        },
        outline: [],
      };
    }
    case 'star': {
      // Vértices de una estrella de cinco puntas recorrida como pentagrama.
      const vertices = [0, 2, 4, 1, 3, 0].map((k) => {
        const angle = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
        return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
      });
      const trace = (t: number): Point => {
        const u = t * 5;
        const seg = Math.floor(u);
        const f = u - seg;
        const a = vertices[seg] ?? { x: cx, y: cy };
        const b = vertices[seg + 1] ?? a;
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      };
      return { trace, outline: vertices };
    }
  }
}
