import { describe, expect, it } from 'vitest';
import {
  FOUNDATIONS,
  klondikeRules,
  STOCK,
  TABLEAUS,
  WASTE,
  type KlondikeState,
} from '../../src/engine';
import { createSession, type Session } from '../../src/ui/session';
import { freeCellRules, spiderRules, type FreeCellState, type SpiderState } from '../../src/engine';
import { spCards, spider } from '../helpers/spider';
import { fcCards, freecell } from '../helpers/freecell';
import { cardsOf, klondike, run } from '../helpers/klondike';

const T = (i: number): string => TABLEAUS[i] ?? '';
const F = (i: number): string => FOUNDATIONS[i] ?? '';

/** Sesión de Klondike que arranca desde un estado armado a mano (en vez de un reparto). */
function sessionFrom(state: KlondikeState, autoFoundation = true): Session {
  const rules = { ...klondikeRules, deal: () => state };
  return createSession(rules, { seed: state.seed, options: state.options, autoFoundation });
}

function pile(session: Session, id: string): string {
  return cardsOf(session.state as KlondikeState, id);
}

describe('sesión: toque', () => {
  it('manda la carta a la fundación antes que al tableau', () => {
    const s = sessionFrom(klondike({ tableau: ['AH', '2S'] }), false);
    expect(s.tap(T(0), 0)).not.toBeNull();
    expect(pile(s, F(0))).toBe('AH');
  });

  it('si no puede ir a la fundación, va a una columna', () => {
    const s = sessionFrom(klondike({ tableau: ['', 'KS', '#3C QH', 'JC'] }), false);
    expect(s.tap(T(3), 0)).not.toBeNull();
    expect(pile(s, T(2))).toBe('#3C QH JC');
  });

  it('un Rey va a la fundación antes que a una columna vacía', () => {
    const s = sessionFrom(klondike({ foundations: [run('S', 12)], tableau: ['', 'KS'] }), false);
    expect(s.tap(T(1), 0)).not.toBeNull();
    expect(pile(s, F(0))).toBe(run('S', 13));
  });

  it('una escalera tocada desde su primera carta se mueve entera', () => {
    const s = sessionFrom(klondike({ tableau: ['#2C 9S 8D', '10H'] }), false);
    expect(s.tap(T(0), 1)).not.toBeNull();
    expect(pile(s, T(1))).toBe('10H 9S 8D');
    expect(pile(s, T(0))).toBe('2C');
  });

  it('tocar el mazo roba; con el mazo vacío, recicla', () => {
    const s = sessionFrom(klondike({ stock: '2C 3D' }), false);
    s.tap(STOCK, 1);
    s.tap(STOCK, 0);
    expect(pile(s, WASTE)).toBe('3D 2C');
    s.tap(STOCK, -1);
    expect(pile(s, STOCK)).toBe('#2C #3D');
  });

  it('una carta sin destino no hace nada y devuelve null', () => {
    const s = sessionFrom(klondike({ tableau: ['5S', '9H'] }), false);
    expect(s.tap(T(0), 0)).toBeNull();
    expect(s.state.moveCount).toBe(0);
    expect(s.canUndo()).toBe(false);
  });

  it('no permite tocar cartas boca abajo', () => {
    const s = sessionFrom(klondike({ tableau: ['#AH 5S'] }), false);
    expect(s.tap(T(0), 0)).toBeNull();
  });
});

describe('sesión: arrastre', () => {
  const state = klondike({ waste: '5C', tableau: ['6H', '6D', 'KS', ''] });

  it('informa destinos legales sin duplicados', () => {
    const s = sessionFrom(state, false);
    expect(s.canDrag(WASTE, 0)).toBe(true);
    expect([...s.dropTargets(WASTE, 0)].sort()).toEqual([T(0), T(1)].sort());
  });

  it('soltar en un destino legal aplica el move', () => {
    const s = sessionFrom(state, false);
    expect(s.drop(WASTE, 0, T(1))).not.toBeNull();
    expect(pile(s, T(1))).toBe('6D 5C');
  });

  it('soltar en un destino ilegal no cambia nada', () => {
    const s = sessionFrom(state, false);
    expect(s.drop(WASTE, 0, T(2))).toBeNull();
    expect(s.drop(WASTE, 0, T(3))).toBeNull();
    expect(pile(s, WASTE)).toBe('5C');
  });

  it('el mazo y las cartas boca abajo no se arrastran', () => {
    const s = sessionFrom(klondike({ stock: '2C', tableau: ['#9C KD'] }), false);
    expect(s.canDrag(STOCK, 0)).toBe(false);
    expect(s.canDrag(T(0), 0)).toBe(false);
    expect(s.canDrag(T(0), 1)).toBe(true);
  });
});

