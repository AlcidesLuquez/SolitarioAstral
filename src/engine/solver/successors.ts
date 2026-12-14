/**
 * Generadores de sucesores para el solver: los moves legales menos los que no aportan nada
 * (podas clásicas) y, en Klondike, el mazo comprimido en macro-moves.
 */
import type { BaseMove, Card, GameState, Pile, VariantRules } from '../core/types';
import { freeCellRules, type FreeCellMove, type FreeCellState } from '../variants/freecell/rules';
import {
  klondikeRules,
  STOCK,
  WASTE,
  type KlondikeMove,
  type KlondikeState,
} from '../variants/klondike/rules';
import { findPile, stacksAlternating } from '../variants/shared/piles';
import { spiderRules, type SpiderMove, type SpiderState } from '../variants/spider/rules';

export interface Successor<TOptions> {
  /** Moves a aplicar en orden (más de uno en los macro-moves). */
  readonly moves: readonly BaseMove[];
  readonly state: GameState<TOptions>;
}

export type SuccessorFn<TOptions> = (state: GameState<TOptions>) => Successor<TOptions>[];

interface Transfer {
  readonly from: string;
  readonly to: string;
  readonly count: number;
}

/** Cartas que se mueven, la que queda debajo y el destino de un traspaso entre columnas. */
function transferParts(
  piles: readonly Pile[],
  move: Transfer,
): { base: Card; parent: Card | undefined; target: Pile } | null {
  const from = findPile(piles, move.from);
  const target = findPile(piles, move.to);
  if (from?.kind !== 'tableau' || target?.kind !== 'tableau') return null;
  const at = from.cards.length - move.count;
  const base = from.cards[at];
  if (!base) return null;
  return { base, parent: from.cards[at - 1], target };
}

/**
 * Traspasos inútiles en variantes de colores alternados: mover una escalera que ya está bien
 * apoyada a otra columna, o una columna entera a una columna vacía.
 */
function pointlessAlternating(piles: readonly Pile[], move: Transfer): boolean {
  const parts = transferParts(piles, move);
  if (!parts) return false;
  const { base, parent, target } = parts;
  if (!parent) return target.cards.length === 0;
  return parent.faceUp && stacksAlternating(parent, base);
}

/**
 * Spider: no tiene sentido mover un bloque que ya está sobre su carta natural del mismo palo;
 * si está sobre una de otro palo, solo vale moverlo sobre una del mismo palo.
 */
function pointlessSpider(piles: readonly Pile[], move: Transfer): boolean {
  const parts = transferParts(piles, move);
  if (!parts) return false;
  const { base, parent, target } = parts;
  if (!parent) return target.cards.length === 0;
  if (!parent.faceUp || parent.rank !== base.rank + 1) return false;
  if (parent.suit === base.suit) return true;
  const top = target.cards[target.cards.length - 1];
  return top?.suit !== base.suit;
}

function expand<TOptions, TMove extends BaseMove>(
  rules: VariantRules<TOptions, TMove>,
  state: GameState<TOptions>,
  moves: readonly TMove[],
): Successor<TOptions>[] {
  return moves.map((move) => ({ moves: [move], state: rules.apply(state, move) }));
}

export function freeCellSuccessors(state: FreeCellState): Successor<FreeCellState['options']>[] {
  const moves = freeCellRules
    .legalMoves(state)
    .filter((m: FreeCellMove) => !pointlessAlternating(state.piles, m));
  return expand(freeCellRules, state, moves);
}

export function spiderSuccessors(state: SpiderState): Successor<SpiderState['options']>[] {
  const moves = spiderRules
    .legalMoves(state)
    .filter((m: SpiderMove) => m.type !== 'move' || !pointlessSpider(state.piles, m));
  return expand(spiderRules, state, moves);
}

/** Moves que sacan la carta de arriba del descarte (a la fundación o a una columna). */
function wasteMoves(state: KlondikeState): KlondikeMove[] {
  const result: KlondikeMove[] = [];
  for (const pile of state.piles) {
    if (pile.kind !== 'foundation' && pile.kind !== 'tableau') continue;
    const move: KlondikeMove = { type: 'move', from: WASTE, to: pile.id, count: 1 };
    if (klondikeRules.isLegal(state, move)) result.push(move);
  }
  return result;
}

/**
 * Klondike: además de los moves de la mesa, cada carta que se puede alcanzar robando del mazo
 * se ofrece como un macro-move "robar (y reciclar) hasta que quede arriba, y jugarla".
 * Robar sin jugar nunca hace falta por sí solo, así que no se ofrece.
 */
export function klondikeSuccessors(state: KlondikeState): Successor<KlondikeState['options']>[] {
  const moves = klondikeRules.legalMoves(state).filter(
    (m) =>
      m.type === 'move' &&
      // Bajar de la fundación casi nunca hace falta y multiplica los estados.
      !m.from.startsWith('foundation') &&
      !pointlessAlternating(state.piles, m),
  );
  const result = expand(klondikeRules, state, moves);

  const seen = new Set<string>();
  const sequence: KlondikeMove[] = [];
  let current = state;
  for (let i = 0; i < 200; i++) {
    const draw: KlondikeMove = { type: 'draw' };
    const recycle: KlondikeMove = { type: 'recycle' };
    const step = klondikeRules.isLegal(current, draw)
      ? draw
      : klondikeRules.isLegal(current, recycle)
        ? recycle
        : null;
    if (!step) break;
    current = klondikeRules.apply(current, step);
    sequence.push(step);
    const stock = findPile(current.piles, STOCK)?.cards.length ?? 0;
    const waste = findPile(current.piles, WASTE)?.cards.length ?? 0;
    // Mismo reparto de mazo y descarte que antes: se completó una vuelta.
    const key = `${String(stock)}/${String(waste)}`;
    if (seen.has(key)) break;
    seen.add(key);
    for (const play of wasteMoves(current)) {
      result.push({ moves: [...sequence, play], state: klondikeRules.apply(current, play) });
    }
  }
  return result;
}
