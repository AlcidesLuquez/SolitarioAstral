/**
 * Camino del bosque (v2): un sendero de manos verificadas con dificultad creciente, en tres
 * tramos (bosque, montaña y cielo). Las semillas se eligieron en desarrollo con el solver
 * (`tests/tools/curate-forest-path.test.ts`), midiendo el esfuerzo (nodos) para resolverlas:
 * el iPhone no busca nada. Funciones puras.
 */
import { isRecord } from './storage';

export type PathZone = 'forest' | 'mountain' | 'sky';

export interface PathLevel {
  readonly zone: PathZone;
  readonly variant: string;
  readonly options: unknown;
  readonly seed: string;
}

/** Especificación de cada tramo (sin semilla): la usa también la herramienta de curación. */
export const PATH_SPECS: readonly Omit<PathLevel, 'seed'>[] = [
  { zone: 'forest', variant: 'klondike', options: { draw: 1, redeals: 'unlimited' } },
  { zone: 'forest', variant: 'freecell', options: { freeCells: 4 } },
  { zone: 'forest', variant: 'spider', options: { suits: 1, allowDealWithEmpty: false } },
  { zone: 'forest', variant: 'klondike', options: { draw: 1, redeals: 'unlimited' } },
  { zone: 'forest', variant: 'freecell', options: { freeCells: 4 } },
  { zone: 'mountain', variant: 'klondike', options: { draw: 3, redeals: 'unlimited' } },
  { zone: 'mountain', variant: 'freecell', options: { freeCells: 3 } },
  { zone: 'mountain', variant: 'spider', options: { suits: 1, allowDealWithEmpty: false } },
  { zone: 'mountain', variant: 'klondike', options: { draw: 3, redeals: 'unlimited' } },
  { zone: 'mountain', variant: 'freecell', options: { freeCells: 2 } },
  { zone: 'sky', variant: 'spider', options: { suits: 2, allowDealWithEmpty: false } },
  { zone: 'sky', variant: 'freecell', options: { freeCells: 1 } },
  { zone: 'sky', variant: 'klondike', options: { draw: 3, redeals: 2 } },
  { zone: 'sky', variant: 'freecell', options: { freeCells: 1 } },
  { zone: 'sky', variant: 'spider', options: { suits: 2, allowDealWithEmpty: false } },
];

/**
 * Semillas curadas, una por tramo (en el mismo orden que `PATH_SPECS`). Esfuerzo del solver
 * (nodos): bosque 40–270, montaña 50–3.400, cielo 200–59.000 (diciembre 2026).
 */
export const PATH_SEEDS: readonly string[] = [
  'Y000401WB8',
  'Y00G201WB8',
  'Y010801WB8',
  'Y01GA01WB8',
  'Y020001WB8',
  'Y02G001WB8',
  'Y030001WB8',
  'Y03G601WB8',
  'Y040M01WB8',
  'Y04GA01WB8',
  'BR10401A24',
  'Y05HC01WB8',
  'Y060401WB8',
  'Y06HA01WB8',
  'BR10W01A24',
];

export const FOREST_PATH: readonly PathLevel[] = PATH_SPECS.map((spec, i) => ({
  ...spec,
  seed: PATH_SEEDS[i] ?? '',
}));

/** Tramos superados: número de tramo → mejor resultado. */
export type PathProgress = Readonly<
  Record<number, { readonly moves: number; readonly timeMs: number }>
>;

/** Un tramo se abre cuando el anterior está superado (el primero, siempre). */
export function isLevelOpen(progress: PathProgress, level: number): boolean {
  return level === 0 || (level > 0 && level - 1 in progress);
}

export function completePathLevel(
  progress: PathProgress,
  level: number,
  result: { moves: number; timeMs: number },
): PathProgress {
  const prev = progress[level];
  if (prev && prev.moves <= result.moves) return progress;
  return { ...progress, [level]: result };
}

export function parsePathProgress(value: unknown): PathProgress {
  const out: Record<number, { moves: number; timeMs: number }> = {};
  if (!isRecord(value)) return out;
  for (const [key, raw] of Object.entries(value)) {
    const level = Number(key);
    if (!Number.isInteger(level) || level < 0 || level >= PATH_SPECS.length) continue;
    if (!isRecord(raw)) continue;
    const { moves, timeMs } = raw;
    if (typeof moves !== 'number' || typeof timeMs !== 'number') continue;
    if (!Number.isFinite(moves) || !Number.isFinite(timeMs) || moves < 0 || timeMs < 0) continue;
    out[level] = { moves, timeMs };
  }
  return out;
}
