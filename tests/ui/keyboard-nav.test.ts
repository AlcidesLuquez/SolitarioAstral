import { describe, expect, it } from 'vitest';
import { KLONDIKE_DEFAULTS, klondikeRules } from '../../src/engine';
import { moveCursor, normalizeCursor, type Cursor } from '../../src/ui/keyboard-nav';

const layout = klondikeRules.layout(KLONDIKE_DEFAULTS);
const state = klondikeRules.deal('KEYB0ARD00', KLONDIKE_DEFAULTS);

function go(cursor: Cursor | null, ...dirs: ('left' | 'right' | 'up' | 'down')[]): Cursor | null {
  return dirs.reduce((c, d) => moveCursor(layout, state, c, d), cursor);
}

describe('navegación con teclado', () => {
  it('la primera tecla pone el cursor en la primera columna del tablero', () => {
    expect(go(null, 'right')).toEqual({ pileId: 'tableau-0', index: 0 });
  });

  it('izquierda y derecha recorren la fila sin salirse', () => {
    const start = { pileId: 'tableau-0', index: 0 };
    expect(go(start, 'left')).toEqual(start);
    // La columna 3 tiene 3 cartas boca abajo y una boca arriba: el cursor va a la de arriba.
    expect(go(start, 'right', 'right', 'right')).toEqual({ pileId: 'tableau-3', index: 3 });
    expect(go({ pileId: 'tableau-6', index: 6 }, 'right')).toEqual({
      pileId: 'tableau-6',
      index: 6,
    });
  });

  it('en la fila de arriba salta los huecos del layout', () => {
    // Descarte (columna 1) → primera fundación (columna 3).
    expect(go({ pileId: 'waste', index: -1 }, 'right')).toEqual({
      pileId: 'foundation-0',
      index: -1,
    });
  });

  it('arriba y abajo cambian de fila buscando la columna más cercana', () => {
    expect(go({ pileId: 'tableau-4', index: 4 }, 'up')).toEqual({
      pileId: 'foundation-1',
      index: -1,
    });
    expect(go({ pileId: 'foundation-1', index: -1 }, 'down')).toEqual({
      pileId: 'tableau-4',
      index: 4,
    });
    // Del mazo (columna 0) a la columna 0; desde la fila de arriba no se sube más.
    expect(go({ pileId: 'stock', index: 23 }, 'down')).toEqual({ pileId: 'tableau-0', index: 0 });
    expect(go({ pileId: 'stock', index: 23 }, 'up')).toEqual({ pileId: 'stock', index: 23 });
  });

  it('no señala cartas boca abajo y se ajusta a pilas que cambiaron', () => {
    expect(normalizeCursor(layout, state, { pileId: 'tableau-5', index: 0 })).toEqual({
      pileId: 'tableau-5',
      index: 5,
    });
    expect(normalizeCursor(layout, state, { pileId: 'tableau-2', index: 9 })).toEqual({
      pileId: 'tableau-2',
      index: 2,
    });
    expect(normalizeCursor(layout, state, { pileId: 'no-existe', index: 0 })).toEqual({
      pileId: 'stock',
      index: 23,
    });
  });
});
