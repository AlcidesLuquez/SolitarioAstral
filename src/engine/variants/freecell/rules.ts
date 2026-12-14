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
import { isSafeForFoundation } from '../shared/foundation';
import {
  acceptsOnFoundation,
  findPile,
  isAlternatingRun,
  replacePiles,
  stacksAlternating,
  topCard,
} from '../shared/piles';
import { FREECELL_DEFAULTS, validateFreeCellOptions, type FreeCellOptions } from './options';

/** Único tipo de move: `count` cartas de arriba de `from` a `to`. */
export interface FreeCellMove {
  readonly type: 'move';
  readonly from: string;
  readonly to: string;
  readonly count: number;
}

export type FreeCellState = GameState<FreeCellOptions>;

export const FC_FOUNDATIONS = [0, 1, 2, 3].map((i) => `foundation-${String(i)}`);
export const FC_TABLEAUS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `tableau-${String(i)}`);
export function freeCellIds(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `freecell-${String(i)}`);
}

function pile(state: FreeCellState, id: string): Pile | undefined {
  return findPile(state.piles, id);
}

function deal(seed: string, options: FreeCellOptions): FreeCellState {
  const deck = shuffle(createDecks(1), createRng(seed, 'freecell'));
  const columns: Card[][] = FC_TABLEAUS.map(() => []);
  // Reparto por filas: carta i a la columna i mod 8 (las 4 primeras quedan con 7, el resto con 6).
  deck.forEach((card, i) => {
    columns[i % 8]?.push(withFaceUp(card, true));
  });
  return {
    variant: 'freecell',
    options,
    seed,
    piles: [
      ...freeCellIds(options.freeCells).map((id): Pile => ({ id, kind: 'freecell', cards: [] })),
      ...FC_FOUNDATIONS.map((id): Pile => ({ id, kind: 'foundation', cards: [] })),
      ...FC_TABLEAUS.map((id, i): Pile => ({ id, kind: 'tableau', cards: columns[i] ?? [] })),
    ],
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

/**
 * Máximo de cartas que se mueven juntas (supermove): (celdas libres + 1) × 2^(columnas vacías).
 * Si el destino es una columna vacía, esa no cuenta.
 */
export function maxMovable(state: FreeCellState, toId: string): number {
  let freeCells = 0;
  let emptyColumns = 0;
  for (const p of state.piles) {
    if (p.cards.length > 0) continue;
    if (p.kind === 'freecell') freeCells++;
    else if (p.kind === 'tableau' && p.id !== toId) emptyColumns++;
  }
  return (freeCells + 1) * 2 ** emptyColumns;
}

function isLegal(state: FreeCellState, move: FreeCellMove): boolean {
  if (state.status !== 'playing') return false;
  const { from: fromId, to: toId, count } = move;
  if (!Number.isInteger(count) || count < 1 || fromId === toId) return false;
  const from = pile(state, fromId);
  const to = pile(state, toId);
  if (!from || !to || count > from.cards.length) return false;

  switch (from.kind) {
    case 'freecell':
      if (count !== 1) return false;
      break;
    case 'tableau':
      break;
    case 'foundation': // en FreeCell no se bajan cartas de la fundación
    case 'stock':
    case 'waste':
      return false;
    default:
      return assertNever(from.kind);
  }
  const moving = from.cards.slice(from.cards.length - count);
  const first = moving[0];
  if (!first || !isAlternatingRun(moving)) return false;

  switch (to.kind) {
    case 'foundation':
      return count === 1 && acceptsOnFoundation(to, first);
    case 'freecell':
      return count === 1 && to.cards.length === 0;
    case 'tableau': {
      if (count > maxMovable(state, toId)) return false;
      const target = topCard(to);
      return target === undefined || stacksAlternating(target, first);
    }
    case 'stock':
    case 'waste':
      return false;
    default:
      return assertNever(to.kind);
  }
}

function isWon(state: FreeCellState): boolean {
  return FC_FOUNDATIONS.every((id) => pile(state, id)?.cards.length === 13);
}

function apply(state: FreeCellState, move: FreeCellMove): FreeCellState {
  const from = pile(state, move.from);
  const to = pile(state, move.to);
  if (!from || !to) return state;
  const cut = from.cards.length - move.count;
  const next: FreeCellState = {
    ...state,
    piles: replacePiles(state.piles, {
      [from.id]: from.cards.slice(0, cut),
      [to.id]: [...to.cards, ...from.cards.slice(cut)],
    }),
    moveCount: state.moveCount + 1,
  };
  return isWon(next) ? { ...next, status: 'won' } : next;
}

function legalMoves(state: FreeCellState): FreeCellMove[] {
  if (state.status !== 'playing') return [];
  const moves: FreeCellMove[] = [];
  const targets = state.piles.filter((p) => p.kind !== 'stock' && p.kind !== 'waste');
  const tryMove = (from: string, count: number): void => {
    for (const to of targets) {
      const move: FreeCellMove = { type: 'move', from, to: to.id, count };
      if (isLegal(state, move)) moves.push(move);
    }
  };
  for (const p of state.piles) {
    if (p.kind === 'freecell' && p.cards.length > 0) tryMove(p.id, 1);
    if (p.kind === 'tableau') {
      for (let count = 1; count <= p.cards.length; count++) {
        if (!isAlternatingRun(p.cards.slice(p.cards.length - count))) break;
        tryMove(p.id, count);
      }
    }
  }
  return moves;
}

function nextSafeFoundationMove(state: FreeCellState): FreeCellMove | undefined {
  for (const source of state.piles) {
    if (source.kind !== 'tableau' && source.kind !== 'freecell') continue;
    const card = topCard(source);
    if (!card || !isSafeForFoundation(state.piles, FC_FOUNDATIONS, card)) continue;
    for (const to of FC_FOUNDATIONS) {
      const move: FreeCellMove = { type: 'move', from: source.id, to, count: 1 };
      if (isLegal(state, move)) return move;
    }
  }
  return undefined;
}

function autoMoves(state: FreeCellState): FreeCellMove[] {
  const moves: FreeCellMove[] = [];
  let current = state;
  for (let move = nextSafeFoundationMove(current); move; move = nextSafeFoundationMove(current)) {
    moves.push(move);
    current = apply(current, move);
  }
  return moves;
}

function describeMove(_state: FreeCellState, move: FreeCellMove): MoveView {
  return { from: move.from, to: move.to, count: move.count };
}

function layout(options: FreeCellOptions): LayoutDescriptor {
  const cells = freeCellIds(options.freeCells).map((pileId, i): PileSlot => ({
    pileId,
    kind: 'freecell',
    emptyHint: 'cell',
    column: i,
    row: 0,
    fan: 'none',
  }));
  const foundations = FC_FOUNDATIONS.map((pileId, i): PileSlot => ({
    pileId,
    kind: 'foundation',
    emptyHint: 'foundation',
    column: 4 + i,
    row: 0,
    fan: 'none',
  }));
  const tableau = FC_TABLEAUS.map((pileId, i): PileSlot => ({
    pileId,
    kind: 'tableau',
    emptyHint: 'any',
    column: i,
    row: 1,
    fan: 'down',
  }));
  // Columnas iniciales de 7 cartas: 6 solapes.
  return { columns: 8, slots: [...cells, ...foundations, ...tableau], fanDepth: 6 };
}

export const freeCellRules: VariantRules<FreeCellOptions, FreeCellMove> = {
  id: 'freecell',
  defaultOptions: FREECELL_DEFAULTS,
  validateOptions: validateFreeCellOptions,
  deal,
  legalMoves,
  isLegal,
  apply,
  autoMoves,
  isWon,
  layout,
  describeMove,
};
