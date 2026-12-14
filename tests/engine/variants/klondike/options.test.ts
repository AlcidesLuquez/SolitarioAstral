import { describe, expect, it } from 'vitest';
import { KLONDIKE_DEFAULTS, klondikeRules } from '../../../../src/engine';

describe('opciones de Klondike', () => {
  it('por defecto: robar de a 1 y redeals ilimitados', () => {
    expect(KLONDIKE_DEFAULTS).toEqual({ draw: 1, redeals: 'unlimited' });
  });

  it('acepta combinaciones válidas', () => {
    expect(klondikeRules.validateOptions({ draw: 3, redeals: 2 })).toEqual({
      ok: true,
      options: { draw: 3, redeals: 2 },
    });
    expect(klondikeRules.validateOptions({ draw: 1, redeals: 0 })).toMatchObject({ ok: true });
  });

  it('completa con valores por defecto los campos ausentes', () => {
    expect(klondikeRules.validateOptions({ draw: 3 })).toEqual({
      ok: true,
      options: { draw: 3, redeals: 'unlimited' },
    });
  });

  it('rechaza valores inválidos con códigos por campo', () => {
    expect(klondikeRules.validateOptions({ draw: 2, redeals: -1 })).toEqual({
      ok: false,
      errors: [
        { code: 'invalid-value', field: 'draw' },
        { code: 'invalid-value', field: 'redeals' },
      ],
    });
    expect(klondikeRules.validateOptions({ redeals: 1.5 })).toMatchObject({ ok: false });
    expect(klondikeRules.validateOptions({ redeals: 'muchos' })).toMatchObject({ ok: false });
    expect(klondikeRules.validateOptions('draw 3')).toEqual({
      ok: false,
      errors: [{ code: 'invalid-type', field: 'options' }],
    });
  });
});
