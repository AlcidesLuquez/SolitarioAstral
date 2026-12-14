import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, CONSTELLATIONS } from '../../src/pwa/achievements';
import { SHAPES, SKY_HEIGHT, SKY_WIDTH } from '../../src/ui/sky';

describe('cielo de logros', () => {
  it('cada constelación tiene una estrella por logro, dentro del lienzo y bien unidas', () => {
    for (const id of CONSTELLATIONS) {
      const shape = SHAPES[id];
      const count = ACHIEVEMENTS.filter((a) => a.constellation === id).length;
      expect(shape.stars, id).toHaveLength(count);
      for (const [x, y] of shape.stars) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(SKY_WIDTH);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(SKY_HEIGHT);
      }
      // Todas las estrellas están conectadas (la figura se lee como una sola constelación).
      const linked = new Set<number>([0]);
      for (let pass = 0; pass < count; pass++) {
        for (const [a, b] of shape.edges) {
          if (linked.has(a) || linked.has(b)) {
            linked.add(a);
            linked.add(b);
          }
        }
      }
      expect(linked.size, id).toBe(count);
    }
  });

  it('las estrellas no se pisan (área táctil de radio 7)', () => {
    for (const id of CONSTELLATIONS) {
      const stars = SHAPES[id].stars;
      stars.forEach(([x1, y1], i) => {
        stars.slice(i + 1).forEach(([x2, y2]) => {
          expect(Math.hypot(x1 - x2, y1 - y2), id).toBeGreaterThanOrEqual(14);
        });
      });
    }
  });
});
