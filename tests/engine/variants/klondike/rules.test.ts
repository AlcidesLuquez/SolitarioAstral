import { describe, expect, it } from 'vitest';
import {
  createRng,
  FOUNDATIONS,
  klondikeRules as rules,
  newGame,
  play,
  REDEALS_USED,
  seedFromBytes,
  STOCK,
  TABLEAUS,
  undo,
  WASTE,
  type KlondikeMove,
  type KlondikeState,
} from '../../../../src/engine';
import { cardsOf, klondike, run } from '../../../helpers/klondike';

const move = (from: string, to: string, count = 1): KlondikeMove => ({
  type: 'move',
  from,
  to,
  count,
});
const KLONDIKE = { draw: 1, redeals: 'unlimited' } as const;
const T = (i: number): string => TABLEAUS[i] ?? '';
const F = (i: number): string => FOUNDATIONS[i] ?? '';

function applyLegal(state: KlondikeState, m: KlondikeMove): KlondikeState {
  expect(rules.isLegal(state, m)).toBe(true);
  return rules.apply(state, m);
}

function testSeed(i: number): string {
  return seedFromBytes(new Uint8Array([i & 255, (i >>> 8) & 255, 3, 1, 4, 1, 5]));
}

describe('reparto inicial', () => {
  const state = rules.deal('KL0ND1KE00', KLONDIKE);

  it('7 columnas de 1 a 7 cartas, solo la última boca arriba', () => {
    TABLEAUS.forEach((id, i) => {
      const cards = state.piles.find((p) => p.id === id)?.cards ?? [];
      expect(cards).toHaveLength(i + 1);
      expect(cards.map((c) => c.faceUp)).toEqual(cards.map((_, j) => j === i));
    });
  });

  it('24 cartas boca abajo en el stock; waste y fundaciones vacías', () => {
    const stock = state.piles.find((p) => p.id === STOCK)?.cards ?? [];
    expect(stock).toHaveLength(24);
    expect(stock.every((c) => !c.faceUp)).toBe(true);
    for (const id of [WASTE, ...FOUNDATIONS]) expect(cardsOf(state, id)).toBe('');
  });

  it('usa las 52 cartas sin repetir', () => {
    const ids = state.piles.flatMap((p) => p.cards.map((c) => c.id));
    expect(ids).toHaveLength(52);
    expect(new Set(ids).size).toBe(52);
  });

  it('misma semilla + mismas opciones = mismo reparto; otra semilla, otro reparto', () => {
    expect(rules.deal('KL0ND1KE00', KLONDIKE)).toEqual(state);
    expect(rules.deal('KL0ND1KE01', KLONDIKE).piles).not.toEqual(state.piles);
  });

  it('el reparto no depende de draw ni redeals (la misma mano se puede jugar distinto)', () => {
    expect(rules.deal('KL0ND1KE00', { draw: 3, redeals: 0 }).piles).toEqual(state.piles);
  });
});

describe('robar del stock', () => {
  it('de a 1: pasa la carta de arriba al waste, boca arriba', () => {
    const s = applyLegal(klondike({ stock: '2C 3D 4H' }), { type: 'draw' });
    expect(cardsOf(s, STOCK)).toBe('#2C #3D');
    expect(cardsOf(s, WASTE)).toBe('4H');
    expect(s.moveCount).toBe(1);
  });

  it('de a 3: la tercera robada queda arriba del waste', () => {
    const s = applyLegal(klondike({ stock: '2C 3D 4H 5S 6C', waste: 'KD', options: { draw: 3 } }), {
      type: 'draw',
    });
    expect(cardsOf(s, STOCK)).toBe('#2C #3D');
    expect(cardsOf(s, WASTE)).toBe('KD 6C 5S 4H');
  });

  it('de a 3 con menos de 3 cartas roba las que quedan', () => {
    const s = applyLegal(klondike({ stock: '2C 3D', options: { draw: 3 } }), { type: 'draw' });
    expect(cardsOf(s, STOCK)).toBe('');
    expect(cardsOf(s, WASTE)).toBe('3D 2C');
  });

  it('no se puede robar con el stock vacío', () => {
    expect(rules.isLegal(klondike({ waste: '4H' }), { type: 'draw' })).toBe(false);
  });
});

