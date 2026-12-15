import { createSpiderCards, withFaceUp } from '../../core/cards';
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
import { findPile, flipTop, topCard } from '../shared/piles';
import { SPIDER_DEFAULTS, validateSpiderOptions, type SpiderOptions } from './options';

export type SpiderMove =
  /** Repartir una carta del mazo a cada columna. */
  | { readonly type: 'deal' }
  /** Mover `count` cartas de arriba de `from` a `to`. */
  | { readonly type: 'move'; readonly from: string; readonly to: string; readonly count: number };

export type SpiderState = GameState<SpiderOptions>;

export const SP_STOCK = 'stock';
export const SP_FOUNDATIONS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `foundation-${String(i)}`);
export const SP_TABLEAUS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `tableau-${String(i)}`);

/** Cartas iniciales por columna: 4 de 6 y 6 de 5 (54 en total). */
const INITIAL_COLUMN_SIZES = [6, 6, 6, 6, 5, 5, 5, 5, 5, 5];

function pile(state: SpiderState, id: string): Pile | undefined {
  return findPile(state.piles, id);
}

/** Boca arriba, mismo palo y descendente de a uno (de abajo hacia arriba). */
export function isSameSuitRun(cards: readonly Card[]): boolean {
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card?.faceUp) return false;
    const prev = cards[i - 1];
    if (prev && (prev.suit !== card.suit || prev.rank !== card.rank + 1)) return false;
  }
  return true;
}

/**
 * Ids de las cartas de escaleras del mismo palo (dos o más) que quedaron tapadas al repartir. Una
 * jugada siempre continúa la escalera de destino, así que un corte en el orden descendente solo
 * aparece con el reparto: todo lo que está antes del último corte está tapado, y de ahí se marcan
 * los tramos del mismo palo. Se deduce del estado: no hay nada que guardar.
 */
export function blockedLadders(state: GameState): ReadonlySet<string> {
  const blocked = new Set<string>();
  if (state.variant !== 'spider') return blocked;
  for (const column of state.piles) {
    if (column.kind !== 'tableau') continue;
    const cards = column.cards.filter((c) => c.faceUp);
    let lastCut = 0;
    cards.forEach((c, i) => {
      const prev = cards[i - 1];
      if (prev && prev.rank !== c.rank + 1) lastCut = i;
    });
    for (let i = 1; i < lastCut; i++) {
      const pair = cards.slice(i - 1, i + 1);
      if (isSameSuitRun(pair)) for (const c of pair) blocked.add(c.id);
    }
  }
  return blocked;
}

/** Si una columna termina en K→A del mismo palo, la retira a la primera fundación libre. */
function removeCompleted(piles: readonly Pile[], columnIds: readonly string[]): Pile[] {
  let next = [...piles];
  for (const id of columnIds) {
    const index = next.findIndex((p) => p.id === id);
    const column = next[index];
    if (!column || column.cards.length < 13) continue;
    const tail = column.cards.slice(column.cards.length - 13);
    if (tail[0]?.rank !== 13 || !isSameSuitRun(tail)) continue;
    const foundationIndex = next.findIndex((p) => p.kind === 'foundation' && p.cards.length === 0);
    const foundation = next[foundationIndex];
    if (!foundation) continue;
    next = next.map((p, i) => {
      if (i === index) return { ...p, cards: flipTop(column.cards.slice(0, -13)) };
      // En la fundación se apila de As a Rey: queda el Rey arriba.
      if (i === foundationIndex) return { ...p, cards: [...tail].reverse() };
      return p;
    });
  }
  return next;
}

