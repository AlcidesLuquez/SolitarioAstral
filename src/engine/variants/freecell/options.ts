import type { OptionsResult } from '../../core/types';

export interface FreeCellOptions {
  /** Cantidad de celdas libres (0 a 4). */
  readonly freeCells: number;
}

export const FREECELL_DEFAULTS: FreeCellOptions = { freeCells: 4 };

/** Tope de celdas: con más de 4 no entran en la fila superior junto a las 4 fundaciones. */
export const MAX_FREE_CELLS = 4;

export function validateFreeCellOptions(input: unknown): OptionsResult<FreeCellOptions> {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: [{ code: 'invalid-type', field: 'options' }] };
  }
  const raw = input as Record<string, unknown>; // objeto genérico: el campo se verifica abajo
  const value = raw['freeCells'];
  if (value === undefined) return { ok: true, options: FREECELL_DEFAULTS };
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > MAX_FREE_CELLS
  ) {
    return { ok: false, errors: [{ code: 'invalid-value', field: 'freeCells' }] };
  }
  return { ok: true, options: { freeCells: value } };
}