describe('redeals', () => {
  it('volver el waste al stock lo da vuelta y conserva el orden de robo', () => {
    let s = klondike({ stock: '2C 3D 4H' });
    for (let i = 0; i < 3; i++) s = applyLegal(s, { type: 'draw' });
    s = applyLegal(s, { type: 'recycle' });
    expect(cardsOf(s, STOCK)).toBe('#2C #3D #4H');
    expect(cardsOf(s, WASTE)).toBe('');
    expect(s.counters[REDEALS_USED]).toBe(1);
  });

  it('solo con el stock vacío y el waste con cartas', () => {
    expect(rules.isLegal(klondike({ stock: '2C', waste: '4H' }), { type: 'recycle' })).toBe(false);
    expect(rules.isLegal(klondike({}), { type: 'recycle' })).toBe(false);
  });

  it('respeta el límite de redeals', () => {
    const base = { waste: '4H', options: { redeals: 2 } } as const;
    expect(rules.isLegal(klondike({ ...base, redealsUsed: 1 }), { type: 'recycle' })).toBe(true);
    expect(rules.isLegal(klondike({ ...base, redealsUsed: 2 }), { type: 'recycle' })).toBe(false);
    const none = klondike({ waste: '4H', options: { redeals: 0 } });
    expect(rules.isLegal(none, { type: 'recycle' })).toBe(false);
    expect(rules.legalMoves(none)).not.toContainEqual({ type: 'recycle' });
  });

  it('con redeals ilimitados se puede reciclar siempre', () => {
    const s = klondike({ waste: '4H', redealsUsed: 1000 });
    expect(rules.isLegal(s, { type: 'recycle' })).toBe(true);
  });

  it('el límite se cuenta a lo largo de la partida (de a 3, 1 redeal)', () => {
    let s = klondike({ stock: '2C 3D 4H 5S', options: { draw: 3, redeals: 1 } });
    s = applyLegal(s, { type: 'draw' });
    s = applyLegal(s, { type: 'draw' });
    s = applyLegal(s, { type: 'recycle' });
    s = applyLegal(s, { type: 'draw' });
    s = applyLegal(s, { type: 'draw' });
    expect(rules.isLegal(s, { type: 'recycle' })).toBe(false);
  });
});

describe('moves al tableau', () => {
  it('desde el waste: rango anterior y color opuesto', () => {
    const s = klondike({ waste: '6D 5C', tableau: ['6H'] });
    const after = applyLegal(s, move(WASTE, T(0)));
    expect(cardsOf(after, T(0))).toBe('6H 5C');
    expect(cardsOf(after, WASTE)).toBe('6D');
  });

  it('rechaza mismo color o rango equivocado', () => {
    expect(rules.isLegal(klondike({ waste: '5D', tableau: ['6H'] }), move(WASTE, T(0)))).toBe(
      false,
    );
    expect(rules.isLegal(klondike({ waste: '4C', tableau: ['6H'] }), move(WASTE, T(0)))).toBe(
      false,
    );
  });

  it('solo un Rey (o una escalera que empieza en Rey) va a una columna vacía', () => {
    expect(rules.isLegal(klondike({ waste: 'KC' }), move(WASTE, T(3)))).toBe(true);
    expect(rules.isLegal(klondike({ waste: 'QC' }), move(WASTE, T(3)))).toBe(false);
    const s = klondike({ tableau: ['#2C KH QS JD'] });
    expect(rules.isLegal(s, move(T(0), T(1), 3))).toBe(true);
    expect(rules.isLegal(s, move(T(0), T(1), 2))).toBe(false);
  });

  it('mueve escaleras entre columnas y da vuelta la carta destapada', () => {
    const s = klondike({ tableau: ['#2C #AH 9S 8D 7C', '10H'] });
    const after = applyLegal(s, move(T(0), T(1), 3));
    expect(cardsOf(after, T(1))).toBe('10H 9S 8D 7C');
    expect(cardsOf(after, T(0))).toBe('#2C AH');
  });

  it('no mueve cartas boca abajo ni escaleras rotas', () => {
    const s = klondike({ tableau: ['#9S 8D 7C', '10H', '9C 8H 7H'] });
    expect(rules.isLegal(s, move(T(0), T(1), 3))).toBe(false);
    expect(rules.isLegal(s, move(T(2), T(1), 3))).toBe(false);
  });

  it('no apoya sobre una carta boca abajo', () => {
    expect(rules.isLegal(klondike({ waste: '5C', tableau: ['#6H'] }), move(WASTE, T(0)))).toBe(
      false,
    );
  });

  it('desde la fundación de a una carta', () => {
    const s = klondike({ foundations: [run('H', 5)], tableau: ['6S'] });
    const after = applyLegal(s, move(F(0), T(0)));
    expect(cardsOf(after, T(0))).toBe('6S 5H');
    expect(cardsOf(after, F(0))).toBe(run('H', 4));
  });
});

