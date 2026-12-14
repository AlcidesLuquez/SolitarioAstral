import { describe, expect, it } from 'vitest';
import { createRegistry } from '../../../src/engine';
import { toyRules } from '../../helpers/toy-variant';

describe('registro de variantes', () => {
  it('encuentra variantes por id y expone la lista', () => {
    const registry = createRegistry([toyRules]);
    expect(registry.ids).toEqual(['toy']);
    expect(registry.get('toy')).toBe(toyRules);
    expect(registry.get('nope')).toBeUndefined();
  });

  it('rechaza ids repetidos', () => {
    expect(() => createRegistry([toyRules, toyRules])).toThrow();
  });

  it('valida opciones con códigos de error, sin texto', () => {
    expect(toyRules.validateOptions({ cards: 5 })).toEqual({ ok: true, options: { cards: 5 } });
    expect(toyRules.validateOptions({ cards: 0 })).toEqual({
      ok: false,
      errors: [{ code: 'invalid-value', field: 'cards' }],
    });
    expect(toyRules.validateOptions(null)).toMatchObject({ ok: false });
  });
});
