import {
  FOUNDATIONS,
  formatCards,
  KLONDIKE_DEFAULTS,
  parseCards,
  REDEALS_USED,
  STOCK,
  TABLEAUS,
  WASTE,
  withFaceUp,
  type KlondikeOptions,
  type KlondikeState,
  type Pile,
} from '../../src/engine';

export interface KlondikeLayout {
  /** De abajo hacia arriba; siempre quedan boca abajo. */
  readonly stock?: string;
  readonly waste?: string;
  readonly foundations?: readonly string[];
  /** Usar `#` para las cartas boca abajo: `'#KS #3D 7H'`. */
  readonly tableau?: readonly string[];
  readonly options?: Partial<KlondikeOptions>;
  readonly redealsUsed?: number;
}

/** Arma un estado de Klondike a mano, legible como el tablero. */
export function klondike(layout: KlondikeLayout = {}): KlondikeState {
  const piles: Pile[] = [
    {
      id: STOCK,
      kind: 'stock',
      cards: parseCards(layout.stock ?? '').map((c) => withFaceUp(c, false)),
    },
    { id: WASTE, kind: 'waste', cards: parseCards(layout.waste ?? '') },
    ...FOUNDATIONS.map((id, i): Pile => ({
      id,
      kind: 'foundation',
      cards: parseCards(layout.foundations?.[i] ?? ''),
    })),
    ...TABLEAUS.map((id, i): Pile => ({
      id,
      kind: 'tableau',
      cards: parseCards(layout.tableau?.[i] ?? ''),
    })),
  ];
  return {
    variant: 'klondike',
    options: { ...KLONDIKE_DEFAULTS, ...layout.options },
    seed: '0000000000',
    piles,
    moveCount: 0,
    status: 'playing',
    counters: { [REDEALS_USED]: layout.redealsUsed ?? 0 },
  };
}

/** Las cartas de una pila en notación, para comparar contra el tablero esperado. */
export function cardsOf(state: KlondikeState, id: string): string {
  const pile = state.piles.find((p) => p.id === id);
  if (!pile) throw new Error(`No existe la pila ${id}`);
  return formatCards(pile.cards);
}

/** Fundación completa de un palo, de As a `upTo`. */
export function run(suit: 'H' | 'D' | 'C' | 'S', upTo: number): string {
  const labels = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  return labels
    .slice(0, upTo)
    .map((l) => `${l}${suit}`)
    .join(' ');
}
