import { cardId, rankLabel, suitLetter } from './cards';
import type { Card, Rank, Suit } from './types';

/**
 * Notación compacta de cartas para tests, depuración y logs técnicos (no es texto de UI):
 * `AH`, `10S` (o `TS`), `QD`, `KC`. Un prefijo `#` indica boca abajo: `#7C`.
 * Un sufijo `.n` indica la copia en partidas con varios mazos: `KH.1`.
 */
const NOTATION = /^(#?)(A|[2-9]|10|T|J|Q|K)([HDCS])(?:\.(\d+))?$/;

const SUIT_BY_LETTER: Readonly<Record<string, Suit>> = {
  H: 'hearts',
  D: 'diamonds',
  C: 'clubs',
  S: 'spades',
};

const RANK_BY_LABEL: Readonly<Record<string, Rank>> = {
  A: 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  T: 10,
  J: 11,
  Q: 12,
  K: 13,
};

export function parseCard(text: string): Card {
  const match = NOTATION.exec(text.trim().toUpperCase());
  const suit = match ? SUIT_BY_LETTER[match[3] ?? ''] : undefined;
  const rank = match ? RANK_BY_LABEL[match[2] ?? ''] : undefined;
  if (!match || suit === undefined || rank === undefined) {
    throw new SyntaxError(`Carta inválida: "${text}"`);
  }
  const copy = match[4] === undefined ? 0 : Number(match[4]);
  return { id: cardId(suit, rank, copy), suit, rank, faceUp: match[1] !== '#' };
}

/** Varias cartas separadas por espacios, de abajo hacia arriba. Texto vacío = sin cartas. */
export function parseCards(text: string): Card[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  return tokens.map(parseCard);
}

export function formatCard(card: Card): string {
  const copy = card.id.includes('.') ? card.id.slice(card.id.indexOf('.')) : '';
  return `${card.faceUp ? '' : '#'}${rankLabel(card.rank)}${suitLetter(card.suit)}${copy}`;
}

export function formatCards(cards: readonly Card[]): string {
  return cards.map(formatCard).join(' ');
}
