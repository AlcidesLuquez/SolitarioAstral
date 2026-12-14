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
  type Suit,
  type VariantRules,
} from '../../core/types';
import {
  acceptsOnFoundation,
  findPile,
  flipTop,
  isAlternatingRun,
  replacePiles,
  stacksAlternating,
  topCard,
} from '../shared/piles';
import { KLONDIKE_DEFAULTS, validateKlondikeOptions, type KlondikeOptions } from './options';

export type KlondikeMove =
  /** Robar del stock al waste (1 o 3 cartas, según opciones). */
  | { readonly type: 'draw' }
  /** Volver el waste al stock (consume un redeal). */
  | { readonly type: 'recycle' }
  /** Mover `count` cartas de arriba de `from` a `to`. */
  | { readonly type: 'move'; readonly from: string; readonly to: string; readonly count: number };

export type KlondikeState = GameState<KlondikeOptions>;

export const STOCK = 'stock';
export const WASTE = 'waste';
export const FOUNDATIONS = ['foundation-0', 'foundation-1', 'foundation-2', 'foundation-3'];
export const TABLEAUS = [0, 1, 2, 3, 4, 5, 6].map((i) => `tableau-${String(i)}`);

/** Contador de redeals usados en `GameState.counters`. */
export const REDEALS_USED = 'redealsUsed';

function pile(state: KlondikeState, id: string): Pile | undefined {
  return findPile(state.piles, id);
}

function redealsUsed(state: KlondikeState): number {
  return state.counters[REDEALS_USED] ?? 0;
}

/** Quedan redeals disponibles. */
export function canRecycle(state: KlondikeState): boolean {
  const { redeals } = state.options;
  return redeals === 'unlimited' || redealsUsed(state) < redeals;
}

function deal(seed: string, options: KlondikeOptions): KlondikeState {
  const deck = shuffle(createDecks(1), createRng(seed, 'klondike'));
  const columns: Card[][] = TABLEAUS.map(() => []);
  let next = 0;
  // Reparto clásico por filas: la fila r pone una carta en las columnas r..6.
  for (let row = 0; row < 7; row++) {
    for (let col = row; col < 7; col++) {
      const card = deck[next++];
      if (card) columns[col]?.push(withFaceUp(card, col === row));
    }
  }
  const stock = deck.slice(next).map((c) => withFaceUp(c, false));
  return {
    variant: 'klondike',
    options,
    seed,
    piles: [
      { id: STOCK, kind: 'stock', cards: stock },
      { id: WASTE, kind: 'waste', cards: [] },
      ...FOUNDATIONS.map((id): Pile => ({ id, kind: 'foundation', cards: [] })),
      ...TABLEAUS.map((id, i): Pile => ({ id, kind: 'tableau', cards: columns[i] ?? [] })),
    ],
    moveCount: 0,
    status: 'playing',
    counters: { [REDEALS_USED]: 0 },
  };
}

function isLegalTransfer(
  state: KlondikeState,
  fromId: string,
  toId: string,
  count: number,
): boolean {
  if (!Number.isInteger(count) || count < 1 || fromId === toId) return false;
  const from = pile(state, fromId);
  const to = pile(state, toId);
  if (!from || !to || count > from.cards.length) return false;

  // Origen: waste y fundaciones mueven solo la carta de arriba; el tableau, una escalera.
  switch (from.kind) {
    case 'waste':
    case 'foundation':
      if (count !== 1) return false;
      break;
    case 'tableau':
      break;
    case 'stock':
    case 'freecell':
      return false;
    default:
      return assertNever(from.kind);
  }
  const moving = from.cards.slice(from.cards.length - count);
  const first = moving[0];
  if (!first || !isAlternatingRun(moving)) return false;

  switch (to.kind) {
    case 'foundation':
      return count === 1 && from.kind !== 'foundation' && acceptsOnFoundation(to, first);
    case 'tableau': {
      const target = topCard(to);
      if (target === undefined) return first.rank === 13;
      return target.faceUp && stacksAlternating(target, first);
    }
    case 'stock':
    case 'waste':
    case 'freecell':
      return false;
    default:
      return assertNever(to.kind);
  }
}

function isLegal(state: KlondikeState, move: KlondikeMove): boolean {
  if (state.status !== 'playing') return false;
  switch (move.type) {
    case 'draw':
      return (pile(state, STOCK)?.cards.length ?? 0) > 0;
    case 'recycle':
      return (
        (pile(state, STOCK)?.cards.length ?? 1) === 0 &&
        (pile(state, WASTE)?.cards.length ?? 0) > 0 &&
        canRecycle(state)
      );
    case 'move':
      return isLegalTransfer(state, move.from, move.to, move.count);
    default:
      return assertNever(move);
  }
}

function isWon(state: KlondikeState): boolean {
  return FOUNDATIONS.every((id) => pile(state, id)?.cards.length === 13);
}

function finish(
  state: KlondikeState,
  piles: readonly Pile[],
  counters = state.counters,
): KlondikeState {
  const next: KlondikeState = { ...state, piles, counters, moveCount: state.moveCount + 1 };
  return isWon(next) ? { ...next, status: 'won' } : next;
}