describe('moves a la fundación', () => {
  it('As a una fundación vacía, después mismo palo en orden', () => {
    let s = klondike({ waste: '2H AH' });
    s = applyLegal(s, move(WASTE, F(2)));
    s = applyLegal(s, move(WASTE, F(2)));
    expect(cardsOf(s, F(2))).toBe('AH 2H');
  });

  it('rechaza palo equivocado, salto de rango o no-As en vacía', () => {
    const s = klondike({ foundations: ['AH'], tableau: ['2D', '3H', '2S'] });
    expect(rules.isLegal(s, move(T(0), F(0)))).toBe(false);
    expect(rules.isLegal(s, move(T(1), F(0)))).toBe(false);
    expect(rules.isLegal(s, move(T(2), F(1)))).toBe(false);
  });

  it('de a una carta y nunca entre fundaciones', () => {
    const s = klondike({ foundations: ['AH', ''], tableau: ['3C 2H'] });
    expect(rules.isLegal(s, move(T(0), F(0), 2))).toBe(false);
    expect(rules.isLegal(s, move(F(0), F(1)))).toBe(false);
  });

  it('da vuelta la carta destapada del tableau', () => {
    const s = applyLegal(klondike({ tableau: ['#5S AD'] }), move(T(0), F(0)));
    expect(cardsOf(s, T(0))).toBe('5S');
  });
});

describe('moves inválidos', () => {
  const s = klondike({ stock: '9C', waste: '4D 5H', tableau: ['6C', '', 'KS'] });
  it.each([
    ['cantidad 0', move(WASTE, T(0), 0)],
    ['cantidad no entera', move(WASTE, T(0), 1.5)],
    ['más de una carta del waste', move(WASTE, T(0), 2)],
    ['más cartas que las que hay', move(T(2), T(1), 2)],
    ['misma pila', move(T(0), T(0))],
    ['desde el stock', move(STOCK, T(1))],
    ['hacia el waste', move(T(0), WASTE)],
    ['hacia el stock', move(T(0), STOCK)],
    ['pila inexistente', move('tableau-9', T(0))],
  ])('%s', (_name, m) => {
    expect(rules.isLegal(s, m)).toBe(false);
  });
});

describe('victoria', () => {
  const almost = klondike({
    foundations: [run('H', 13), run('D', 13), run('C', 13), run('S', 12)],
    tableau: ['KS'],
  });

  it('se detecta al completar las cuatro fundaciones', () => {
    expect(rules.isWon(almost)).toBe(false);
    const won = applyLegal(almost, move(T(0), F(3)));
    expect(rules.isWon(won)).toBe(true);
    expect(won.status).toBe('won');
  });

  it('después de ganar no hay moves legales', () => {
    const won = rules.apply(almost, move(T(0), F(3)));
    expect(rules.legalMoves(won)).toEqual([]);
    expect(rules.isLegal(won, move(F(3), T(0)))).toBe(false);
  });
});

describe('autoMoves (conservador)', () => {
  it('sube Ases y Doses siempre', () => {
    const s = klondike({ waste: 'AD', tableau: ['#9C AH', '2H'] });
    const moves = rules.autoMoves(s);
    expect(moves).toEqual([move(WASTE, F(0)), move(T(0), F(1)), move(T(1), F(1))]);
  });

  it('no sube un 3 rojo si las fundaciones negras no llegan al 2', () => {
    const s = klondike({ foundations: ['AH 2H', 'AC 2C', 'AS'], tableau: ['3H'] });
    expect(rules.autoMoves(s)).toEqual([]);
  });

  it('sube un 3 rojo si las dos fundaciones negras tienen el 2', () => {
    const s = klondike({ foundations: ['AH 2H', 'AC 2C', 'AS 2S'], tableau: ['3H'] });
    expect(rules.autoMoves(s)).toEqual([move(T(0), F(0))]);
  });

  it('encadena: subir una carta puede volver segura a la siguiente', () => {
    const s = klondike({ foundations: ['AC 2C', 'AS 2S', ''], tableau: ['3C AH', '2H'] });
    expect(rules.autoMoves(s)).toEqual([move(T(0), F(2)), move(T(1), F(2))]);
  });

  it('cada autoMove es legal en su momento y no toca cartas boca abajo', () => {
    let s = klondike({ waste: 'AS', tableau: ['#AC', '#2S AD'] });
    for (const m of rules.autoMoves(s)) s = applyLegal(s, m);
    expect(cardsOf(s, T(0))).toBe('#AC');
  });
});

