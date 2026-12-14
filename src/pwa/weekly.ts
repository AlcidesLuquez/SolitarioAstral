/**
 * Partidas por semana (v2), para el gráfico de victorias de las estadísticas. Semana = lunes a
 * domingo, por la fecha local de la partida. Funciones puras; se guarda en la clave `weekly`.
 */
import { isRecord } from './storage';

export interface WeekCount {
  readonly played: number;
  readonly won: number;
}

/** Lunes de la semana (`AAAA-MM-DD`) → juego → partidas. */
export type WeeklyLog = Readonly<Record<string, Readonly<Record<string, WeekCount>>>>;

/** Semanas que se guardan (un año). */
export const WEEKS_KEPT = 53;

function toDate(day: string): Date {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Lunes de la semana del día. */
export function weekStart(day: string): string {
  const date = toDate(day);
  const monday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - monday);
  return toDay(date);
}

export function recordWeek(log: WeeklyLog, day: string, variant: string, won: boolean): WeeklyLog {
  const week = weekStart(day);
  const prev = log[week]?.[variant] ?? { played: 0, won: 0 };
  const next: Record<string, Readonly<Record<string, WeekCount>>> = {
    ...log,
    [week]: { ...log[week], [variant]: { played: prev.played + 1, won: prev.won + (won ? 1 : 0) } },
  };
  // Solo el último año.
  const weeks = Object.keys(next).sort();
  for (const old of weeks.slice(0, Math.max(0, weeks.length - WEEKS_KEPT))) {
    Reflect.deleteProperty(next, old);
  }
  return next;
}

/** Las últimas `n` semanas (la más vieja primero), sumando todos los juegos. */
export function lastWeeks(
  log: WeeklyLog,
  today: string,
  n: number,
): { week: string; played: number; won: number }[] {
  const out: { week: string; played: number; won: number }[] = [];
  const current = toDate(weekStart(today));
  for (let i = n - 1; i >= 0; i--) {
    const date = new Date(current);
    date.setUTCDate(date.getUTCDate() - 7 * i);
    const week = toDay(date);
    let played = 0;
    let won = 0;
    for (const count of Object.values(log[week] ?? {})) {
      played += count.played;
      won += count.won;
    }
    out.push({ week, played, won });
  }
  return out;
}

/** El juego más jugado en el registro (desempata el de más victorias), o null sin datos. */
export function favoriteVariant(log: WeeklyLog): string | null {
  const totals = new Map<string, WeekCount>();
  for (const games of Object.values(log)) {
    for (const [variant, count] of Object.entries(games)) {
      const prev = totals.get(variant) ?? { played: 0, won: 0 };
      totals.set(variant, { played: prev.played + count.played, won: prev.won + count.won });
    }
  }
  let best: [string, WeekCount] | null = null;
  for (const entry of totals) {
    const [, c] = entry;
    if (
      !best ||
      c.played > best[1].played ||
      (c.played === best[1].played && c.won > best[1].won)
    ) {
      best = entry;
    }
  }
  return best?.[0] ?? null;
}

export function parseWeeklyLog(value: unknown): WeeklyLog {
  if (!isRecord(value)) return {};
  const out: Record<string, Record<string, WeekCount>> = {};
  for (const [week, games] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || !isRecord(games)) continue;
    const parsed: Record<string, WeekCount> = {};
    for (const [variant, raw] of Object.entries(games)) {
      if (!/^[a-z0-9-]{1,40}$/.test(variant) || !isRecord(raw)) continue;
      const { played, won } = raw;
      if (typeof played !== 'number' || typeof won !== 'number') continue;
      if (!Number.isInteger(played) || !Number.isInteger(won) || won < 0 || played < won) continue;
      parsed[variant] = { played, won };
    }
    if (Object.keys(parsed).length > 0) out[week] = parsed;
  }
  return out;
}
