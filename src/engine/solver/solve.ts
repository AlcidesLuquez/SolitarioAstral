/**
 * Solver genérico para cualquier variante: búsqueda best-first sobre `legalMoves`/`apply`, con
 * estados ya vistos descartados por una clave canónica y un límite de nodos.
 *
 * Es puro y no mide tiempo: se avanza de a pasos con `step(n)` y quien lo usa (un Web Worker)
 * decide cuándo cortar. Ve las cartas boca abajo, así que "resuelta" significa "ganable
 * conociendo todas las cartas" (el criterio habitual de las manos ganables).
 */
import type { BaseMove, GameState, Pile, PileKind, VariantRules } from '../core/types';
import type { SuccessorFn } from './successors';

export type SearchStatus =
  /** Encontró una solución: `moves` lleva del estado inicial a la victoria. */
  | { readonly kind: 'solved'; readonly moves: readonly BaseMove[] }
  /** Recorrió todos los estados alcanzables sin ganar: la mano no tiene solución. */
  | { readonly kind: 'unsolvable' }
  /** Llegó al límite de nodos sin decidir. */
  | { readonly kind: 'limit' }
  /** Todavía buscando (se puede seguir llamando a `step`). */
  | { readonly kind: 'searching'; readonly nodes: number };

export interface Search {
  step(budget: number): SearchStatus;
}

export interface SearchOptions<TOptions = unknown> {
  /** Nodos expandidos como máximo antes de rendirse. */
  readonly maxNodes: number;
  /** Sucesores de un estado; por defecto, todos los moves legales. */
  readonly successors?: SuccessorFn<TOptions>;
}

interface Node<TOptions> {
  readonly state: GameState<TOptions>;
  readonly parent: Node<TOptions> | null;
  /** Moves desde el padre: el elegido y las subidas automáticas que siguen. */
  readonly moves: readonly BaseMove[];
  readonly score: number;
  readonly depth: number;
  readonly order: number;
}

/** Montículo binario de máximo por puntaje (desempate: menos profundo, luego más viejo). */
class Heap<T extends { score: number; depth: number; order: number }> {
  private readonly items: T[] = [];

  get size(): number {
    return this.items.length;
  }

  private better(a: T, b: T): boolean {
    if (a.score !== b.score) return a.score > b.score;
    if (a.depth !== b.depth) return a.depth < b.depth;
    return a.order < b.order;
  }

  push(item: T): void {
    const items = this.items;
    items.push(item);
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const p = items[parent];
      if (!p || !this.better(item, p)) break;
      items[i] = p;
      i = parent;
    }
    items[i] = item;
  }

  pop(): T | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (top === undefined || last === undefined || items.length === 0) return top;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let best = last;
      let bestIndex = -1;
      const left = items[l];
      const right = items[r];
      if (left && this.better(left, best)) {
        best = left;
        bestIndex = l;
      }
      if (right && this.better(right, best)) {
        best = right;
        bestIndex = r;
      }
      if (bestIndex < 0) break;
      items[i] = best;
      i = bestIndex;
    }
    items[i] = last;
    return top;
  }
}

/** Cada carta (con su cara) se codifica en un solo carácter: claves cortas y rápidas. */
const cardCodes = new Map<string, string>();

function cardCode(id: string, faceUp: boolean): string {
  const key = faceUp ? id : `#${id}`;
  let code = cardCodes.get(key);
  if (code === undefined) {
    // Rango privado de Unicode: no choca con el separador '|' ni con letras de ids.
    code = String.fromCharCode(0xe000 + cardCodes.size);
    cardCodes.set(key, code);
  }
  return code;
}

function pileKey(pile: Pile): string {
  let key = '';
  for (const card of pile.cards) key += cardCode(card.id, card.faceUp);
  return key;
}

/** Pilas del mismo tipo son intercambiables (salvo mazo y descarte, que tienen orden propio). */
const INTERCHANGEABLE: Readonly<Record<PileKind, boolean>> = {
  tableau: true,
  foundation: true,
  freecell: true,
  stock: false,
  waste: false,
};

