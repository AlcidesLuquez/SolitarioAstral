import { describe, expect, it } from 'vitest';
import {
  cardId,
  createCards,
  createDecks,
  createSpiderCards,
  suitColor,
  withFaceUp,
  type Suit,
} from '../../../src/engine';

describe('cartas y mazos', () => {
  it('un mazo tiene 52 cartas únicas, 13 por palo, boca abajo', () => {
    const deck = createDecks(1);
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => c.id)).size).toBe(52);
    for (const suit of ['hearts', 'diamonds', 'clubs', 'spades'] as const) {
      expect(deck.filter((c) => c.suit === suit)).toHaveLength(13);
    }
    expect(deck.every((c) => !c.faceUp)).toBe(true);
  });

  it('dos mazos tienen 104 cartas con ids únicos', () => {
    const deck = createDecks(2);
    expect(deck).toHaveLength(104);
    expect(new Set(deck.map((c) => c.id)).size).toBe(104);
    expect(deck.filter((c) => c.suit === 'hearts' && c.rank === 13)).toHaveLength(2);
  });

  it.each([
    [1, ['spades']],
    [2, ['spades', 'hearts']],
    [4, ['hearts', 'diamonds', 'clubs', 'spades']],
  ] as const)('Spider de %i palo(s) tiene 104 cartas de los palos esperados', (n, suits) => {
    const deck = createSpiderCards(n);
    expect(deck).toHaveLength(104);
    expect(new Set(deck.map((c) => c.id)).size).toBe(104);
    expect(new Set(deck.map((c) => c.suit))).toEqual(new Set<Suit>(suits));
    for (const suit of suits) {
      expect(deck.filter((c) => c.suit === suit)).toHaveLength(104 / n);
    }
  });

  it('rechaza especificaciones inválidas', () => {
    expect(() => createCards({ suits: ['hearts'], copiesPerSuit: 0 })).toThrow(RangeError);
    expect(() => createCards({ suits: [], copiesPerSuit: 1 })).toThrow(RangeError);
    expect(() => createCards({ suits: ['hearts', 'hearts'], copiesPerSuit: 1 })).toThrow(
      RangeError,
    );
  });

  it('ids legibles', () => {
    expect(cardId('hearts', 1, 0)).toBe('AH');
    expect(cardId('spades', 10, 0)).toBe('10S');
    expect(cardId('clubs', 13, 3)).toBe('KC.3');
  });

  it('colores: corazones y diamantes rojos; tréboles y picas negros', () => {
    expect(suitColor('hearts')).toBe('red');
    expect(suitColor('diamonds')).toBe('red');
    expect(suitColor('clubs')).toBe('black');
    expect(suitColor('spades')).toBe('black');
  });

  it('withFaceUp devuelve la misma referencia si no cambia nada', () => {
    const [card] = createDecks(1);
    expect(card).toBeDefined();
    if (!card) return;
    expect(withFaceUp(card, false)).toBe(card);
    const up = withFaceUp(card, true);
    expect(up).not.toBe(card);
    expect(up.faceUp).toBe(true);
    expect(card.faceUp).toBe(false);
  });
});
