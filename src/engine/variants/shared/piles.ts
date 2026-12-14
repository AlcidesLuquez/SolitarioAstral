import { suitColor } from '../../core/cards';
import type { Card, Pile } from '../../core/types';

/** Índice de una pila por id, o -1. */
export function pileIndex(piles: readonly Pile[], id: string): number {
  return piles.findIndex((p) => p.id === id);
}

export function findPile(piles: readonly Pile[], id: string): Pile | undefined {
  return piles.find((p) => p.id === id);
}

export function topCard(pile: Pile): Card | undefined {
  return pile.cards.at(-1);
}

/**
 * Reemplaza las pilas indicadas y conserva las demás por referencia (structural sharing).
 */
export function replacePiles(
  piles: readonly Pile[],
  changes: Readonly<Record<string, readonly Card[]>>,
): Pile[] {
  return piles.map((p) => {
    const cards = changes[p.id];
    return cards === undefined ? p : { ...p, cards };
  });
}

/** `upper` puede ir encima de `lower` en una escalera descendente de colores alternados. */
export function stacksAlternating(lower: Card, upper: Card): boolean {
  return lower.rank === upper.rank + 1 && suitColor(lower.suit) !== suitColor(upper.suit);
}

/** Todas boca arriba y en escalera descendente de colores alternados (de abajo hacia arriba). */
export function isAlternatingRun(cards: readonly Card[]): boolean {
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card?.faceUp) return false;
    const prev = cards[i - 1];
    if (prev && !stacksAlternating(prev, card)) return false;
  }
  return true;
}

/** `card` puede subir a la fundación `pile`: As en vacía, o mismo palo y rango siguiente. */
export function acceptsOnFoundation(pile: Pile, card: Card): boolean {
  const top = topCard(pile);
  return top === undefined ? card.rank === 1 : top.suit === card.suit && top.rank + 1 === card.rank;
}

/** Si la carta de arriba de una columna quedó boca abajo, la da vuelta. */
export function flipTop(cards: readonly Card[]): readonly Card[] {
  const top = cards.at(-1);
  if (top === undefined || top.faceUp) return cards;
  return [...cards.slice(0, -1), { ...top, faceUp: true }];
}