function apply(state: KlondikeState, move: KlondikeMove): KlondikeState {
  switch (move.type) {
    case 'draw': {
      const stock = pile(state, STOCK)?.cards ?? [];
      const waste = pile(state, WASTE)?.cards ?? [];
      const n = Math.min(state.options.draw, stock.length);
      // Se roban de a una desde arriba: la última robada queda arriba del waste.
      const drawn = stock
        .slice(stock.length - n)
        .reverse()
        .map((c) => withFaceUp(c, true));
      return finish(
        state,
        replacePiles(state.piles, {
          [STOCK]: stock.slice(0, stock.length - n),
          [WASTE]: [...waste, ...drawn],
        }),
      );
    }
    case 'recycle': {
      const waste = pile(state, WASTE)?.cards ?? [];
      const stock = [...waste].reverse().map((c) => withFaceUp(c, false));
      return finish(state, replacePiles(state.piles, { [STOCK]: stock, [WASTE]: [] }), {
        ...state.counters,
        [REDEALS_USED]: redealsUsed(state) + 1,
      });
    }
    case 'move': {
      const from = pile(state, move.from);
      const to = pile(state, move.to);
      if (!from || !to) return state;
      const cut = from.cards.length - move.count;
      const remaining = from.cards.slice(0, cut);
      return finish(
        state,
        replacePiles(state.piles, {
          // Al destapar una carta boca abajo del tableau, se da vuelta sola.
          [from.id]: from.kind === 'tableau' ? flipTop(remaining) : remaining,
          [to.id]: [...to.cards, ...from.cards.slice(cut)],
        }),
      );
    }
    default:
      return assertNever(move);
  }
}

function legalMoves(state: KlondikeState): KlondikeMove[] {
  if (state.status !== 'playing') return [];
  const moves: KlondikeMove[] = [];
  if (isLegal(state, { type: 'draw' })) moves.push({ type: 'draw' });
  if (isLegal(state, { type: 'recycle' })) moves.push({ type: 'recycle' });

  const targets = [...FOUNDATIONS, ...TABLEAUS];
  const tryMove = (from: string, count: number): void => {
    for (const to of targets) {
      if (isLegalTransfer(state, from, to, count)) moves.push({ type: 'move', from, to, count });
    }
  };

  tryMove(WASTE, 1);
  for (const id of FOUNDATIONS) tryMove(id, 1);
  for (const id of TABLEAUS) {
    const cards = pile(state, id)?.cards ?? [];
    for (let count = 1; count <= cards.length; count++) {
      if (!isAlternatingRun(cards.slice(cards.length - count))) break;
      tryMove(id, count);
    }
  }
  return moves;
}

/**
 * Una carta sube sola a la fundación solo si nunca puede hacer falta en el tableau: es un As
 * o un 2, o las dos fundaciones del color opuesto ya tienen el rango anterior (así ninguna
 * carta de rango r-1 del otro color necesita apoyarse en ella).
 */
function isSafeForFoundation(state: KlondikeState, card: Card): boolean {
  if (card.rank <= 2) return true;
  const red = card.suit === 'hearts' || card.suit === 'diamonds';
  const opposite: readonly Suit[] = red ? ['clubs', 'spades'] : ['hearts', 'diamonds'];
  return opposite.every((suit) =>
    FOUNDATIONS.some((id) => {
      const foundation = pile(state, id);
      const top = foundation && topCard(foundation);
      return top !== undefined && top.suit === suit && top.rank >= card.rank - 1;
    }),
  );
}

function nextSafeFoundationMove(state: KlondikeState): KlondikeMove | undefined {
  for (const from of [WASTE, ...TABLEAUS]) {
    const source = pile(state, from);
    const card = source && topCard(source);
    if (!card?.faceUp || !isSafeForFoundation(state, card)) continue;
    for (const to of FOUNDATIONS) {
      if (isLegalTransfer(state, from, to, 1)) return { type: 'move', from, to, count: 1 };
    }
  }
  return undefined;
}

function autoMoves(state: KlondikeState): KlondikeMove[] {
  const moves: KlondikeMove[] = [];
  let current = state;
  for (let move = nextSafeFoundationMove(current); move; move = nextSafeFoundationMove(current)) {
    moves.push(move);
    current = apply(current, move);
  }
  return moves;
}

function describeMove(state: KlondikeState, move: KlondikeMove): MoveView {
  switch (move.type) {
    case 'draw': {
      const stock = pile(state, STOCK)?.cards.length ?? 0;
      return { from: STOCK, to: WASTE, count: Math.min(state.options.draw, stock), tapPile: STOCK };
    }
    case 'recycle':
      return {
        from: WASTE,
        to: STOCK,
        count: pile(state, WASTE)?.cards.length ?? 0,
        tapPile: STOCK,
      };
    case 'move':
      return { from: move.from, to: move.to, count: move.count };
    default:
      return assertNever(move);
  }
}

function layout(options: KlondikeOptions): LayoutDescriptor {
  const top: PileSlot[] = [
    { pileId: STOCK, kind: 'stock', emptyHint: 'stock', column: 0, row: 0, fan: 'none' },
    options.draw === 3
      ? {
          pileId: WASTE,
          kind: 'waste',
          emptyHint: 'any',
          column: 1,
          row: 0,
          fan: 'right',
          maxVisibleFan: 3,
        }
      : { pileId: WASTE, kind: 'waste', emptyHint: 'any', column: 1, row: 0, fan: 'none' },
    ...FOUNDATIONS.map((pileId, i): PileSlot => ({
      pileId,
      kind: 'foundation',
      emptyHint: 'foundation',
      column: 3 + i,
      row: 0,
      fan: 'none',
    })),
  ];
  const tableau = TABLEAUS.map((pileId, i): PileSlot => ({
    pileId,
    kind: 'tableau',
    emptyHint: 'king',
    column: i,
    row: 1,
    fan: 'down',
  }));
  return { columns: 7, slots: [...top, ...tableau] };
}

export const klondikeRules: VariantRules<KlondikeOptions, KlondikeMove> = {
  id: 'klondike',
  defaultOptions: KLONDIKE_DEFAULTS,
  validateOptions: validateKlondikeOptions,
  deal,
  legalMoves,
  isLegal,
  apply,
  autoMoves,
  isWon,
  layout,
  describeMove,
};
