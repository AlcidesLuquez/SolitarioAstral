import { describe, expect, it } from 'vitest';
import { klondikeRules, TABLEAUS } from '../../src/engine';
import {
  bestDropTarget,
  computeGeometry,
  fitCardWidth,
  type GeometryParams,
} from '../../src/ui/geometry';
import { klondike } from '../helpers/klondike';

const layout = klondikeRules.layout(klondikeRules.defaultOptions);
const params = (width: number, height: number): GeometryParams => ({
  width,
  height,
  compactBelow: 64,
  stripFull: 0.34,
  stripCompact: 0.31,
  stripFaceDown: 0.1,
});

describe('geometría', () => {
  it('iPhone vertical: Klondike entra a lo ancho y usa el nivel compacto', () => {
    const g = computeGeometry(layout, klondike({}).piles, params(390, 700));
    expect(g.cardW * 7).toBeLessThanOrEqual(390);
    expect(g.cardW).toBeGreaterThanOrEqual(44);
    expect(g.detail).toBe('compact');
  });

  it('iPhone horizontal: la altura limita y se usa el nivel completo', () => {
    const g = computeGeometry(layout, klondike({}).piles, params(760, 370));
    expect(g.detail).toBe('full');
    expect(g.cardH * 2).toBeLessThan(370);
  });

  it('el tamaño de carta tiene tope en pantallas grandes', () => {
    expect(fitCardWidth(layout, params(3000, 3000))).toBeLessThanOrEqual(130);
  });

  it('solapado: boca arriba deja ver la franja de índice; boca abajo, menos', () => {
    const state = klondike({ tableau: ['#2C #3D 9S 8D 7C'] });
    const g = computeGeometry(layout, state.piles, params(390, 700));
    const ys = ['2C', '3D', '9S', '8D', '7C'].map((id) => g.cards.get(id)?.y ?? NaN);
    const down = (ys[1] ?? 0) - (ys[0] ?? 0);
    const up = (ys[3] ?? 0) - (ys[2] ?? 0);
    expect(up).toBeCloseTo(g.cardH * 0.31, 5);
    expect(down).toBeLessThan(up);
  });

  it('una columna larga se comprime para entrar en la mesa', () => {
    const tall = 'KS QH JC 10D 9S 8H 7C 6D 5S 4H 3C 2D AS';
    const state = klondike({ tableau: [`#2C #3D #4H #5S #6C #7D ${tall}`] });
    const g = computeGeometry(layout, state.piles, params(390, 500));
    const last = g.cards.get('AS');
    expect(last).toBeDefined();
    expect((last?.y ?? 0) + g.cardH).toBeLessThanOrEqual(500 + 1e-6);
  });

  it('cada carta queda en su pila con su índice; las tapadas se marcan', () => {
    const state = klondike({ stock: '2C 3D 4H', tableau: ['KS QH'] });
    const g = computeGeometry(layout, state.piles, params(390, 700));
    expect(g.cards.get('QH')).toMatchObject({ pileId: TABLEAUS[0], index: 1, buried: false });
    expect(g.cards.get('2C')?.buried).toBe(true);
    expect(g.cards.get('4H')?.buried).toBe(false);
  });
});

describe('soltar', () => {
  const zones = new Map([
    ['a', { x: 0, y: 0, w: 50, h: 100 }],
    ['b', { x: 55, y: 0, w: 50, h: 100 }],
  ]);

  it('elige el destino legal con más superposición', () => {
    expect(bestDropTarget({ x: 40, y: 10, w: 50, h: 70 }, ['a', 'b'], zones)).toBe('b');
    expect(bestDropTarget({ x: 10, y: 10, w: 50, h: 70 }, ['a', 'b'], zones)).toBe('a');
  });

  it('ignora destinos ilegales y devuelve null si no toca ninguno', () => {
    expect(bestDropTarget({ x: 10, y: 10, w: 50, h: 70 }, ['b'], zones)).toBe('b');
    expect(bestDropTarget({ x: 300, y: 300, w: 50, h: 70 }, ['a', 'b'], zones)).toBeNull();
  });
});