function deal(seed: string, options: SpiderOptions): SpiderState {
  const deck = shuffle(
    createSpiderCards(options.suits, options.oneSuit, [options.blackSuit, options.redSuit]),
    createRng(seed, 'spider'),
  );
  const columns: Card[][] = SP_TABLEAUS.map(() => []);
  let next = 0;
  // Reparto por filas: la fila r pone una carta en cada columna que todavía no está completa.
  for (let row = 0; row < 6; row++) {
    INITIAL_COLUMN_SIZES.forEach((size, col) => {
      if (row >= size) return;
      const card = deck[next++];
      if (card) columns[col]?.push(withFaceUp(card, row === size - 1));
    });
  }
  return {
    variant: 'spider',
    options,
    seed,
    piles: [
      { id: SP_STOCK, kind: 'stock', cards: deck.slice(next).map((c) => withFaceUp(c, false)) },
      ...SP_FOUNDATIONS.map((id): Pile => ({ id, kind: 'foundation', cards: [] })),
      ...SP_TABLEAUS.map((id, i): Pile => ({ id, kind: 'tableau', cards: columns[i] ?? [] })),
    ],
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

function hasEmptyColumn(state: SpiderState): boolean {
  return SP_TABLEAUS.some((id) => pile(state, id)?.cards.length === 0);
}

function isLegal(state: SpiderState, move: SpiderMove): boolean {
  if (state.status !== 'playing') return false;
  switch (move.type) {
    case 'deal':
      return (
        (pile(state, SP_STOCK)?.cards.length ?? 0) > 0 &&
        (state.options.allowDealWithEmpty || !hasEmptyColumn(state))
      );
    case 'move': {
      const { from: fromId, to: toId, count } = move;
      if (!Number.isInteger(count) || count < 1 || fromId === toId) return false;
      const from = pile(state, fromId);
      const to = pile(state, toId);
      if (from?.kind !== 'tableau' || to?.kind !== 'tableau') return false;
      if (count > from.cards.length) return false;
      const moving = from.cards.slice(from.cards.length - count);
      const first = moving[0];
      // Se construye sin importar el palo, pero solo se mueve en bloque una escalera del mismo palo.
      if (!first || !isSameSuitRun(moving)) return false;
      const target = topCard(to);
      return target === undefined || (target.faceUp && target.rank === first.rank + 1);
    }
    default:
      return assertNever(move);
  }
}

function isWon(state: SpiderState): boolean {
  return SP_FOUNDATIONS.every((id) => pile(state, id)?.cards.length === 13);
}

function finish(state: SpiderState, piles: readonly Pile[]): SpiderState {
  const next: SpiderState = { ...state, piles, moveCount: state.moveCount + 1 };
  return isWon(next) ? { ...next, status: 'won' } : next;
}

function apply(state: SpiderState, move: SpiderMove): SpiderState {
  switch (move.type) {
    case 'deal': {
      const stock = pile(state, SP_STOCK)?.cards ?? [];
      const n = Math.min(SP_TABLEAUS.length, stock.length);
      // Se toman desde arriba del mazo: la primera va a la columna 0.
      const dealt = stock.slice(stock.length - n).reverse();
      const piles = state.piles.map((p) => {
        if (p.id === SP_STOCK) return { ...p, cards: stock.slice(0, stock.length - n) };
        const col = SP_TABLEAUS.indexOf(p.id);
        const card = col >= 0 ? dealt[col] : undefined;
        return card ? { ...p, cards: [...p.cards, withFaceUp(card, true)] } : p;
      });
      return finish(state, removeCompleted(piles, SP_TABLEAUS));
    }
    case 'move': {
      const from = pile(state, move.from);
      const to = pile(state, move.to);
      if (!from || !to) return state;
      const cut = from.cards.length - move.count;
      const piles = state.piles.map((p) => {
        if (p.id === from.id) return { ...p, cards: flipTop(from.cards.slice(0, cut)) };
        if (p.id === to.id) return { ...p, cards: [...to.cards, ...from.cards.slice(cut)] };
        return p;
      });
      return finish(state, removeCompleted(piles, [to.id]));
    }
    default:
      return assertNever(move);
  }
}

function legalMoves(state: SpiderState): SpiderMove[] {
  if (state.status !== 'playing') return [];
  const moves: SpiderMove[] = [];
  if (isLegal(state, { type: 'deal' })) moves.push({ type: 'deal' });
  for (const fromId of SP_TABLEAUS) {
    const cards = pile(state, fromId)?.cards ?? [];
    for (let count = 1; count <= cards.length; count++) {
      if (!isSameSuitRun(cards.slice(cards.length - count))) break;
      for (const toId of SP_TABLEAUS) {
        const move: SpiderMove = { type: 'move', from: fromId, to: toId, count };
        if (isLegal(state, move)) moves.push(move);
      }
    }
  }
  return moves;
}

function describeMove(state: SpiderState, move: SpiderMove): MoveView {
  switch (move.type) {
    case 'deal': {
      const stock = pile(state, SP_STOCK)?.cards.length ?? 0;
      return { from: SP_STOCK, to: null, count: Math.min(10, stock), tapPile: SP_STOCK };
    }
    case 'move':
      return { from: move.from, to: move.to, count: move.count };
    default:
      return assertNever(move);
  }
}

function layout(): LayoutDescriptor {
  const top: PileSlot[] = [
    { pileId: SP_STOCK, kind: 'stock', emptyHint: 'stock', column: 0, row: 0, fan: 'none' },
    ...SP_FOUNDATIONS.map((pileId, i): PileSlot => ({
      pileId,
      kind: 'foundation',
      emptyHint: 'foundation',
      column: 2 + i,
      row: 0,
      fan: 'none',
    })),
  ];
  const tableau = SP_TABLEAUS.map((pileId, i): PileSlot => ({
    pileId,
    kind: 'tableau',
    emptyHint: 'any',
    column: i,
    row: 1,
    fan: 'down',
  }));
  // Las columnas de Spider crecen mucho: se planifica para escaleras largas.
  return { columns: 10, slots: [...top, ...tableau], fanDepth: 8 };
}

export const spiderRules: VariantRules<SpiderOptions, SpiderMove> = {
  id: 'spider',
  defaultOptions: SPIDER_DEFAULTS,
  validateOptions: validateSpiderOptions,
  deal,
  legalMoves,
  isLegal,
  apply,
  // El retiro de K→A ya ocurre dentro de cada move; no hay subidas a la fundación aparte.
  autoMoves: () => [],
  isWon,
  layout,
  describeMove,
};