describe('sesión: subidas automáticas y deshacer/rehacer', () => {
  it('después de un move, sube solas las cartas seguras (un estado por subida)', () => {
    const s = sessionFrom(klondike({ tableau: ['#9C AH 2C', '3D'] }));
    const step = s.drop(T(0), 2, T(1));
    expect(step?.states).toHaveLength(2);
    expect(pile(s, F(0))).toBe('AH');
  });

  it('deshacer revierte el move del usuario junto con sus subidas automáticas', () => {
    const start = klondike({ tableau: ['#9C AH 2C', '3D'] });
    const s = sessionFrom(start);
    s.drop(T(0), 2, T(1));
    expect(s.undo()?.states).toEqual([start]);
    expect(s.state).toBe(start);
    expect(s.canUndo()).toBe(false);
  });

  it('rehacer vuelve a aplicar el move y sus subidas', () => {
    const s = sessionFrom(klondike({ tableau: ['#9C AH 2C', '3D'] }));
    s.drop(T(0), 2, T(1));
    const after = s.state;
    s.undo();
    s.redo();
    expect(s.state).toBe(after);
    expect(s.canRedo()).toBe(false);
  });

  it('con las subidas automáticas apagadas, solo se aplica el move', () => {
    const s = sessionFrom(klondike({ tableau: ['#9C AH 2C', '3D'] }), false);
    expect(s.drop(T(0), 2, T(1))?.states).toHaveLength(1);
    expect(pile(s, F(0))).toBe('');
  });

  it('deshacer sin historial devuelve null', () => {
    const s = sessionFrom(klondike({}));
    expect(s.undo()).toBeNull();
    expect(s.redo()).toBeNull();
  });

  it('al ganar no se aceptan más moves', () => {
    const s = sessionFrom(
      klondike({
        foundations: [run('H', 13), run('D', 13), run('C', 13), run('S', 12)],
        tableau: ['KS'],
      }),
    );
    s.tap(T(0), 0);
    expect(s.state.status).toBe('won');
    expect(s.tap(F(3), 12)).toBeNull();
    expect(s.canDrag(F(3), 12)).toBe(false);
  });
});

describe('sesión: opciones y semilla', () => {
  it('misma semilla y opciones = mismo reparto', () => {
    const a = createSession(klondikeRules, { seed: 'ABCDEFGHJK', options: { draw: 3 } });
    const b = createSession(klondikeRules, { seed: 'ABCDEFGHJK', options: { draw: 3 } });
    expect(a.state).toEqual(b.state);
    expect(a.options).toEqual({ draw: 3, redeals: 'unlimited' });
  });

  it('opciones inválidas caen en las de la variante', () => {
    const s = createSession(klondikeRules, { seed: 'ABCDEFGHJK', options: { draw: 7 } });
    expect(s.options).toEqual(klondikeRules.defaultOptions);
  });
});

describe('sesión: prioridad de destinos en FreeCell', () => {
  function fcSession(state: FreeCellState): Session {
    return createSession(
      { ...freeCellRules, deal: () => state },
      {
        seed: state.seed,
        options: state.options,
        autoFoundation: false,
      },
    );
  }

  it('sin columna con cartas que la acepte, una carta va a una celda antes que a una columna vacía', () => {
    // Columna vacía primero: si la prioridad fallara, ganaría por orden.
    const s = fcSession(freecell({ tableau: ['', '5S 9D', '2C'] }));
    expect(s.tap(T(1), 1)).not.toBeNull();
    expect(fcCards(s.state as FreeCellState, 'freecell-0')).toBe('9D');
    expect(fcCards(s.state as FreeCellState, T(0))).toBe('');
  });

  it('una columna con cartas gana a la celda', () => {
    const s = fcSession(freecell({ tableau: ['10C', '5S 9D'] }));
    s.tap(T(1), 1);
    expect(fcCards(s.state as FreeCellState, T(0))).toBe('10C 9D');
  });

  it('se puede soltar en cualquier celda vacía', () => {
    const s = fcSession(freecell({ tableau: ['5S 9D'] }));
    expect(s.dropTargets(T(0), 1)).toEqual(
      expect.arrayContaining(['freecell-0', 'freecell-1', 'freecell-2', 'freecell-3']),
    );
    expect(s.drop(T(0), 1, 'freecell-3')).not.toBeNull();
  });
});

