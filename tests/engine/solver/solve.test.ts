import { describe, expect, it } from 'vitest';
import {
  canonicalKey,
  createSearch,
  freeCellRules,
  freeCellSuccessors,
  klondikeRules,
  klondikeSuccessors,
  seedFromBytes,
  solve,
  spiderRules,
  spiderSuccessors,
  type BaseMove,
  type GameState,
  type VariantRules,
  parseSeed,
  verificationPlan,
  VERIFIED_SPIDER_2_SUITS,
  SPIDER_DEFAULTS,
} from '../../../src/engine';
import { freecell } from '../../helpers/freecell';
import { klondike, run } from '../../helpers/klondike';

/** Reaplica una solución move por move: cada uno tiene que ser legal y el final, ganado. */
function replays<O, M extends BaseMove>(
  rules: VariantRules<O, M>,
  start: GameState<O>,
  moves: readonly BaseMove[],
): boolean {
  let state = start;
  for (const move of moves as readonly M[]) {
    if (!rules.isLegal(state, move)) return false;
    state = rules.apply(state, move);
  }
  return rules.isWon(state);
}

const SEED = seedFromBytes(new Uint8Array([0, 7, 3, 1, 9, 2, 5, 8]));

describe('solver', () => {
  it('FreeCell: encuentra una solución que se puede reproducir', () => {
    const start = freeCellRules.deal(SEED, { freeCells: 4 });
    const result = solve(freeCellRules, start, {
      maxNodes: 20_000,
      successors: freeCellSuccessors,
    });
    expect(result.kind).toBe('solved');
    if (result.kind === 'solved') expect(replays(freeCellRules, start, result.moves)).toBe(true);
  });

  it('Klondike: los macro-moves del mazo son moves legales reales', () => {
    // Con poco presupuesto no todas las manos se resuelven: alcanza con varias de 12.
    let solved = 0;
    for (let i = 0; i < 12 && solved < 2; i++) {
      const seed = seedFromBytes(new Uint8Array([i, 7, 3, 1, 9, 2, 5, 8]));
      const start = klondikeRules.deal(seed, { draw: 1, redeals: 'unlimited' });
      const result = solve(klondikeRules, start, {
        maxNodes: 4_000,
        successors: klondikeSuccessors,
      });
      if (result.kind !== 'solved') continue;
      solved++;
      expect(replays(klondikeRules, start, result.moves)).toBe(true);
    }
    expect(solved).toBe(2);
  }, 30_000);

  it('Spider de 1 palo: solución reproducible', () => {
    const start = spiderRules.deal(SEED, { ...SPIDER_DEFAULTS, suits: 1 });
    const result = solve(spiderRules, start, { maxNodes: 20_000, successors: spiderSuccessors });
    expect(result.kind).toBe('solved');
    if (result.kind === 'solved') expect(replays(spiderRules, start, result.moves)).toBe(true);
  });

  it('sin sucesores específicos también funciona (moves legales)', () => {
    const start = freecell({
      foundations: [run('H', 12), run('D', 13), run('C', 13), run('S', 13)],
      tableau: ['KH'],
    });
    const result = solve(freeCellRules, start, { maxNodes: 10 });
    // La subida automática del Rey ya gana: la solución es ese move.
    expect(result).toEqual({
      kind: 'solved',
      moves: [{ type: 'move', from: 'tableau-0', to: 'foundation-0', count: 1 }],
    });
  });

  it('detecta manos sin solución', () => {
    // Klondike trabado: sin mazo, sin redeals, y nada se puede mover.
    const stuck = klondike({
      tableau: ['#AS KH', '#2S KD', '#3S QH', '#4S QD', '#5S JH', '#6S JD', '#7S 10H'],
      options: { draw: 1, redeals: 0 },
    });
    expect(solve(klondikeRules, stuck, { maxNodes: 1000 }).kind).toBe('unsolvable');
  });

  it('respeta el límite de nodos y avanza de a pasos', () => {
    const start = klondikeRules.deal(SEED, { draw: 3, redeals: 'unlimited' });
    const search = createSearch(klondikeRules, start, { maxNodes: 5 });
    expect(search.step(2)).toMatchObject({ kind: 'searching', nodes: 2 });
    expect(search.step(100).kind).toBe('limit');
    expect(search.step(100).kind).toBe('limit');
  });

  it('la clave canónica ignora el orden de columnas y celdas', () => {
    const a = freecell({ cells: ['5S'], tableau: ['KH QS', '9D'] });
    const b = freecell({ cells: ['', '', '5S'], tableau: ['9D', '', 'KH QS'] });
    const c = freecell({ cells: ['5S'], tableau: ['KH QS 9D'] });
    expect(canonicalKey(a)).toBe(canonicalKey(b));
    expect(canonicalKey(a)).not.toBe(canonicalKey(c));
  });
});

describe('podas', () => {
  it('no mueve una escalera que ya está bien apoyada', () => {
    const state = freecell({ tableau: ['KH QS JD', 'QC'] });
    const moves = freeCellSuccessors(state).map((s) => s.moves[0]);
    expect(moves).not.toContainEqual({
      type: 'move',
      from: 'tableau-0',
      to: 'tableau-1',
      count: 1,
    });
  });

  it('no pasa una columna entera a una columna vacía', () => {
    const state = freecell({ tableau: ['5D QS JH', ''] });
    const moves = freeCellSuccessors(state).map((s) => s.moves[0]);
    expect(moves).not.toContainEqual({
      type: 'move',
      from: 'tableau-0',
      to: 'tableau-1',
      count: 3,
    });
    // La J sola ya está bien apoyada; mover Q y J sí descubre el 5.
    expect(moves).not.toContainEqual({
      type: 'move',
      from: 'tableau-0',
      to: 'tableau-1',
      count: 1,
    });
    expect(moves).toContainEqual({ type: 'move', from: 'tableau-0', to: 'tableau-1', count: 2 });
  });
});

describe('semillas pre-verificadas', () => {
  it('Spider 2 palos: semillas válidas y sin repetir', () => {
    expect(VERIFIED_SPIDER_2_SUITS.length).toBeGreaterThan(0);
    for (const seed of VERIFIED_SPIDER_2_SUITS) expect(parseSeed(seed)).toBe(seed);
    expect(new Set(VERIFIED_SPIDER_2_SUITS).size).toBe(VERIFIED_SPIDER_2_SUITS.length);
  });

  it('el plan de Spider 2 palos usa la lista', () => {
    const state = spiderRules.deal(SEED, { ...SPIDER_DEFAULTS, suits: 2 });
    expect(verificationPlan(state)).toEqual({ kind: 'list', seeds: VERIFIED_SPIDER_2_SUITS });
  });
});
