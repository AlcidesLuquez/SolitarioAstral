import { describe, expect, it } from 'vitest';
import { parseSeed, variantRegistry } from '../../src/engine';
import {
  completePathLevel,
  FOREST_PATH,
  isLevelOpen,
  parsePathProgress,
  PATH_SEEDS,
  PATH_SPECS,
} from '../../src/pwa/forest-path';

describe('camino del bosque', () => {
  it('cada tramo tiene opciones válidas y una semilla curada', () => {
    expect(PATH_SEEDS).toHaveLength(PATH_SPECS.length);
    for (const level of FOREST_PATH) {
      expect(variantRegistry.get(level.variant)?.validateOptions(level.options).ok).toBe(true);
      expect(parseSeed(level.seed)).toBe(level.seed);
    }
  });

  it('va del bosque a la montaña y al cielo', () => {
    const zones = FOREST_PATH.map((l) => l.zone);
    expect(zones.indexOf('mountain')).toBeGreaterThan(zones.lastIndexOf('forest'));
    expect(zones.indexOf('sky')).toBeGreaterThan(zones.lastIndexOf('mountain'));
  });

  it('cada tramo abre el siguiente', () => {
    expect(isLevelOpen({}, 0)).toBe(true);
    expect(isLevelOpen({}, 1)).toBe(false);
    const p = completePathLevel({}, 0, { moves: 120, timeMs: 1000 });
    expect(isLevelOpen(p, 1)).toBe(true);
    expect(completePathLevel(p, 0, { moves: 150, timeMs: 1 })[0]?.moves).toBe(120);
    expect(completePathLevel(p, 0, { moves: 100, timeMs: 1 })[0]?.moves).toBe(100);
  });

  it('parsea descartando basura', () => {
    expect(
      parsePathProgress({ 0: { moves: 3, timeMs: 4 }, 99: { moves: 1, timeMs: 1 }, x: {}, 2: 'a' }),
    ).toEqual({ 0: { moves: 3, timeMs: 4 } });
  });
});
