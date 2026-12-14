import type { OptionsResult } from '../../core/types';

export interface ScorpionOptions {
  /** Qué acepta una columna vacía: solo un Rey (clásico) o cualquier carta (más fácil). */
  readonly emptyColumn: 'king' | 'any';
}

export const SCORPION_DEFAULTS: ScorpionOptions = { emptyColumn: 'king' };

export function validateScorpionOptions(input: unknown): OptionsResult<ScorpionOptions> {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: [{ code: 'invalid-type', field: 'options' }] };
  }
  const raw = input as Record<string, unknown>; // objeto genérico: el campo se verifica abajo
  const value = raw['emptyColumn'];
  if (value === undefined) return { ok: true, options: SCORPION_DEFAULTS };
  if (value !== 'king' && value !== 'any') {
    return { ok: false, errors: [{ code: 'invalid-value', field: 'emptyColumn' }] };
  }
  return { ok: true, options: { emptyColumn: value } };
}
