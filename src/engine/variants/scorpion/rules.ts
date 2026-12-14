/**
 * Scorpion: 7 columnas y 3 cartas de reserva. Como en Yukon, cualquier carta boca arriba se
 * mueve con todas las que tiene encima, pero sobre una carta del MISMO palo y rango siguiente.
 * La reserva se reparte una vez sobre las 3 primeras columnas. Una escalera completa del mismo
 * palo (Rey a As) sube sola a una fundación, como en Spider; se gana con las cuatro.
 */
import { createDecks, withFaceUp } from '../../core/cards';
import { createRng } from '../../core/rng';
import { shuffle } from '../../core/shuffle';
import {
  assertNever,
  type Card,
  type GameState,
  type LayoutDescriptor,
  type MoveView,
  type Pile,
  type PileSlot,
  type VariantRules,
} from '../../core/types';
import { findPile, flipTop, replacePiles, topCard } from '../shared/piles';
import { isSameSuitRun } from '../spider/rules';
import { SCORPION_DEFAULTS, validateScorpionOptions, type ScorpionOptions } from './options';

export type ScorpionMove =
  /** Repartir las 3 cartas de la reserva sobre las 3 primeras columnas. */
  | { readonly type: 'deal' }
  | { readonly type: 'move'; readonly from: string; readonly to: string; readonly count: number };

export type ScorpionState = GameState<ScorpionOptions>;

export const SC_STOCK = 'stock';
export const SC_FOUNDATIONS = [0, 1, 2, 3].map((i) => `foundation-${String(i)}`);
export const SC_TABLEAUS = [0, 1, 2, 3, 4, 5, 6].map((i) => `tableau-${String(i)}`);

function pile(state: ScorpionState, id: string): Pile | undefined {
  return findPile(state.piles, id);
}

