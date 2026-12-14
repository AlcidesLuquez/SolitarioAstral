import { describe, expect, it } from 'vitest';
import {
  createRng,
  seedFromBytes,
  YK_FOUNDATIONS,
  YK_TABLEAUS,
  yukonRules as rules,
  type YukonMove,
} from '../../../../src/engine';
import { cardsIn, yukon } from '../../../helpers/tableau-games';
import { run } from '../../../helpers/klondike';

const T = (i: number): string => YK_TABLEAUS[i] ?? '';
const F = (i: number): string => YK_FOUNDATIONS[i] ?? '';
const move = (from: string, to: string, count = 1): YukonMove => ({
  type: 'move',
  from,
  to,
  count,
});

describe('reparto de Yukon', () => {
  const state = rules.deal('YUK0N00001', { building: 'alternate' });

  it('columna i: i boca abajo y 5 boca arriba (la primera, 1); 52 cartas', () => {
    YK_TABLEAUS.forEach((id, i) => {
      const cards = state.piles.find((p) => p.id === id)?.cards ?? [];
      expect(cards.filter((c) => !c.faceUp)).toHaveLength(i);
      expect(cards.filter((c) => c.faceUp)).toHaveLength(i === 0 ? 1 : 5);
    });
    const ids = state.piles.flatMap((p) => p.cards.map((c) => c.id));
    expect(new Set(ids).size).toBe(52);
  });

  it('misma semilla, mismo reparto', () => {
    expect(rules.deal('YUK0N00001', { building: 'alternate' })).toEqual(state);
  });
});

describe('moves de Yukon', () => {
  it('mueve una carta con todo lo que tiene encima aunque no sea escalera', () => {
    const state = yukon({ tableau: ['8S', '#2C 9H 3D KS', '', '', '', '', ''] });
    // 9H con 3D y KS encima va sobre 8S? No: 9H va debajo de 8, o sea sobre un 10 negro.
    expect(rules.isLegal(state, move(T(1), T(0), 3))).toBe(false);
    const ok = yukon({ tableau: ['10S', '#2C 9H 3D KS', '', '', '', '', ''] });
    expect(rules.isLegal(ok, move(T(1), T(0), 3))).toBe(true);
    const next = rules.apply(ok, move(T(1), T(0), 3));
    expect(cardsIn(next, T(0))).toBe('10S 9H 3D KS');
    expect(cardsIn(next, T(1))).toBe('2C'); // se dio vuelta
  });

  it('columna vacía solo con Rey; boca abajo no se mueve', () => {
    const state = yukon({ tableau: ['QH', 'KD 4C', '#5S 6H', '', '', '', ''] });
    expect(rules.isLegal(state, move(T(0), T(3)))).toBe(false);
    expect(rules.isLegal(state, move(T(1), T(3), 2))).toBe(true);
    expect(rules.isLegal(state, move(T(2), T(3), 2))).toBe(false);
  });

  it('variante rusa: mismo palo', () => {
    const alt = yukon({ tableau: ['10S', '9H', '9S', '', '', '', ''] });
    const suit = yukon({
      tableau: ['10S', '9H', '9S', '', '', '', ''],
      options: { building: 'suit' },
    });
    expect(rules.isLegal(alt, move(T(1), T(0)))).toBe(true);
    expect(rules.isLegal(suit, move(T(1), T(0)))).toBe(false);
    expect(rules.isLegal(suit, move(T(2), T(0)))).toBe(true);
  });

  it('fundación de a una carta y victoria', () => {
    const state = yukon({
      foundations: [run('H', 13), run('D', 13), run('C', 13), run('S', 12)],
      tableau: ['KS', '', '', '', '', '', ''],
    });
    const next = rules.apply(state, move(T(0), F(3)));
    expect(next.status).toBe('won');
  });

  it('subidas automáticas seguras', () => {
    const state = yukon({ tableau: ['AH', '2H', '', '', '', '', ''] });
    expect(rules.autoMoves(state)).toHaveLength(2);
  });

  it('propiedad: con moves legales al azar se conservan las 52 cartas', () => {
    for (let s = 0; s < 20; s++) {
      const seed = seedFromBytes(new Uint8Array([s, 7, 7, 7, 7, 7, 7]));
      const rng = createRng(seed, 'test');
      let state = rules.deal(seed, { building: s % 2 === 0 ? 'alternate' : 'suit' });
      for (let i = 0; i < 80; i++) {
        const moves = rules.legalMoves(state);
        if (moves.length === 0) break;
        const chosen = moves[rng.intBelow(moves.length)];
        if (!chosen) break;
        expect(rules.isLegal(state, chosen)).toBe(true);
        state = rules.apply(state, chosen);
      }
      const ids = state.piles.flatMap((p) => p.cards.map((c) => c.id));
      expect(new Set(ids).size).toBe(52);
    }
  });
});
