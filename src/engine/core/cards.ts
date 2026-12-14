import { RANKS, SUITS, type Card, type Rank, type Suit, type SuitColor } from './types';

const SUIT_LETTER: Readonly<Record<Suit, string>> = {
  hearts: 'H',
  diamonds: 'D',
  clubs: 'C',
  spades: 'S',
};

const RANK_LABEL: Readonly<Record<Rank, string>> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

export function suitColor(suit: Suit): SuitColor {
  return suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
}

export function suitLetter(suit: Suit): string {
  return SUIT_LETTER[suit];
}

export function rankLabel(rank: Rank): string {
  return RANK_LABEL[rank];
}

/** Id técnico de una carta: `KH` para la primera copia, `KH.1`, `KH.2`… para las siguientes. */
export function cardId(suit: Suit, rank: Rank, copy: number): string {
  const base = `${RANK_LABEL[rank]}${SUIT_LETTER[suit]}`;
  return copy === 0 ? base : `${base}.${String(copy)}`;
}

export interface DeckSpec {
  /** Palos que se usan; cada palo aporta 13 cartas por copia. */
  readonly suits: readonly Suit[];
  /** Cuántas copias de cada palo (1 mazo de 4 palos = 1; Spider 1 palo = 8). */
  readonly copiesPerSuit: number;
}

/** Crea cartas ordenadas (por copia, palo y rango), todas boca abajo. */
export function createCards(spec: DeckSpec): Card[] {
  if (!Number.isInteger(spec.copiesPerSuit) || spec.copiesPerSuit < 1) {
    throw new RangeError('copiesPerSuit debe ser un entero >= 1');
  }
  if (spec.suits.length === 0 || new Set(spec.suits).size !== spec.suits.length) {
    throw new RangeError('suits debe tener al menos un palo y sin repetir');
  }
  const cards: Card[] = [];
  for (let copy = 0; copy < spec.copiesPerSuit; copy++) {
    for (const suit of spec.suits) {
      for (const rank of RANKS) {
        cards.push({ id: cardId(suit, rank, copy), suit, rank, faceUp: false });
      }
    }
  }
  return cards;
}

/** `n` mazos franceses completos de 52 cartas. */
export function createDecks(n: number): Card[] {
  return createCards({ suits: SUITS, copiesPerSuit: n });
}

/**
 * Mazos de Spider: siempre 104 cartas. Con 1 palo usa picas; con 2, picas y corazones
 * (un negro y un rojo, la convención habitual).
 */
/**
 * Mazo de Spider; con un palo se usa `oneSuit` y con dos el par negro + rojo elegido (picas y
 * corazones por defecto). Cambiar los palos no cambia el orden de los rangos.
 */
export function createSpiderCards(
  suitCount: 1 | 2 | 4,
  oneSuit: Suit = 'spades',
  pair: readonly [Suit, Suit] = ['spades', 'hearts'],
): Card[] {
  const suits: readonly Suit[] = suitCount === 1 ? [oneSuit] : suitCount === 2 ? pair : SUITS;
  return createCards({ suits, copiesPerSuit: 8 / suitCount });
}

export function withFaceUp(card: Card, faceUp: boolean): Card {
  return card.faceUp === faceUp ? card : { ...card, faceUp };
}
