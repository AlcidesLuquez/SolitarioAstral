import type { OptionsResult } from '../../core/types';

export interface YukonOptions {
  /**
   * Cómo se apilan las cartas en las columnas: alternando color (Yukon clásico) o del mismo
   * palo (la variante rusa, más difícil).
   */
  readonly building: 'alternate' | 'suit';
}

export const YUKON_DEFAULTS: YukonOptions = { building: 'alternate' };

export function validateYukonOptions(input: unknown): OptionsResult<YukonOptions> {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: [{ code: 'invalid-type', field: 'options' }] };
  }
  const raw = input as Record<string, unknown>; // objeto genérico: el campo se verifica abajo
  const value = raw['building'];
  if (value === undefined) return { ok: true, options: YUKON_DEFAULTS };
  if (value !== 'alternate' && value !== 'suit') {
    return { ok: false, errors: [{ code: 'invalid-value', field: 'building' }] };
  }
  return { ok: true, options: { building: value } };
}
