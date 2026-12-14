import { describe, expect, it } from 'vitest';
import { formatCards, parseCard, parseCards } from '../../../src/engine';

describe('notación de cartas', () => {
  it('parsea rangos, palos, boca abajo y copias', () => {
    expect(parseCard('AH')).toEqual({ id: 'AH', suit: 'hearts', rank: 1, faceUp: true });
    expect(parseCard('10s')).toMatchObject({ id: '10S', rank: 10, suit: 'spades' });
    expect(parseCard('TS')).toMatchObject({ id: '10S', rank: 10 });
    expect(parseCard('#QD')).toMatchObject({ id: 'QD', rank: 12, faceUp: false });
    expect(parseCard('KC.2')).toMatchObject({ id: 'KC.2', rank: 13, suit: 'clubs' });
  });

  it('rechaza cartas inválidas', () => {
    for (const bad of ['', '1H', '11S', 'KX', 'AHH', '##AH']) {
      expect(() => parseCard(bad)).toThrow(SyntaxError);
    }
  });

  it('ida y vuelta entre texto y cartas', () => {
    const text = '#KS #7C QD.1 10H AC';
    expect(formatCards(parseCards(text))).toBe(text);
    expect(parseCards('   ')).toEqual([]);
  });
});
