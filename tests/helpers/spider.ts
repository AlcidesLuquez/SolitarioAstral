import {
  formatCards,
  parseCards,
  SP_FOUNDATIONS,
  SP_STOCK,
  SP_TABLEAUS,
  SPIDER_DEFAULTS,
  withFaceUp,
  type Pile,
  type SpiderOptions,
  type SpiderState,
} from '../../src/engine';

export interface SpiderLayout {
  readonly stock?: string;
  readonly foundations?: readonly string[];
  readonly tableau?: readonly string[];
  readonly options?: Partial<SpiderOptions>;
}

export function spider(layout: SpiderLayout = {}): SpiderState {
  const piles: Pile[] = [
    {
      id: SP_STOCK,
      kind: 'stock',
      cards: parseCards(layout.stock ?? '').map((c) => withFaceUp(c, false)),
    },
    ...SP_FOUNDATIONS.map((id, i): Pile => ({
      id,
      kind: 'foundation',
      cards: parseCards(layout.foundations?.[i] ?? ''),
    })),
    ...SP_TABLEAUS.map((id, i): Pile => ({
      id,
      kind: 'tableau',
      cards: parseCards(layout.tableau?.[i] ?? ''),
    })),
  ];
  return {
    variant: 'spider',
    options: { ...SPIDER_DEFAULTS, ...layout.options },
    seed: '0000000000',
    piles,
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

export function spCards(state: SpiderState, id: string): string {
  const pile = state.piles.find((p) => p.id === id);
  if (!pile) throw new Error(`No existe la pila ${id}`);
  return formatCards(pile.cards);
}

/** Escalera K→A de un palo, con sufijo de copia opcional. */
export function fullRun(suit: 'H' | 'D' | 'C' | 'S', copy = ''): string {
  return ['K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2', 'A']
    .map((r) => `${r}${suit}${copy}`)
    .join(' ');
}

/** Diez columnas ocupadas con cartas que no interactúan (para poder repartir). */
export const SP_FILLER = [
  '5H',
  '5H.1',
  '5H.2',
  '5H.3',
  '5H.4',
  '5H.5',
  '5H.6',
  '5H.7',
  '5D',
  '5D.1',
];
