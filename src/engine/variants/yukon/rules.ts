/**
 * Yukon: 7 columnas sin mazo. Cualquier carta boca arriba se mueve junto con todas las que
 * tiene encima (no hace falta que estén en escalera) sobre una carta de rango siguiente:
 * de color alternado (clásico) o del mismo palo (variante rusa). Columna vacía: solo un Rey.
 */
import { createDecks, withFaceUp } from '../../core/cards';
import { createRng } from '../../core/rng';
import { shuffle } from '../../core/shuffle';
import {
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
  flipTop,
  replacePiles,
  stacksAlternating,
  topCard,
} from '../shared/piles';
import { validateYukonOptions, YUKON_DEFAULTS, type YukonOptions } from './options';

export interface YukonMove {
  readonly type: 'move';
  readonly from: string;
  readonly to: string;
  readonly count: number;
}

export type YukonState = GameState<YukonOptions>;

export const YK_FOUNDATIONS = [0, 1, 2, 3].map((i) => `foundation-${String(i)}`);
export const YK_TABLEAUS = [0, 1, 2, 3, 4, 5, 6].map((i) => `tableau-${String(i)}`);

function pile(state: YukonState, id: string): Pile | undefined {
  return findPile(state.piles, id);
}

function deal(seed: string, options: YukonOptions): YukonState {
  const deck = shuffle(createDecks(1), createRng(seed, 'yukon'));
  let next = 0;
  const take = (faceUp: boolean): Card => {
    const card = deck[next++];
    if (!card) throw new Error('Yukon: mazo corto'); // 52 cartas alcanzan justo
    return withFaceUp(card, faceUp);
  };
  // Columna i: i cartas boca abajo y 5 boca arriba (la primera, una sola boca arriba).
  const columns = YK_TABLEAUS.map((_, i) => {
    const cards: Card[] = [];
    for (let k = 0; k < i; k++) cards.push(take(false));
    const up = i === 0 ? 1 : 5;
    for (let k = 0; k < up; k++) cards.push(take(true));
    return cards;
  });
  return {
    variant: 'yukon',
    options,
    seed,
    piles: [
      ...YK_FOUNDATIONS.map((id): Pile => ({ id, kind: 'foundation', cards: [] })),
      ...YK_TABLEAUS.map((id, i): Pile => ({ id, kind: 'tableau', cards: columns[i] ?? [] })),
    ],
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

function stacks(options: YukonOptions, lower: Card, upper: Card): boolean {
  return options.building === 'suit'
    ? lower.suit === upper.suit && lower.rank === upper.rank + 1
    : stacksAlternating(lower, upper);
}

function isLegal(state: YukonState, move: YukonMove): boolean {
  if (state.status !== 'playing') return false;
  const { from: fromId, to: toId, count } = move;
  if (!Number.isInteger(count) || count < 1 || fromId === toId) return false;
  const from = pile(state, fromId);
  const to = pile(state, toId);
  if (!from || !to || from.kind !== 'tableau' || count > from.cards.length) return false;
  const first = from.cards[from.cards.length - count];
  if (!first?.faceUp) return false;
  if (to.kind === 'foundation') return count === 1 && acceptsOnFoundation(to, first);
  if (to.kind !== 'tableau') return false;
  const target = topCard(to);
  return target === undefined ? first.rank === 13 : stacks(state.options, target, first);
}

function isWon(state: YukonState): boolean {
  return YK_FOUNDATIONS.every((id) => pile(state, id)?.cards.length === 13);
}

function apply(state: YukonState, move: YukonMove): YukonState {
  const from = pile(state, move.from);
  const to = pile(state, move.to);
  if (!from || !to) return state;
  const cut = from.cards.length - move.count;
  const next: YukonState = {
    ...state,
    piles: replacePiles(state.piles, {
      [from.id]: flipTop(from.cards.slice(0, cut)),
      [to.id]: [...to.cards, ...from.cards.slice(cut)],
    }),
    moveCount: state.moveCount + 1,
  };
  return isWon(next) ? { ...next, status: 'won' } : next;
}

function legalMoves(state: YukonState): YukonMove[] {
  if (state.status !== 'playing') return [];
  const moves: YukonMove[] = [];
  for (const from of state.piles) {
    if (from.kind !== 'tableau') continue;
    for (let count = 1; count <= from.cards.length; count++) {
      if (!from.cards[from.cards.length - count]?.faceUp) break;
      for (const to of state.piles) {
        const move: YukonMove = { type: 'move', from: from.id, to: to.id, count };
        if (isLegal(state, move)) moves.push(move);
      }
    }
  }
  return moves;
}

/** Con palo igual, toda carta que puede subir es segura (su anterior ya está arriba). */
function isSafe(state: YukonState, card: Card): boolean {
  return (
    state.options.building === 'suit' || isSafeForFoundation(state.piles, YK_FOUNDATIONS, card)
  );
}

function nextSafeFoundationMove(state: YukonState): YukonMove | undefined {
  for (const source of state.piles) {
    if (source.kind !== 'tableau') continue;
    const card = topCard(source);
    if (!card || !isSafe(state, card)) continue;
    for (const to of YK_FOUNDATIONS) {
      const move: YukonMove = { type: 'move', from: source.id, to, count: 1 };
      if (isLegal(state, move)) return move;
    }
  }
  return undefined;
}

function autoMoves(state: YukonState): YukonMove[] {
  const moves: YukonMove[] = [];
  let current = state;
  for (let move = nextSafeFoundationMove(current); move; move = nextSafeFoundationMove(current)) {
    moves.push(move);
    current = apply(current, move);
  }
  return moves;
}

function describeMove(_state: YukonState, move: YukonMove): MoveView {
  return { from: move.from, to: move.to, count: move.count };
}

function layout(): LayoutDescriptor {
  const foundations = YK_FOUNDATIONS.map((pileId, i): PileSlot => ({
    pileId,
    kind: 'foundation',
    emptyHint: 'foundation',
    column: 3 + i,
    row: 0,
    fan: 'none',
  }));
  const tableau = YK_TABLEAUS.map((pileId, i): PileSlot => ({
    pileId,
    kind: 'tableau',
    emptyHint: 'king',
    column: i,
    row: 1,
    fan: 'down',
  }));
  // La última columna empieza con 11 cartas: 10 solapes.
  return { columns: 7, slots: [...foundations, ...tableau], fanDepth: 10 };
}

export const yukonRules: VariantRules<YukonOptions, YukonMove> = {
  id: 'yukon',
  defaultOptions: YUKON_DEFAULTS,
  validateOptions: validateYukonOptions,
  deal,
  legalMoves,
  isLegal,
  apply,
  autoMoves,
  isWon,
  layout,
  describeMove,
};