/** Clave canónica: dos estados que solo difieren en el orden de columnas o celdas coinciden. */
export function canonicalKey(state: GameState): string {
  const groups = new Map<string, string[]>();
  for (const pile of state.piles) {
    const group = INTERCHANGEABLE[pile.kind] ? pile.kind : pile.id;
    const list = groups.get(group) ?? [];
    list.push(pileKey(pile));
    groups.set(group, list);
  }
  const parts: string[] = [];
  for (const [group, keys] of [...groups.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    parts.push(`${group}:${keys.sort().join('|')}`);
  }
  // Los contadores (p. ej. vueltas al mazo usadas) cambian qué moves son legales.
  return `${parts.join('/')}/${JSON.stringify(state.counters)}`;
}

/**
 * Puntaje heurístico: cartas en la fundación, cartas descubiertas, lugares libres, cartas bien
 * apoyadas y qué tan tapada está la próxima carta que necesita cada fundación. Sirve para
 * todas las variantes; no necesita ser exacto, solo orientar la búsqueda.
 */
interface Weights {
  readonly foundationCard: number;
  readonly emptyColumn: number;
  readonly emptyCell: number;
  readonly faceDown: number;
  readonly sameSuitPair: number;
  readonly otherSuitPair: number;
  readonly badCover: number;
  readonly buriedNext: number;
}

/** Pesos de la heurística (ajustados midiendo FreeCell, Klondike y Spider de 1 palo). */
const WEIGHTS: Weights = {
  foundationCard: 12,
  emptyColumn: 6,
  emptyCell: 3,
  faceDown: 4,
  sameSuitPair: 2,
  otherSuitPair: 1,
  badCover: 1,
  buriedNext: 2,
};

export function heuristic(state: GameState): number {
  const w = WEIGHTS;
  let score = 0;
  // Próximo rango que necesita cada palo (fundaciones que se arman por palo, de As a Rey).
  const next: Record<string, number> = { hearts: 1, diamonds: 1, clubs: 1, spades: 1 };
  for (const pile of state.piles) {
    if (pile.kind !== 'foundation') continue;
    score += pile.cards.length * w.foundationCard;
    const top = pile.cards[pile.cards.length - 1];
    if (top && pile.cards.length < 13) next[top.suit] = Math.max(next[top.suit] ?? 1, top.rank + 1);
  }
  for (const pile of state.piles) {
    switch (pile.kind) {
      case 'foundation':
      case 'stock':
      case 'waste':
        break;
      case 'freecell':
        if (pile.cards.length === 0) score += w.emptyCell;
        break;
      case 'tableau': {
        const cards = pile.cards;
        if (cards.length === 0) {
          score += w.emptyColumn;
          break;
        }
        for (let i = 0; i < cards.length; i++) {
          const card = cards[i];
          if (!card) continue;
          if (card.rank === next[card.suit]) score -= w.buriedNext * (cards.length - 1 - i);
          if (!card.faceUp) {
            score -= w.faceDown;
            continue;
          }
          const below = cards[i - 1];
          if (below?.faceUp && below.rank === card.rank + 1) {
            score += below.suit === card.suit ? w.sameSuitPair : w.otherSuitPair;
          } else if (below) {
            // Carta que tapa a otra sin formar escalera: estorba.
            score -= w.badCover;
          }
        }
        break;
      }
    }
  }
  return score;
}

export function createSearch<TOptions, TMove extends BaseMove>(
  rules: VariantRules<TOptions, TMove>,
  initial: GameState<TOptions>,
  options: SearchOptions<TOptions>,
): Search {
  const successors: SuccessorFn<TOptions> =
    options.successors ??
    ((state) =>
      rules.legalMoves(state).map((move) => ({ moves: [move], state: rules.apply(state, move) })));
  const seen = new Set<string>();
  const open = new Heap<Node<TOptions>>();
  let order = 0;
  let nodes = 0;
  let done: SearchStatus | null = null;

  /** Aplica las subidas automáticas seguras: reduce mucho el espacio de búsqueda. */
  function settle(state: GameState<TOptions>, moves: BaseMove[]): GameState<TOptions> {
    let current = state;
    for (const auto of rules.autoMoves(current)) {
      current = rules.apply(current, auto);
      moves.push(auto);
    }
    return current;
  }

  function path(node: Node<TOptions>): BaseMove[] {
    const chunks: (readonly BaseMove[])[] = [];
    for (let n: Node<TOptions> | null = node; n; n = n.parent) chunks.push(n.moves);
    return chunks.reverse().flat();
  }

  function enqueue(
    state: GameState<TOptions>,
    parent: Node<TOptions> | null,
    moves: readonly BaseMove[],
  ): Node<TOptions> | null {
    const key = canonicalKey(state);
    if (seen.has(key)) return null;
    seen.add(key);
    const node: Node<TOptions> = {
      state,
      parent,
      moves,
      score: heuristic(state),
      depth: parent ? parent.depth + 1 : 0,
      order: order++,
    };
    open.push(node);
    return node;
  }

  const startMoves: BaseMove[] = [];
  const start = settle(initial, startMoves);
  const root = enqueue(start, null, startMoves);
  if (root && rules.isWon(start)) done = { kind: 'solved', moves: startMoves };

  return {
    step(budget) {
      if (done) return done;
      for (let i = 0; i < budget; i++) {
        const node = open.pop();
        if (!node) return (done = { kind: 'unsolvable' });
        if (++nodes > options.maxNodes) return (done = { kind: 'limit' });
        for (const successor of successors(node.state)) {
          const moves: BaseMove[] = [...successor.moves];
          const next = settle(successor.state, moves);
          const child = enqueue(next, node, moves);
          if (child && rules.isWon(next)) return (done = { kind: 'solved', moves: path(child) });
        }
      }
      return { kind: 'searching', nodes };
    },
  };
}

/** Atajo síncrono (tests y herramientas): busca hasta resolver o agotar el límite. */
export function solve<TOptions, TMove extends BaseMove>(
  rules: VariantRules<TOptions, TMove>,
  initial: GameState<TOptions>,
  options: SearchOptions<TOptions>,
): Exclude<SearchStatus, { kind: 'searching' }> {
  const search = createSearch(rules, initial, options);
  for (;;) {
    const status = search.step(1000);
    if (status.kind !== 'searching') return status;
  }
}
