import { isRecord } from './storage';

/** Estadísticas de una combinación variante + opciones. */
export interface Stats {
  readonly played: number;
  readonly won: number;
  readonly streak: number;
  readonly bestStreak: number;
  /** Mejor tiempo de una victoria, en milisegundos (null si no hay victorias). */
  readonly bestTimeMs: number | null;
  readonly bestMoves: number | null;
}

export const EMPTY_STATS: Stats = {
  played: 0,
  won: 0,
  streak: 0,
  bestStreak: 0,
  bestTimeMs: null,
  bestMoves: null,
};

export type StatsTable = Readonly<Record<string, Stats>>;

/** Clave estable: las opciones se ordenan por nombre para que el orden no cambie la clave. */
export function statsKey(variant: string, options: unknown, practice = false): string {
  const parts = isRecord(options)
    ? Object.keys(options)
        .sort()
        .map((key) => `${key}=${JSON.stringify(options[key])}`)
    : [];
  // Las partidas de práctica (manos verificadas) no se mezclan con las aleatorias.
  if (practice) parts.push('practice');
  return [variant, ...parts].join('|');
}

/** Primera jugada de una partida: suma una jugada. */
export function recordPlayed(stats: Stats): Stats {
  return { ...stats, played: stats.played + 1 };
}

/** Partida abandonada (empezar otra sin ganar): corta la racha. */
export function recordLoss(stats: Stats): Stats {
  return { ...stats, streak: 0 };
}

export function recordWin(stats: Stats, timeMs: number, moves: number): Stats {
  const streak = stats.streak + 1;
  return {
    ...stats,
    won: stats.won + 1,
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    bestTimeMs: stats.bestTimeMs === null ? timeMs : Math.min(stats.bestTimeMs, timeMs),
    bestMoves: stats.bestMoves === null ? moves : Math.min(stats.bestMoves, moves),
  };
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;
}

function best(value: unknown): number | null {
  return typeof value === 'number' && value >= 0 ? value : null;
}

/** Valida la tabla leída de almacenamiento; descarta entradas mal formadas. */
export function parseStatsTable(value: unknown): StatsTable {
  if (!isRecord(value)) return {};
  const table: Record<string, Stats> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!isRecord(raw)) continue;
    table[key] = {
      played: count(raw['played']),
      won: count(raw['won']),
      streak: count(raw['streak']),
      bestStreak: count(raw['bestStreak']),
      bestTimeMs: best(raw['bestTimeMs']),
      bestMoves: best(raw['bestMoves']),
    };
  }
  return table;
}

/** Formato m:ss (o h:mm:ss) para mostrar tiempos. */
export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${String(h)}:${String(m).padStart(2, '0')}:${s}` : `${String(m)}:${s}`;
}
