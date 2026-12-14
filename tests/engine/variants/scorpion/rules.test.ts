import { describe, expect, it } from 'vitest';
import {
  createRng,
  SC_FOUNDATIONS,
  SC_STOCK,
  SC_TABLEAUS,
  scorpionRules as rules,
  seedFromBytes,
  type ScorpionMove,
} from '../../../../src/engine';
import { cardsIn, scorpion } from '../../../helpers/tableau-games';

const T = (i: number): string => SC_TABLEAUS[i] ?? '';
const move = (from: string, to: string, count = 1): ScorpionMove => ({
  type: 'move',
  from,
  to,
  count,
});

describe('reparto de Scorpion', () => {
  const state = rules.deal('SC0RP10N01', { emptyColumn: 'king' });

  it('7 columnas de 7: en las 4 primeras, 3 boca abajo; reserva de 3', () => {
    SC_TABLEAUS.forEach((id, i) => {
      const cards = state.piles.find((p) => p.id === id)?.cards ?? [];
      expect(cards).toHaveLength(7);
      expect(cards.filter((c) => !c.faceUp)).toHaveLength(i < 4 ? 3 : 0);
    });
    expect(state.piles.find((p) => p.id === SC_STOCK)?.cards).toHaveLength(3);
    const ids = state.piles.flatMap((p) => p.cards.map((c) => c.id));
    expect(new Set(ids).size).toBe(52);
  });
});

describe('moves de Scorpion', () => {
  it('mismo palo y rango siguiente, con todo lo de encima', () => {
    const state = scorpion({ tableau: ['9H', '#3C 8H 2S KD', '8D', '', '', '', ''] });
    expect(rules.isLegal(state, move(T(1), T(0), 3))).toBe(true);
    expect(rules.isLegal(state, move(T(2), T(0)))).toBe(false);
    const next = rules.apply(state, move(T(1), T(0), 3));
    expect(cardsIn(next, T(0))).toBe('9H 8H 2S KD');
    expect(cardsIn(next, T(1))).toBe('3C');
  });

  it('columna vacía: Rey, o cualquiera con la opción', () => {
    const state = scorpion({ tableau: ['QH', 'KD', '', '', '', '', ''] });
    expect(rules.isLegal(state, move(T(0), T(2)))).toBe(false);
    expect(rules.isLegal(state, move(T(1), T(2)))).toBe(true);
    const any = scorpion({
      tableau: ['QH', '', '', '', '', '', ''],
      options: { emptyColumn: 'any' },
    });
    expect(rules.isLegal(any, move(T(0), T(1)))).toBe(true);
  });

  it('la reserva va a las 3 primeras columnas, una sola vez', () => {
    const state = scorpion({ stock: '2C 3C 4C', tableau: ['KH', 'KS', 'KD', 'KC', '', '', ''] });
    const next = rules.apply(state, { type: 'deal' });
    expect(cardsIn(next, T(0))).toBe('KH 2C');
    expect(cardsIn(next, T(2))).toBe('KD 4C');
    expect(rules.isLegal(next, { type: 'deal' })).toBe(false);
  });

  it('una escalera Rey→As del mismo palo sube sola; con las cuatro se gana', () => {
    const hearts = 'KH QH JH 10H 9H 8H 7H 6H 5H 4H 3H 2H';
    const full = (s: string): string =>
      ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
        .map((r) => r + s)
        .join(' ');
    const state = scorpion({
      foundations: [full('S'), full('D'), full('C'), ''],
      tableau: [hearts, 'AH', '', '', '', '', ''],
    });
    const next = rules.apply(state, move(T(1), T(0)));
    expect(cardsIn(next, T(0))).toBe('');
    expect(cardsIn(next, SC_FOUNDATIONS[3] ?? '')).toBe(full('H'));
    expect(next.status).toBe('won');
  });

  it('propiedad: con moves legales al azar se conservan las 52 cartas', () => {
    for (let s = 0; s < 20; s++) {
      const seed = seedFromBytes(new Uint8Array([s, 9, 9, 9, 9, 9, 9]));
      const rng = createRng(seed, 'test');
      let state = rules.deal(seed, { emptyColumn: 'king' });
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