function deal(seed: string, options: ScorpionOptions): ScorpionState {
  const deck = shuffle(createDecks(1), createRng(seed, 'scorpion'));
  // 7 columnas de 7: en las 4 primeras, las 3 de abajo boca abajo.
  const columns = SC_TABLEAUS.map((_, col) =>
    deck.slice(col * 7, col * 7 + 7).map((card, row) => withFaceUp(card, col >= 4 || row >= 3)),
  );
  return {
    variant: 'scorpion',
    options,
    seed,
    piles: [
      { id: SC_STOCK, kind: 'stock', cards: deck.slice(49).map((c) => withFaceUp(c, false)) },
      ...SC_FOUNDATIONS.map((id): Pile => ({ id, kind: 'foundation', cards: [] })),
      ...SC_TABLEAUS.map((id, i): Pile => ({ id, kind: 'tableau', cards: columns[i] ?? [] })),
    ],
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

function isLegal(state: ScorpionState, move: ScorpionMove): boolean {
  if (state.status !== 'playing') return false;
  switch (move.type) {
    case 'deal':
      return (pile(state, SC_STOCK)?.cards.length ?? 0) > 0;
    case 'move': {
      const { from: fromId, to: toId, count } = move;
      if (!Number.isInteger(count) || count < 1 || fromId === toId) return false;
      const from = pile(state, fromId);
      const to = pile(state, toId);
      if (!from || !to || from.kind !== 'tableau' || to.kind !== 'tableau') return false;
      if (count > from.cards.length) return false;
      const first = from.cards[from.cards.length - count];
      if (!first?.faceUp) return false;
      const target = topCard(to);
      if (target === undefined) return state.options.emptyColumn === 'any' || first.rank === 13;
      return target.suit === first.suit && target.rank === first.rank + 1;
    }
    default:
      return assertNever(move);
  }
}

/** Si una columna termina en Rey→As del mismo palo, la sube a la primera fundación libre. */
function removeCompleted(piles: readonly Pile[]): Pile[] {
  let next = [...piles];
  for (const id of SC_TABLEAUS) {
    const index = next.findIndex((p) => p.id === id);
    const column = next[index];
    if (!column || column.cards.length < 13) continue;
    const tail = column.cards.slice(column.cards.length - 13);
    if (tail[0]?.rank !== 13 || !isSameSuitRun(tail)) continue;
    const foundationIndex = next.findIndex((p) => p.kind === 'foundation' && p.cards.length === 0);
    if (foundationIndex < 0) continue;
    next = next.map((p, i) => {
      if (i === index) return { ...p, cards: flipTop(column.cards.slice(0, -13)) };
      // En la fundación se apila de As a Rey: queda el Rey arriba.
      if (i === foundationIndex) return { ...p, cards: [...tail].reverse() };
      return p;
    });
  }
  return next;
}

function isWon(state: ScorpionState): boolean {
  return SC_FOUNDATIONS.every((id) => pile(state, id)?.cards.length === 13);
}

function apply(state: ScorpionState, move: ScorpionMove): ScorpionState {
  let piles: Pile[];
  switch (move.type) {
    case 'deal': {
      const stock = pile(state, SC_STOCK)?.cards ?? [];
      const changes: Record<string, readonly Card[]> = { [SC_STOCK]: [] };
      stock.forEach((card, i) => {
        const id = SC_TABLEAUS[i];
        const column = id === undefined ? undefined : pile(state, id);
        if (id !== undefined && column) changes[id] = [...column.cards, withFaceUp(card, true)];
      });
      piles = replacePiles(state.piles, changes);
      break;
    }
    case 'move': {
      const from = pile(state, move.from);
      const to = pile(state, move.to);
      if (!from || !to) return state;
      const cut = from.cards.length - move.count;
      piles = replacePiles(state.piles, {
        [from.id]: flipTop(from.cards.slice(0, cut)),
        [to.id]: [...to.cards, ...from.cards.slice(cut)],
      });
      break;
    }
    default:
      return assertNever(move);
  }
  const next: ScorpionState = {
    ...state,
    piles: removeCompleted(piles),
    moveCount: state.moveCount + 1,
  };
  return isWon(next) ? { ...next, status: 'won' } : next;
}

function legalMoves(state: ScorpionState): ScorpionMove[] {
  if (state.status !== 'playing') return [];
  const moves: ScorpionMove[] = [];
  if (isLegal(state, { type: 'deal' })) moves.push({ type: 'deal' });
  for (const from of state.piles) {
    if (from.kind !== 'tableau') continue;
    for (let count = 1; count <= from.cards.length; count++) {
      if (!from.cards[from.cards.length - count]?.faceUp) break;
      for (const to of state.piles) {
        if (to.kind !== 'tableau') continue;
        const move: ScorpionMove = { type: 'move', from: from.id, to: to.id, count };
        if (isLegal(state, move)) moves.push(move);
      }
    }
  }
  return moves;
}

/** Las escaleras completas suben dentro de `apply`: no hay subidas aparte. */
function autoMoves(): ScorpionMove[] {
  return [];
}

function describeMove(state: ScorpionState, move: ScorpionMove): MoveView {
  switch (move.type) {
    case 'deal': {
      const stock = pile(state, SC_STOCK)?.cards.length ?? 0;
      return { from: SC_STOCK, to: null, count: stock, tapPile: SC_STOCK };
    }
    case 'move':
      return { from: move.from, to: move.to, count: move.count };
    default:
      return assertNever(move);
  }
}

function layout(): LayoutDescriptor {
  const top: PileSlot[] = [
    { pileId: SC_STOCK, kind: 'stock', emptyHint: 'stock', column: 0, row: 0, fan: 'none' },
    ...SC_FOUNDATIONS.map((pileId, i): PileSlot => ({
      pileId,
      kind: 'foundation',
      emptyHint: 'foundation',
      column: 3 + i,
      row: 0,
      fan: 'none',
    })),
  ];
  const tableau = SC_TABLEAUS.map((pileId, i): PileSlot => ({
    pileId,
    kind: 'tableau',
    emptyHint: 'king',
    column: i,
    row: 1,
    fan: 'down',
  }));
  return { columns: 7, slots: [...top, ...tableau], fanDepth: 8 };
}

export const scorpionRules: VariantRules<ScorpionOptions, ScorpionMove> = {
  id: 'scorpion',
  defaultOptions: SCORPION_DEFAULTS,
  validateOptions: validateScorpionOptions,
  deal,
  legalMoves,
  isLegal,
  apply,
  autoMoves,
  isWon,
  layout,
  describeMove,
};
