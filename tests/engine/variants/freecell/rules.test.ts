import { describe, expect, it } from 'vitest';
import {
  createRng,
  FC_FOUNDATIONS,
  FC_TABLEAUS,
  freeCellRules as rules,
  maxMovable,
  seedFromBytes,
  type FreeCellMove,
  type FreeCellState,
} from '../../../../src/engine';
import { fcCards, FILLER, freecell } from '../../../helpers/freecell';
import { run } from '../../../helpers/klondike';

const T = (i: number): string => FC_TABLEAUS[i] ?? '';
const F = (i: number): string => FC_FOUNDATIONS[i] ?? '';
const C = (i: number): string => `freecell-${String(i)}`;
const move = (from: string, to: string, count = 1): FreeCellMove => ({
  type: 'move',
  from,
  to,
  count,
});

/** Tablero con todas las columnas ocupadas salvo las indicadas; la 0 tiene la escalera. */
function board(runCards: string, emptyColumns: number[], cells: string[] = []): FreeCellState {
  const tableau = FILLER.map((c, i) => (emptyColumns.includes(i) ? '' : c));
  tableau[0] = runCards;
  tableau[1] = 'KD'; // destino no vacío para la escalera (Q negra encima)
  return freecell({ tableau, cells });
}

describe('reparto de FreeCell', () => {
  const state = rules.deal('FREEC311AA', { freeCells: 4 });

  it('8 columnas: las 4 primeras con 7 cartas y las 4 últimas con 6, todas boca arriba', () => {
    FC_TABLEAUS.forEach((id, i) => {
      const cards = state.piles.find((p) => p.id === id)?.cards ?? [];
      expect(cards).toHaveLength(i < 4 ? 7 : 6);
      expect(cards.every((c) => c.faceUp)).toBe(true);
    });
  });

  it('celdas y fundaciones vacías; 52 cartas sin repetir', () => {
    const ids = state.piles.flatMap((p) => p.cards.map((c) => c.id));
    expect(new Set(ids).size).toBe(52);
    for (const id of [...FC_FOUNDATIONS, C(0), C(3)]) expect(fcCards(state, id)).toBe('');
  });

  it('la cantidad de celdas sale de las opciones; el reparto no cambia', () => {
    const two = rules.deal('FREEC311AA', { freeCells: 2 });
    expect(two.piles.filter((p) => p.kind === 'freecell')).toHaveLength(2);
    expect(two.piles.filter((p) => p.kind === 'tableau')).toEqual(
      state.piles.filter((p) => p.kind === 'tableau'),
    );
  });

  it('misma semilla, mismo reparto', () => {
    expect(rules.deal('FREEC311AA', { freeCells: 4 })).toEqual(state);
  });
});

describe('opciones', () => {
  it('por defecto 4 celdas; acepta 0 a 4', () => {
    expect(rules.validateOptions({})).toEqual({ ok: true, options: { freeCells: 4 } });
    expect(rules.validateOptions({ freeCells: 0 })).toEqual({
      ok: true,
      options: { freeCells: 0 },
    });
  });

  it('rechaza valores fuera de rango o no enteros', () => {
    for (const freeCells of [-1, 5, 2.5, '4']) {
      expect(rules.validateOptions({ freeCells })).toMatchObject({ ok: false });
    }
    expect(rules.validateOptions(null)).toMatchObject({ ok: false });
  });
});

describe('supermove: (celdas libres + 1) × 2^(columnas vacías)', () => {
  // Escalera de 12 cartas para poder pedir cualquier cantidad.
  const long = 'QS JH 10S 9H 8S 7H 6S 5H 4S 3H 2S AH';

  it.each([
    // [celdas ocupadas, columnas vacías, límite a columna con cartas]
    [0, [], 5],
    [2, [], 3],
    [4, [], 1],
    [0, [7], 10],
    [0, [6, 7], 20],
    [3, [7], 4],
    [4, [6, 7], 4],
  ] as const)('%i celdas ocupadas y columnas vacías %j → %i', (occupied, empties, limit) => {
    const cells = ['5C', '6C', '7C', '8C'].slice(0, occupied);
    const state = board(long, [...empties], cells);
    expect(maxMovable(state, T(1))).toBe(limit);
    // Mover a la KD de la columna 1: solo la Q♠ apoya, así que se prueba con escaleras que
    // empiezan en Q (la escalera entera), y el límite por la regla general.
    expect(rules.isLegal(state, move(T(0), T(1), 12))).toBe(12 <= limit);
  });

  it('si el destino es una columna vacía, esa no cuenta', () => {
    const state = board('9S 8H 7S 6H 5S 4H', [6, 7]);
    // 4 celdas libres, 2 columnas vacías; al ir a la 7 cuenta solo la 6: (4+1)×2 = 10.
    expect(maxMovable(state, T(7))).toBe(10);
    expect(maxMovable(state, T(1))).toBe(20);
  });

  it('límites exactos al ir a una columna vacía', () => {
    const cells = ['5C', '6C', '7C'];
    const state = board('9S 8H 7S 6H 5S 4H', [7], cells);
    // 1 celda libre, la única columna vacía es el destino: (1+1)×1 = 2.
    expect(rules.isLegal(state, move(T(0), T(7), 2))).toBe(true);
    expect(rules.isLegal(state, move(T(0), T(7), 3))).toBe(false);
  });

  it('sin celdas ni columnas vacías se mueve de a una', () => {
    const state = freecell({
      freeCells: 0,
      tableau: ['10C', 'JD', ...FILLER.slice(2)].map((c, i) => (i === 0 ? 'QS JH 10C' : c)),
    });
    expect(maxMovable(state, T(1))).toBe(1);
  });

  it('una escalera rota no se mueve aunque el límite alcance', () => {
    const state = board('QS JH 10H', []);
    expect(rules.isLegal(state, move(T(0), T(1), 3))).toBe(false);
  });
});

