import {
  formatCards,
  parseCards,
  SC_FOUNDATIONS,
  SC_STOCK,
  SC_TABLEAUS,
  SCORPION_DEFAULTS,
  withFaceUp,
  YK_FOUNDATIONS,
  YK_TABLEAUS,
  YUKON_DEFAULTS,
  type GameState,
  type Pile,
  type ScorpionOptions,
  type ScorpionState,
  type YukonOptions,
  type YukonState,
} from '../../src/engine';

export interface TableauLayout<TOptions> {
  readonly foundations?: readonly string[];
  /** Usar `#` para las cartas boca abajo: `'#KS #3D 7H'`. */
  readonly tableau?: readonly string[];
  readonly stock?: string;
  readonly options?: Partial<TOptions>;
}

function piles(
  foundations: readonly string[],
  tableaus: readonly string[],
  layout: TableauLayout<unknown>,
): Pile[] {
  return [
    ...foundations.map((id, i): Pile => ({
      id,
      kind: 'foundation',
      cards: parseCards(layout.foundations?.[i] ?? ''),
    })),
    ...tableaus.map((id, i): Pile => ({
      id,
      kind: 'tableau',
      cards: parseCards(layout.tableau?.[i] ?? ''),
    })),
  ];
}

export function yukon(layout: TableauLayout<YukonOptions> = {}): YukonState {
  return {
    variant: 'yukon',
    options: { ...YUKON_DEFAULTS, ...layout.options },
    seed: '0000000000',
    piles: piles(YK_FOUNDATIONS, YK_TABLEAUS, layout),
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

export function scorpion(layout: TableauLayout<ScorpionOptions> = {}): ScorpionState {
  return {
    variant: 'scorpion',
    options: { ...SCORPION_DEFAULTS, ...layout.options },
    seed: '0000000000',
    piles: [
      {
        id: SC_STOCK,
        kind: 'stock',
        cards: parseCards(layout.stock ?? '').map((c) => withFaceUp(c, false)),
      },
      ...piles(SC_FOUNDATIONS, SC_TABLEAUS, layout),
    ],
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

export function cardsIn(state: GameState, id: string): string {
  const pile = state.piles.find((p) => p.id === id);
  if (!pile) throw new Error(`No existe la pila ${id}`);
  return formatCards(pile.cards);
}
