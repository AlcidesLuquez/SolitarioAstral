import { describe, expect, it } from 'vitest';
import {
  createDecks,
  createRng,
  createSpiderCards,
  seedFromBytes,
  shuffle,
} from '../../../src/engine';
import { chiSquareCritical999, chiSquareUniform } from '../../helpers/stats';

/** Semillas reproducibles para los tests, derivadas de un contador. */
function testSeed(i: number): string {
  return seedFromBytes(new Uint8Array([i & 255, (i >>> 8) & 255, (i >>> 16) & 255, 7, 7, 7, 7]));
}

describe('shuffle', () => {
  it('la misma semilla da el mismo orden', () => {
    const deck = createDecks(1);
    const a = shuffle(deck, createRng('MAN0DEPRUE'));
    const b = shuffle(deck, createRng('MAN0DEPRUE'));
    expect(a.map((c) => c.id)).toEqual(b.map((c) => c.id));
  });

  it('semillas distintas dan órdenes distintos', () => {
    const deck = createDecks(1);
    const a = shuffle(deck, createRng(testSeed(1)));
    const b = shuffle(deck, createRng(testSeed(2)));
    expect(a.map((c) => c.id)).not.toEqual(b.map((c) => c.id));
  });

  it('no muta el arreglo original', () => {
    const deck = createDecks(1);
    const before = deck.map((c) => c.id);
    shuffle(deck, createRng(testSeed(3)));
    expect(deck.map((c) => c.id)).toEqual(before);
  });

  it.each([
    ['1 mazo', () => createDecks(1), 52],
    ['2 mazos', () => createDecks(2), 104],
    ['Spider 1 palo', () => createSpiderCards(1), 104],
    ['Spider 2 palos', () => createSpiderCards(2), 104],
  ])('es una permutación válida (%s)', (_name, make, size) => {
    const deck = make();
    for (let i = 0; i < 50; i++) {
      const shuffled = shuffle(deck, createRng(testSeed(i)));
      expect(shuffled).toHaveLength(size);
      expect(new Set(shuffled.map((c) => c.id)).size).toBe(size);
      expect([...shuffled.map((c) => c.id)].sort()).toEqual([...deck.map((c) => c.id)].sort());
    }
  });

  it('las 24 permutaciones de 4 elementos salen con frecuencia uniforme (p = 0.001)', () => {
    const counts = new Map<string, number>();
    const rng = createRng('PERMUTA000');
    const trials = 48_000;
    for (let i = 0; i < trials; i++) {
      const key = shuffle([0, 1, 2, 3], rng).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(24);
    expect(chiSquareUniform([...counts.values()])).toBeLessThan(chiSquareCritical999(23));
  });

  it('cada carta cae en cada posición con frecuencia uniforme (52 cartas, p = 0.001)', () => {
    const deck = createDecks(1);
    const rng = createRng('POS1C10NES');
    const trials = 20_000;
    // Posición final del As de corazones y del Rey de picas.
    const acePos = new Array<number>(52).fill(0);
    const kingPos = new Array<number>(52).fill(0);
    for (let i = 0; i < trials; i++) {
      const ids = shuffle(deck, rng).map((c) => c.id);
      const a = ids.indexOf('AH');
      const k = ids.indexOf('KS');
      acePos[a] = (acePos[a] ?? 0) + 1;
      kingPos[k] = (kingPos[k] ?? 0) + 1;
    }
    const critical = chiSquareCritical999(51);
    expect(chiSquareUniform(acePos)).toBeLessThan(critical);
    expect(chiSquareUniform(kingPos)).toBeLessThan(critical);
  });
});
