import type { OptionsError, OptionsResult } from '../../core/types';

export interface KlondikeOptions {
  /** Cuántas cartas se roban del stock por vez. */
  readonly draw: 1 | 3;
  /** Cuántas veces se puede volver el waste al stock. */
  readonly redeals: number | 'unlimited';
}

export const KLONDIKE_DEFAULTS: KlondikeOptions = { draw: 1, redeals: 'unlimited' };

/** Tope razonable de redeals numéricos; más que esto equivale a "ilimitado". */
export const MAX_REDEALS = 99;

/**
 * Valida opciones venidas de afuera. Los campos ausentes toman el valor por defecto (útil al
 * leer partidas guardadas con un esquema viejo); los presentes y mal formados son error.
 */
export function validateKlondikeOptions(input: unknown): OptionsResult<KlondikeOptions> {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: [{ code: 'invalid-type', field: 'options' }] };
  }
  const errors: OptionsError[] = [];
  const raw = input as Record<string, unknown>; // objeto genérico: cada campo se verifica abajo

  let draw = KLONDIKE_DEFAULTS.draw;
  if (raw['draw'] !== undefined) {
    if (raw['draw'] === 1 || raw['draw'] === 3) draw = raw['draw'];
    else errors.push({ code: 'invalid-value', field: 'draw' });
  }

  let redeals = KLONDIKE_DEFAULTS.redeals;
  const r = raw['redeals'];
  if (r !== undefined) {
    if (r === 'unlimited') redeals = r;
    else if (typeof r === 'number' && Number.isInteger(r) && r >= 0 && r <= MAX_REDEALS) {
      redeals = r;
    } else errors.push({ code: 'invalid-value', field: 'redeals' });
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, options: { draw, redeals } };
}