describe('layout', () => {
  it('7 columnas: stock, waste y 4 fundaciones arriba; 7 columnas de tableau abajo', () => {
    const layout = rules.layout(KLONDIKE);
    expect(layout.columns).toBe(7);
    expect(layout.slots).toHaveLength(13);
    expect(layout.slots.filter((s) => s.row === 1 && s.fan === 'down')).toHaveLength(7);
  });

  it('con robo de a 3 el waste se abre en abanico de hasta 3 cartas', () => {
    const waste = rules.layout({ draw: 3, redeals: 0 }).slots.find((s) => s.pileId === WASTE);
    expect(waste).toMatchObject({ fan: 'right', maxVisibleFan: 3 });
  });

  it('cada slot corresponde a una pila del reparto', () => {
    const state = rules.deal('0000000000', KLONDIKE);
    expect(rules.layout(KLONDIKE).slots.map((s) => s.pileId)).toEqual(state.piles.map((p) => p.id));
  });
});

describe('propiedades con muchas semillas', () => {
  it('jugando al azar se conservan las 52 cartas, sin duplicados, y legalMoves ⊆ isLegal', () => {
    // Se juntan las violaciones y se afirma una sola vez: `expect` por paso es muy lento.
    const violations: string[] = [];
    let steps = 0;
    for (let i = 0; i < 60; i++) {
      const options = i % 2 === 0 ? KLONDIKE : ({ draw: 3, redeals: 2 } as const);
      let s = rules.deal(testSeed(i), options);
      const rng = createRng(testSeed(i), 'test-moves');
      for (let step = 0; step < 250 && s.status === 'playing'; step++) {
        const moves = rules.legalMoves(s);
        const where = `semilla ${testSeed(i)}, paso ${String(step)}`;
        if (moves.some((m) => !rules.isLegal(s, m))) violations.push(`${where}: legalMoves`);
        const m = moves[rng.intBelow(Math.max(1, moves.length))];
        if (!m) break;
        s = rules.apply(s, m);
        steps++;

        const ids = s.piles.flatMap((p) => p.cards.map((c) => c.id));
        if (ids.length !== 52 || new Set(ids).size !== 52) violations.push(`${where}: cartas`);
        for (const id of TABLEAUS) {
          const cards = s.piles.find((p) => p.id === id)?.cards ?? [];
          // El tope de cada columna está boca arriba y nada boca abajo queda sobre algo abierto.
          const firstUp = cards.findIndex((c) => c.faceUp);
          const ok =
            cards.length === 0 || (firstUp >= 0 && cards.slice(firstUp).every((c) => c.faceUp));
          if (!ok) violations.push(`${where}: ${id} boca abajo`);
        }
      }
    }
    expect(violations).toEqual([]);
    expect(steps).toBeGreaterThan(1000);
  }, 20_000); // muchas partidas al azar: con todos los archivos en paralelo supera los 5 s por defecto

  it('autoMoves en partidas reales solo propone moves legales', () => {
    for (let i = 0; i < 40; i++) {
      let s = rules.deal(testSeed(1000 + i), KLONDIKE);
      for (const m of rules.autoMoves(s)) s = applyLegal(s, m);
    }
  });
});

describe('integración con el historial', () => {
  it('deshacer revierte el move y la carta volteada', () => {
    const start = klondike({ tableau: ['#5S AD'] });
    const h0 = { past: [], present: start, future: [] };
    const r = play(rules, h0, move(T(0), F(0)));
    if (!r.ok) throw new Error(r.error);
    expect(cardsOf(r.history.present, T(0))).toBe('5S');
    expect(undo(r.history).present).toBe(start);
  });

  it('newGame reparte con la semilla dada', () => {
    expect(newGame(rules, 'ABCDEFGHJK', KLONDIKE).present).toEqual(
      rules.deal('ABCDEFGHJK', KLONDIKE),
    );
  });
});

describe('describeMove (contrato con la UI)', () => {
  it('robar y reciclar se disparan tocando el mazo', () => {
    const s = klondike({ stock: '2C 3D', options: { draw: 3 } });
    expect(rules.describeMove(s, { type: 'draw' })).toEqual({
      from: STOCK,
      to: WASTE,
      count: 2,
      tapPile: STOCK,
    });
    const empty = klondike({ waste: '2C 3D 4H' });
    expect(rules.describeMove(empty, { type: 'recycle' })).toEqual({
      from: WASTE,
      to: STOCK,
      count: 3,
      tapPile: STOCK,
    });
  });

  it('los moves entre pilas se describen como transferencias', () => {
    expect(rules.describeMove(klondike({}), move(T(0), T(1), 2))).toEqual({
      from: T(0),
      to: T(1),
      count: 2,
    });
  });

  it('el layout indica qué va en cada pila vacía', () => {
    const hints = Object.fromEntries(
      rules.layout(KLONDIKE).slots.map((slot) => [slot.pileId, slot.emptyHint]),
    );
    expect(hints[STOCK]).toBe('stock');
    expect(hints[F(0)]).toBe('foundation');
    expect(hints[T(0)]).toBe('king');
  });
});
