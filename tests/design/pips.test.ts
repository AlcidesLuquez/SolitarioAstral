import { describe, expect, it } from 'vitest';
import { RANKS } from '../../src/engine';
import { PIP_SIZE, pipLayout } from '../../src/design/pips';

describe('distribución de pips', () => {
  it('cada carta numérica tiene tantos pips como su valor; As y figuras, ninguno', () => {
    for (const rank of RANKS) {
      const expected = rank >= 2 && rank <= 10 ? rank : 0;
      expect(pipLayout(rank)).toHaveLength(expected);
    }
  });

  it('los pips quedan dentro de la orla (x 22..78, y 8..132)', () => {
    const half = PIP_SIZE / 2;
    for (const rank of RANKS) {
      for (const { x, y } of pipLayout(rank)) {
        expect(x - half).toBeGreaterThanOrEqual(22);
        expect(x + half).toBeLessThanOrEqual(78);
        expect(y - half).toBeGreaterThanOrEqual(8);
        expect(y + half).toBeLessThanOrEqual(132);
      }
    }
  });

  it('no hay dos pips en la misma posición', () => {
    for (const rank of RANKS) {
      const keys = pipLayout(rank).map(({ x, y }) => `${String(x)},${String(y)}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('la distribución es simétrica (salvo el 7 clásico) y la mitad inferior va invertida', () => {
    for (const rank of RANKS) {
      if (rank === 7) continue; // el 7 tiene un solo pip central, arriba, como en un mazo clásico
      const pips = pipLayout(rank);
      for (const { x, y, flip } of pips) {
        expect(flip).toBe(y > 70);
        expect(pips.some((p) => p.x === 100 - x && Math.abs(p.y - (140 - y)) < 1e-9)).toBe(true);
      }
    }
  });
});
