import { describe, expect, it } from 'vitest';
import { createTranslator, detectLocale } from '../../src/ui/i18n';
import { es } from '../../src/ui/i18n/es';
import { ru } from '../../src/ui/i18n/ru';
import { HELP, helpFor } from '../../src/ui/i18n/help';
import { variantRegistry } from '../../src/engine';
import { ACHIEVEMENTS, CONSTELLATIONS } from '../../src/pwa/achievements';
import { MOON_PHASES } from '../../src/pwa/moon';
import { CHALLENGES } from '../../src/pwa/challenges';
import { BACKS, ORLAS, TABLES } from '../../src/pwa/collection';
import { ACHIEVEMENT_TEXT } from '../../src/ui/i18n/achievements';

describe('i18n', () => {
  it('detecta ruso si el dispositivo lo tiene entre sus idiomas; si no, español', () => {
    expect(detectLocale(['ru-RU'])).toBe('ru');
    expect(detectLocale(['en-US', 'ru'])).toBe('ru');
    expect(detectLocale(['es-AR'])).toBe('es');
    expect(detectLocale(['en-US'])).toBe('es');
    expect(detectLocale([])).toBe('es');
  });

  it('cada variante del registro tiene nombre y ayuda de práctica en los dos idiomas', () => {
    for (const id of variantRegistry.ids) {
      expect(Object.keys(es)).toContain(`variant.${id}`);
      const helpEs = helpFor('es', id);
      const helpRu = helpFor('ru', id);
      expect(helpEs).not.toBeNull();
      expect(helpRu).not.toBeNull();
      // Misma estructura: cada regla y consejo está traducido.
      expect(helpRu?.rules.length).toBe(helpEs?.rules.length);
      expect(helpRu?.tips.length).toBe(helpEs?.tips.length);
    }
    expect(HELP.ru.controls.length).toBeGreaterThanOrEqual(HELP.es.controls.length);
  });

  it('el ruso tiene exactamente las mismas claves que el español, sin textos vacíos', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(es).sort());
    for (const text of [...Object.values(es), ...Object.values(ru)])
      expect(text.trim()).not.toBe('');
  });

  it('plurales en español', () => {
    const tr = createTranslator('es');
    expect(tr.plural('moves', 1)).toBe('1 movimiento');
    expect(tr.plural('moves', 0)).toBe('0 movimientos');
    expect(tr.plural('moves', 21)).toBe('21 movimientos');
  });

  it('plurales en ruso (one / few / many)', () => {
    const tr = createTranslator('ru');
    expect(tr.plural('moves', 1)).toBe('1 ход');
    expect(tr.plural('moves', 3)).toBe('3 хода');
    expect(tr.plural('moves', 5)).toBe('5 ходов');
    expect(tr.plural('moves', 11)).toBe('11 ходов');
    expect(tr.plural('moves', 21)).toBe('21 ход');
    expect(tr.plural('moves', 24)).toBe('24 хода');
  });

  it('interpola parámetros', () => {
    const params = { moves: '3 movimientos', time: '1:05' };
    expect(createTranslator('es').t('victoryBody', params)).toBe(
      'Resuelta en 3 movimientos · 1:05',
    );
    expect(createTranslator('ru').t('victoryBody', { ...params, moves: '3 хода' })).toBe(
      'Решено за 3 хода · 1:05',
    );
  });

  it('cada logro y constelación tiene nombre y descripción en los dos idiomas', () => {
    for (const locale of ['es', 'ru'] as const) {
      const text = ACHIEVEMENT_TEXT[locale];
      for (const c of CONSTELLATIONS) expect(text.constellations[c]).toBeTruthy();
      for (const a of ACHIEVEMENTS) {
        expect(text.achievements[a.id]?.name, `${locale} ${a.id}`).toBeTruthy();
        expect(text.achievements[a.id]?.desc, `${locale} ${a.id}`).toBeTruthy();
      }
      expect(Object.keys(text.achievements).sort()).toEqual(ACHIEVEMENTS.map((a) => a.id).sort());
    }
  });

  it('cada fase de la luna tiene nombre en los dos idiomas', () => {
    for (const name of MOON_PHASES) {
      expect(es[`moon.${name}`]).toBeTruthy();
      expect(ru[`moon.${name}`]).toBeTruthy();
    }
  });

  it('cada coleccionable tiene nombre en los dos idiomas', () => {
    const keys = [
      ...BACKS.map((id) => `collect.back.${id}`),
      ...TABLES.map((id) => `collect.table.${id}`),
      ...ORLAS.map((id) => `collect.orla.${id}`),
    ];
    const esTable: Readonly<Record<string, string>> = es;
    const ruTable: Readonly<Record<string, string>> = ru;
    for (const key of keys) {
      expect(esTable[key]).toBeTruthy();
      expect(ruTable[key]).toBeTruthy();
    }
  });

  it('cada desafío tiene nombre y descripción en los dos idiomas', () => {
    const esTable: Readonly<Record<string, string>> = es;
    const ruTable: Readonly<Record<string, string>> = ru;
    for (const { id } of CHALLENGES) {
      for (const key of [`challenge.${id}`, `challenge.${id}.desc`]) {
        expect(esTable[key]).toBeTruthy();
        expect(ruTable[key]).toBeTruthy();
      }
    }
  });
});