describe('celdas libres', () => {
  it('una carta va a una celda vacía y vuelve a una columna', () => {
    let s = freecell({ tableau: ['5S 9D', '10C'] });
    expect(rules.isLegal(s, move(T(0), C(2)))).toBe(true);
    s = rules.apply(s, move(T(0), C(2)));
    expect(fcCards(s, C(2))).toBe('9D');
    expect(rules.isLegal(s, move(C(2), T(1)))).toBe(true);
    s = rules.apply(s, move(C(2), T(1)));
    expect(fcCards(s, T(1))).toBe('10C 9D');
  });

  it('una celda ocupada no recibe otra carta; nunca más de una carta', () => {
    const s = freecell({ cells: ['KH'], tableau: ['5S 9D'] });
    expect(rules.isLegal(s, move(T(0), C(0)))).toBe(false);
    expect(rules.isLegal(s, move(T(0), C(1), 2))).toBe(false);
  });

  it('de la celda a la fundación y a una columna vacía', () => {
    const s = freecell({ cells: ['AH', 'QS'], tableau: FILLER.map((c, i) => (i === 7 ? '' : c)) });
    expect(rules.isLegal(s, move(C(0), F(0)))).toBe(true);
    expect(rules.isLegal(s, move(C(1), T(7)))).toBe(true);
  });

  it('sin celdas (opción 0) no hay adónde guardar', () => {
    const s = freecell({ freeCells: 0, tableau: ['5S'] });
    expect(rules.legalMoves(s).some((m) => m.to.startsWith('freecell'))).toBe(false);
  });
});

describe('otras reglas', () => {
  it('cualquier carta va a una columna vacía', () => {
    const s = freecell({ tableau: ['5S', ''] });
    expect(rules.isLegal(s, move(T(0), T(1)))).toBe(true);
  });

  it('no se bajan cartas de la fundación', () => {
    const s = freecell({ foundations: ['AH 2H'], tableau: ['3S'] });
    expect(rules.isLegal(s, move(F(0), T(0)))).toBe(false);
  });

  it('victoria al completar las fundaciones', () => {
    const s = freecell({
      foundations: [run('H', 13), run('D', 13), run('C', 13), run('S', 12)],
      cells: ['KS'],
    });
    const won = rules.apply(s, move(C(0), F(3)));
    expect(won.status).toBe('won');
    expect(rules.legalMoves(won)).toEqual([]);
  });

  it('autoMoves sube As y cartas seguras desde columnas y celdas', () => {
    const s = freecell({ cells: ['2H'], tableau: ['AH'] });
    expect(rules.autoMoves(s)).toEqual([move(T(0), F(0)), move(C(0), F(0))]);
  });

  it('layout: celdas a la izquierda, fundaciones a la derecha, 8 columnas', () => {
    const l = rules.layout({ freeCells: 4 });
    expect(l.columns).toBe(8);
    expect(l.slots.filter((s) => s.kind === 'freecell').map((s) => s.column)).toEqual([0, 1, 2, 3]);
    expect(l.slots.filter((s) => s.kind === 'foundation').map((s) => s.column)).toEqual([
      4, 5, 6, 7,
    ]);
    expect(l.slots.find((s) => s.kind === 'tableau')?.emptyHint).toBe('any');
  });
});

describe('propiedades con muchas semillas', () => {
  it('jugando al azar se conservan las cartas y legalMoves ⊆ isLegal', () => {
    const violations: string[] = [];
    for (let i = 0; i < 40; i++) {
      const seed = seedFromBytes(new Uint8Array([i, 9, 9, 9, 9, 9, 9]));
      let s = rules.deal(seed, { freeCells: 1 + (i % 4) });
      const rng = createRng(seed, 'test');
      for (let step = 0; step < 200 && s.status === 'playing'; step++) {
        const moves = rules.legalMoves(s);
        if (moves.some((m) => !rules.isLegal(s, m))) violations.push(`${seed}/${String(step)}`);
        const m = moves[rng.intBelow(Math.max(1, moves.length))];
        if (!m) break;
        s = rules.apply(s, m);
        const ids = s.piles.flatMap((p) => p.cards.map((c) => c.id));
        if (ids.length !== 52 || new Set(ids).size !== 52)
          violations.push(`${seed}/${String(step)} cartas`);
        if (s.piles.some((p) => p.kind === 'freecell' && p.cards.length > 1))
          violations.push('celda');
      }
    }
    expect(violations).toEqual([]);
  });
});
