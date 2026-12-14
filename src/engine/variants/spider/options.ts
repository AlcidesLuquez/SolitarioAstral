import type { OptionsError, OptionsResult } from '../../core/types';

export interface SpiderOptions {
  /** Palos en juego (siempre 104 cartas). */
  readonly suits: 1 | 2 | 4;
  /** Permitir repartir del mazo aunque haya columnas vacías. */
  readonly allowDealWithEmpty: boolean;
}

export const SPIDER_DEFAULTS: SpiderOptions = { suits: 1, allowDealWithEmpty: false };

export function validateSpiderOptions(input: unknown): OptionsResult<SpiderOptions> {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: [{ code: 'invalid-type', field: 'options' }] };
  }
  const raw = input as Record<string, unknown>; // objeto genérico: cada campo se verifica abajo
  const errors: OptionsError[] = [];

  let suits = SPIDER_DEFAULTS.suits;
  const s = raw['suits'];
  if (s !== undefined) {
    if (s === 1 || s === 2 || s === 4) suits = s;
    else errors.push({ code: 'invalid-value', field: 'suits' });
  }

  let allowDealWithEmpty = SPIDER_DEFAULTS.allowDealWithEmpty;
  const a = raw['allowDealWithEmpty'];
  if (a !== undefined) {
    if (typeof a === 'boolean') allowDealWithEmpty = a;
    else errors.push({ code: 'invalid-value', field: 'allowDealWithEmpty' });
  }

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, options: { suits, allowDealWithEmpty } };
}
