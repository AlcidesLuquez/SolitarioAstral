import { describe, expect, it } from 'vitest';
import { RANKS, SUITS } from '../../src/engine';
import { cardBackName, cardName, rankIndex } from '../../src/design/labels';
import { chooseDetail, DEFAULT_COMPACT_BELOW_PX } from '../../src/design/card';
import { CONSTELLATION_IDS, FACE_SIGNS } from '../../src/design/sprite';

describe('índices por idioma', () => {
  it('español: A, 2–10, J, Q, K', () => {
    expect(RANKS.map((r) => rankIndex(r, 'es'))).toEqual([
      'A',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      'J',
      'Q',
      'K',
    ]);
  });

  it('ruso: Т, 2–10, В, Д, К (en cirílico)', () => {
    const ru = RANKS.map((r) => rankIndex(r, 'ru'));
    expect(ru).toEqual(['Т', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'В', 'Д', 'К']);
    // Т y К son cirílicas (U+0422, U+041A), no las latinas T y K.
    expect(ru[0]?.codePointAt(0)).toBe(0x0422);
    expect(ru[12]?.codePointAt(0)).toBe(0x041a);
  });
});

describe('nombres accesibles', () => {
  it('español', () => {
    expect(cardName('hearts', 12, 'es')).toBe('Reina de corazones');
    expect(cardName('spades', 1, 'es')).toBe('As de picas');
    expect(cardName('diamonds', 10, 'es')).toBe('Diez de diamantes');
    expect(cardBackName('es')).toBe('Carta boca abajo');
  });

  it('ruso (palo en genitivo)', () => {
    expect(cardName('hearts', 12, 'ru')).toBe('Дама червей');
    expect(cardName('clubs', 13, 'ru')).toBe('Король треф');
    expect(cardName('diamonds', 1, 'ru')).toBe('Туз бубен');
    expect(cardName('spades', 11, 'ru')).toBe('Валет пик');
  });

  it('las 52 cartas tienen nombres distintos en cada idioma', () => {
    for (const locale of ['es', 'ru'] as const) {
      const names = SUITS.flatMap((s) => RANKS.map((r) => cardName(s, r, locale)));
      expect(new Set(names).size).toBe(52);
    }
  });
});

describe('nivel de detalle', () => {
  it('compacto por debajo del umbral, completo desde el umbral', () => {
    expect(chooseDetail(35, DEFAULT_COMPACT_BELOW_PX)).toBe('compact');
    expect(chooseDetail(DEFAULT_COMPACT_BELOW_PX - 1, DEFAULT_COMPACT_BELOW_PX)).toBe('compact');
    expect(chooseDetail(DEFAULT_COMPACT_BELOW_PX, DEFAULT_COMPACT_BELOW_PX)).toBe('full');
  });
});

describe('figuras y zodíaco', () => {
  it('12 figuras para 12 signos distintos, cada uno con su constelación', () => {
    const signs = Object.values(FACE_SIGNS).flat();
    expect(signs).toHaveLength(12);
    expect(new Set(signs).size).toBe(12);
    for (const sign of signs) expect(CONSTELLATION_IDS).toContain(sign);
  });

  it('correspondencia elemental: Agua, Tierra, Fuego, Aire', () => {
    expect(FACE_SIGNS.hearts).toEqual(['cancer', 'scorpio', 'pisces']);
    expect(FACE_SIGNS.diamonds).toEqual(['taurus', 'virgo', 'capricorn']);
    expect(FACE_SIGNS.clubs).toEqual(['aries', 'leo', 'sagittarius']);
    expect(FACE_SIGNS.spades).toEqual(['gemini', 'libra', 'aquarius']);
  });
});
