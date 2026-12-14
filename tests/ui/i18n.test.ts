import { describe, expect, it } from 'vitest';
import { createTranslator, detectLocale } from '../../src/ui/i18n';
import { es } from '../../src/ui/i18n/es';
import { ru } from '../../src/ui/i18n/ru';

describe('i18n', () => {
  it('detecta ruso si el dispositivo lo tiene entre sus idiomas; si no, español', () => {
    expect(detectLocale(['ru-RU'])).toBe('ru');
    expect(detectLocale(['en-US', 'ru'])).toBe('ru');
    expect(detectLocale(['es-AR'])).toBe('es');
    expect(detectLocale(['en-US'])).toBe('es');
    expect(detectLocale([])).toBe('es');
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
});