describe('sesión: desempate por palo (Spider)', () => {
  it('al tocar, prefiere la columna del mismo palo', () => {
    // Columna de otro palo primero: si el desempate fallara, ganaría por orden.
    const state = spider({ tableau: ['8H', '8S', '7S'] });
    const s = createSession(
      { ...spiderRules, deal: () => state },
      { seed: state.seed, options: state.options },
    );
    s.tap(T(2), 0);
    expect(spCards(s.state as SpiderState, T(1))).toBe('8S 7S');
  });
});

describe('sesión: guardar y retomar', () => {
  it('snapshot + replay reconstruye la partida, con deshacer y rehacer', () => {
    const a = createSession(klondikeRules, { seed: 'REPLAY0000' });
    for (let i = 0; i < 6; i++) a.tap('stock', -1);
    a.undo();
    a.undo();
    const log = a.snapshot();
    expect(log.cursor).toBe(4);
    expect(log.moves).toHaveLength(6);
    const b = createSession(klondikeRules, { seed: 'REPLAY0000', replay: log });
    expect(b.restored).toBe(true);
    expect(b.state).toEqual(a.state);
    expect(b.canRedo()).toBe(true);
    b.redo();
    a.redo();
    expect(b.state).toEqual(a.state);
  });

  it('un registro con un move ilegal o mal formado se descarta', () => {
    const fresh = createSession(klondikeRules, { seed: 'REPLAY0000' }).state;
    for (const moves of [
      [{ move: { type: 'recycle' }, auto: false }],
      [{ move: { type: 'nada' }, auto: false }],
      [{ move: 'draw', auto: false }],
    ]) {
      const s = createSession(klondikeRules, { seed: 'REPLAY0000', replay: { moves, cursor: 1 } });
      expect(s.restored).toBe(false);
      expect(s.state).toEqual(fresh);
    }
    const badCursor = createSession(klondikeRules, {
      seed: 'REPLAY0000',
      replay: { moves: [], cursor: 3 },
    });
    expect(badCursor.restored).toBe(false);
  });
});

describe('sesión: autocompletar y pistas', () => {
  function fc(state: FreeCellState): Session {
    return createSession(
      { ...freeCellRules, deal: () => state },
      { seed: state.seed, options: state.options, autoFoundation: false },
    );
  }

  it('con todo en orden descendente, sube todo de una vez y se deshace junto', () => {
    const s = fc(
      freecell({
        foundations: [run('H', 10), run('D', 11), run('C', 12), run('S', 11)],
        cells: ['QD', 'QH'],
        tableau: ['KH QS JH', 'KD', 'KC', 'KS'],
      }),
    );
    expect(s.canAutoComplete()).toBe(true);
    const step = s.autoComplete();
    expect(step?.states.at(-1)?.status).toBe('won');
    expect(s.state.status).toBe('won');
    s.undo();
    expect(s.state.moveCount).toBe(0);
  });

  it('no se ofrece si alguna columna está desordenada', () => {
    const s = fc(freecell({ tableau: ['2H 5S'] }));
    expect(s.canAutoComplete()).toBe(false);
    expect(s.autoComplete()).toBeNull();
  });

  it('no se ofrece con cartas boca abajo o en el mazo (Klondike)', () => {
    const down = createSession(
      { ...klondikeRules, deal: () => klondike({ tableau: ['#2H AS'] }) },
      { seed: 'x', autoFoundation: false },
    );
    expect(down.canAutoComplete()).toBe(false);
    const stock = createSession(
      { ...klondikeRules, deal: () => klondike({ stock: 'KH', tableau: ['AS'] }) },
      { seed: 'x', autoFoundation: false },
    );
    expect(stock.canAutoComplete()).toBe(false);
  });

  it('describe valida moves que vienen de afuera', () => {
    const s = fc(freecell({ tableau: ['10C', '5S 9D'] }));
    expect(s.describe({ type: 'move', from: T(1), to: T(0), count: 1 })).toEqual({
      from: T(1),
      to: T(0),
      count: 1,
    });
    expect(s.describe({ type: 'move', from: T(0), to: T(1), count: 1 })).toBeNull();
    expect(s.describe('basura')).toBeNull();
    expect(s.describe({ type: 'inventado' })).toBeNull();
  });
});
