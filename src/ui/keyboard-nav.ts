/**
 * Navegación con teclado sobre la mesa, sin DOM: un cursor (pila + carta) que se mueve con las
 * flechas sobre la grilla abstracta del layout.
 * - izquierda/derecha: pila vecina de la misma fila (la más cercana en esa dirección);
 * - arriba/abajo: dentro de una columna desplegada recorre las cartas boca arriba; en el borde
 *   salta a la fila vecina, a la pila de columna más cercana.
 */
import type { GameState, LayoutDescriptor, PileSlot } from '../engine';

export interface Cursor {
  readonly pileId: string;
  /** Carta señalada; -1 = la pila vacía. */
  readonly index: number;
}

export type Direction = 'left' | 'right' | 'up' | 'down';

function cardsOf(state: GameState, pileId: string): GameState['piles'][number]['cards'] {
  return state.piles.find((p) => p.id === pileId)?.cards ?? [];
}

/** Primera carta que se puede señalar en la pila: la primera boca arriba (o la de arriba). */
function firstSelectable(state: GameState, slot: PileSlot): number {
  const cards = cardsOf(state, slot.pileId);
  if (cards.length === 0) return -1;
  // Solo en columnas desplegadas hacia abajo tiene sentido señalar cartas intermedias.
  if (slot.fan !== 'down') return cards.length - 1;
  const firstUp = cards.findIndex((c) => c.faceUp);
  return firstUp === -1 ? cards.length - 1 : firstUp;
}

/** Cursor al tope de una pila (la carta de arriba, o -1 si está vacía). */
export function cursorAtTop(state: GameState, pileId: string): Cursor {
  return { pileId, index: cardsOf(state, pileId).length - 1 };
}

/** Ajusta el cursor a un estado nuevo (la pila pudo crecer, achicarse o darse vuelta). */
export function normalizeCursor(
  layout: LayoutDescriptor,
  state: GameState,
  cursor: Cursor | null,
): Cursor | null {
  if (!cursor) return null;
  const slot = layout.slots.find((s) => s.pileId === cursor.pileId);
  if (!slot) {
    const first = layout.slots[0];
    return first ? cursorAtTop(state, first.pileId) : null;
  }
  const last = cardsOf(state, slot.pileId).length - 1;
  const index = Math.min(Math.max(cursor.index, firstSelectable(state, slot)), last);
  return { pileId: slot.pileId, index };
}

/** Pila de `candidates` cuya columna está más cerca de `column` (a igual distancia, la izquierda). */
function nearestColumn(candidates: readonly PileSlot[], column: number): PileSlot | undefined {
  let best: PileSlot | undefined;
  for (const slot of candidates) {
    if (!best || Math.abs(slot.column - column) < Math.abs(best.column - column)) best = slot;
  }
  return best;
}

export function moveCursor(
  layout: LayoutDescriptor,
  state: GameState,
  cursor: Cursor | null,
  direction: Direction,
): Cursor | null {
  const current = normalizeCursor(layout, state, cursor);
  const slots = layout.slots;
  if (!current) {
    // Primer toque de tecla: arrancar en la primera pila de la fila de abajo (el tablero).
    const maxRow = Math.max(...slots.map((s) => s.row));
    const start = nearestColumn(
      slots.filter((s) => s.row === maxRow),
      0,
    );
    return start ? cursorAtTop(state, start.pileId) : null;
  }
  const slot = slots.find((s) => s.pileId === current.pileId);
  if (!slot) return current;

  if (direction === 'left' || direction === 'right') {
    const sign = direction === 'right' ? 1 : -1;
    const sameRow = slots
      .filter((s) => s.row === slot.row && (s.column - slot.column) * sign > 0)
      .sort((a, b) => (a.column - b.column) * sign);
    const next = sameRow[0];
    return next ? cursorAtTop(state, next.pileId) : current;
  }

  // Arriba/abajo dentro de la columna desplegada.
  const last = cardsOf(state, slot.pileId).length - 1;
  const first = firstSelectable(state, slot);
  if (direction === 'up' && current.index > first) {
    return { pileId: slot.pileId, index: current.index - 1 };
  }
  if (direction === 'down' && current.index < last && current.index >= 0) {
    return { pileId: slot.pileId, index: current.index + 1 };
  }

  const rows = [...new Set(slots.map((s) => s.row))].sort((a, b) => a - b);
  const rowPos = rows.indexOf(slot.row);
  const targetRow = rows[direction === 'up' ? rowPos - 1 : rowPos + 1];
  if (targetRow === undefined) return current;
  const next = nearestColumn(
    slots.filter((s) => s.row === targetRow),
    slot.column,
  );
  if (!next) return current;
  // Al bajar a una columna se entra por arriba de la parte visible; al subir, por la de arriba.
  const index =
    direction === 'down' ? firstSelectable(state, next) : cardsOf(state, next.pileId).length - 1;
  return { pileId: next.pileId, index };
}
