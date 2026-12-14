import { suitColor } from '../../core/cards';
import type { Card, Pile } from '../../core/types';
import { findPile, topCard } from './piles';

/**
 * Una carta sube sola a la fundación solo si nunca puede hacer falta en el tableau: es un As
 * o un 2, o las dos fundaciones del color opuesto ya tienen el rango anterior (así ninguna
 * carta de rango r-1 del otro color necesita apoyarse en ella). Vale para variantes que
 * construyen alternando color (Klondike, FreeCell).
 */
export function isSafeForFoundation(
  piles: readonly Pile[],
  foundationIds: readonly string[],
  card: Card,
): boolean {
  if (card.rank <= 2) return true;
  const color = suitColor(card.suit);
  let oppositeReady = 0;
  for (const id of foundationIds) {
    const foundation = findPile(piles, id);
    const top = foundation && topCard(foundation);
    if (top && suitColor(top.suit) !== color && top.rank >= card.rank - 1) oppositeReady++;
  }
  return oppositeReady >= 2;
}
