/**
 * Por qué una jugada no vale (modo práctica): un código de motivo, que la UI traduce. Función
 * pura por variante, coherente con las reglas de cada una. Solo se llama con jugadas que ya
 * resultaron ilegales; devuelve `null` si no hay un motivo claro que explicar.
 */
import { suitColor } from '../../core/cards';
import type { Card, GameState, Pile } from '../../core/types';
import { maxMovable, type FreeCellState } from '../freecell/rules';
import { findPile, topCard } from './piles';

export type IllegalReason =
  /** A la fundación va solo una carta, empezando por el As y siguiendo el palo en orden. */
  | 'foundation-ace'
  | 'foundation-order'
  | 'foundation-one'
  /** En columnas: rango siguiente y color alternado / mismo palo / cualquier palo. */
  | 'tableau-alternate'
  | 'tableau-suit'
  | 'tableau-rank'
  /** Columna vacía: solo un Rey. */
  | 'empty-king'
  /** El grupo que se quiere mover no está en escalera (o no es del mismo palo, en Spider). */
  | 'run-broken'
  | 'run-suit'
  /** FreeCell: el grupo es más largo de lo que permiten las celdas y columnas libres. */
  | 'too-many'
  /** Celda ocupada, o más de una carta a una celda. */
  | 'cell-busy'
  /** Cartas de la fundación que no vuelven (FreeCell) o pilas de las que no se saca. */
  | 'no-take-back';

/** Juegos donde las columnas se arman alternando color. */
function alternates(state: GameState): boolean {
  if (state.variant === 'klondike' || state.variant === 'freecell') return true;
  if (state.variant === 'yukon') {
    const options = state.options as { readonly building?: string }; // opciones de Yukon
    return options.building !== 'suit';
  }
  return false;
}

/** Juegos donde se mueve cualquier carta boca arriba con lo que tenga encima. */
function movesAnyStack(variant: string): boolean {
  return variant === 'yukon' || variant === 'scorpion';
}

function isRun(cards: readonly Card[], test: (lower: Card, upper: Card) => boolean): boolean {
  for (let i = 1; i < cards.length; i++) {
    const lower = cards[i - 1];
    const upper = cards[i];
    if (!lower || !upper || !test(lower, upper)) return false;
  }
  return true;
}

function emptyTakesOnlyKing(state: GameState): boolean {
  if (state.variant === 'klondike' || state.variant === 'yukon') return true;
  if (state.variant === 'scorpion') {
    const options = state.options as { readonly emptyColumn?: string }; // opciones de Scorpion
    return options.emptyColumn !== 'any';
  }
  return false;
}

export function explainIllegal(
  state: GameState,
  fromId: string,
  toId: string,
  count: number,
): IllegalReason | null {
  const from: Pile | undefined = findPile(state.piles, fromId);
  const to: Pile | undefined = findPile(state.piles, toId);
  if (!from || !to || count < 1 || count > from.cards.length) return null;
  const moving = from.cards.slice(from.cards.length - count);
  const first = moving[0];
  if (!first) return null;

  if (from.kind === 'foundation' && state.variant !== 'klondike') return 'no-take-back';

  // El grupo que se levanta.
  if (count > 1 && !movesAnyStack(state.variant)) {
    const ordered = isRun(moving, (l, u) => l.rank === u.rank + 1);
    if (!ordered) return 'run-broken';
    if (state.variant === 'spider' && !isRun(moving, (l, u) => l.suit === u.suit)) {
      return 'run-suit';
    }
    if (alternates(state) && !isRun(moving, (l, u) => suitColor(l.suit) !== suitColor(u.suit))) {
      return 'run-broken';
    }
  }

  switch (to.kind) {
    case 'foundation': {
      if (count > 1) return 'foundation-one';
      const top = topCard(to);
      if (!top) return first.rank === 1 ? null : 'foundation-ace';
      return top.suit === first.suit && top.rank + 1 === first.rank ? null : 'foundation-order';
    }
    case 'freecell':
      return to.cards.length > 0 || count > 1 ? 'cell-busy' : null;
    case 'tableau': {
      const target = topCard(to);
      if (!target) {
        return emptyTakesOnlyKing(state) && first.rank !== 13 ? 'empty-king' : null;
      }
      if (target.rank !== first.rank + 1) {
        if (state.variant === 'spider') return 'tableau-rank';
        return alternates(state) ? 'tableau-alternate' : 'tableau-suit';
      }
      if (alternates(state) && suitColor(target.suit) === suitColor(first.suit)) {
        return 'tableau-alternate';
      }
      if (!alternates(state) && state.variant !== 'spider' && target.suit !== first.suit) {
        return 'tableau-suit';
      }
      if (state.variant === 'freecell' && count > maxMovable(state as FreeCellState, toId)) {
        return 'too-many'; // variante comprobada en la condición
      }
      return null;
    }
    case 'stock':
    case 'waste':
      return 'no-take-back';
  }
}
