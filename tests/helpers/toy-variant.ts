import {
  createDecks,
  createRng,
  shuffle,
  withFaceUp,
  type GameState,
  type OptionsResult,
  type VariantRules,
} from '../../src/engine';

/**
 * Variante de juguete para probar el núcleo sin depender de una variante real:
 * un stock y una pila de descarte; el único move es "dar vuelta" la carta de arriba.
 */
export interface ToyOptions {
  readonly cards: number;
}

export type ToyMove = { readonly type: 'flip' } | { readonly type: 'noop' };

export const toyRules: VariantRules<ToyOptions, ToyMove> = {
  id: 'toy',
  defaultOptions: { cards: 5 },
  validateOptions(input: unknown): OptionsResult<ToyOptions> {
    if (typeof input !== 'object' || input === null || !('cards' in input)) {
      return { ok: false, errors: [{ code: 'invalid-type', field: 'cards' }] };
    }
    const { cards } = input;
    if (typeof cards !== 'number' || !Number.isInteger(cards) || cards < 1 || cards > 52) {
      return { ok: false, errors: [{ code: 'invalid-value', field: 'cards' }] };
    }
    return { ok: true, options: { cards } };
  },
  deal(seed, options) {
    const cards = shuffle(createDecks(1), createRng(seed)).slice(0, options.cards);
    return {
      variant: 'toy',
      options,
      seed,
      piles: [
        { id: 'stock', kind: 'stock', cards },
        { id: 'waste', kind: 'waste', cards: [] },
      ],
      moveCount: 0,
      status: 'playing',
      counters: {},
    };
  },
  legalMoves(state) {
    return state.piles[0]?.cards.length ? [{ type: 'flip' }] : [];
  },
  isLegal(state, move) {
    switch (move.type) {
      case 'flip':
        return (state.piles[0]?.cards.length ?? 0) > 0;
      case 'noop':
        return false;
    }
  },
  apply(state, move): GameState<ToyOptions> {
    if (move.type !== 'flip') return state;
    const [stock, waste] = state.piles;
    if (!stock || !waste) return state;
    const top = stock.cards.at(-1);
    if (!top) return state;
    const next: GameState<ToyOptions> = {
      ...state,
      piles: [
        { ...stock, cards: stock.cards.slice(0, -1) },
        { ...waste, cards: [...waste.cards, withFaceUp(top, true)] },
      ],
      moveCount: state.moveCount + 1,
    };
    return this.isWon(next) ? { ...next, status: 'won' } : next;
  },
  autoMoves() {
    return [];
  },
  isWon(state) {
    return state.piles[0]?.cards.length === 0;
  },
  describeMove() {
    return { from: 'stock', to: 'waste', count: 1, tapPile: 'stock' };
  },
  layout() {
    return {
      columns: 2,
      slots: [
        { pileId: 'stock', kind: 'stock', emptyHint: 'stock', column: 0, row: 0, fan: 'none' },
        { pileId: 'waste', kind: 'waste', emptyHint: 'any', column: 1, row: 0, fan: 'none' },
      ],
    };
  },
};
