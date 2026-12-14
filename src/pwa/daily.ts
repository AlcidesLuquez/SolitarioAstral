/**
 * Mano del día: la misma semilla para todos, sacada de la fecha (sin servidor), y el registro
 * de las manos del día jugadas. Funciones puras.
 */
import { createRng, seedFromBytes } from '../engine';
import { isRecord } from './storage';

/** Semilla de la mano del día para un juego: depende solo del día y del juego. */
export function dailySeed(day: string, variant: string): string {
  const rng = createRng(day, `daily:${variant}`);
  const bytes = new Uint8Array(8);
  for (let i = 0; i < bytes.length; i += 4) {
    const n = rng.nextUint32();
    bytes[i] = n >>> 24;
    bytes[i + 1] = (n >>> 16) & 0xff;
    bytes[i + 2] = (n >>> 8) & 0xff;
    bytes[i + 3] = n & 0xff;
  }
  return seedFromBytes(bytes);
}

/** Clave del registro para la mano especial de luna llena o nueva. */
export const MOON_HAND_KEY = 'moon';

/**
 * Mano especial de los días de luna llena y nueva: un poco más difícil que las de siempre.
 * Luna llena: Klondike de a 3. Luna nueva: Spider de 2 palos.
 */
export const MOON_HANDS: Readonly<Record<'full' | 'new', { variant: string; options: unknown }>> = {
  full: { variant: 'klondike', options: { draw: 3, redeals: 'unlimited' } },
  new: { variant: 'spider', options: { suits: 2, allowDealWithEmpty: false } },
};

export interface DailyResult {
  readonly won: boolean;
  readonly moves: number;
  readonly timeMs: number;
}

/** Día (`AAAA-MM-DD`) → juego → resultado. */
export type DailyLog = Readonly<Record<string, Readonly<Record<string, DailyResult>>>>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Guarda el resultado de una mano del día. Una victoria no se pisa con un abandono posterior;
 * entre dos victorias queda la de menos movimientos.
 */
export function recordDaily(
  log: DailyLog,
  day: string,
  variant: string,
  result: DailyResult,
): DailyLog {
  const prev = log[day]?.[variant];
  let next = result;
  if (prev?.won && (!result.won || prev.moves <= result.moves)) next = prev;
  return { ...log, [day]: { ...log[day], [variant]: next } };
}

function shiftDay(day: string, delta: number): string {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + delta));
  return date.toISOString().slice(0, 10);
}

/** Días con al menos una mano del día jugada. */
function playedDays(log: DailyLog): Set<string> {
  return new Set(Object.keys(log).filter((day) => Object.keys(log[day] ?? {}).length > 0));
}

/**
 * Racha actual: días seguidos con una mano del día jugada, terminando hoy (o ayer, si hoy
 * todavía no se jugó: la racha sigue viva hasta que termine el día).
 */
export function currentStreak(log: DailyLog, today: string): number {
  const days = playedDays(log);
  let day = days.has(today) ? today : shiftDay(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day = shiftDay(day, -1);
  }
  return streak;
}

/** La racha más larga de la historia. */
export function longestStreak(log: DailyLog): number {
  const days = [...playedDays(log)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of days) {
    run = prev !== null && shiftDay(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

function nonNegative(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Valida el registro leído de almacenamiento; descarta lo mal formado. */
export function parseDailyLog(value: unknown): DailyLog {
  if (!isRecord(value)) return {};
  const log: Record<string, Record<string, DailyResult>> = {};
  for (const [day, games] of Object.entries(value)) {
    if (!DAY.test(day) || !isRecord(games)) continue;
    const parsed: Record<string, DailyResult> = {};
    for (const [variant, raw] of Object.entries(games)) {
      if (!isRecord(raw)) continue;
      const moves = nonNegative(raw['moves']);
      const timeMs = nonNegative(raw['timeMs']);
      if (moves === null || timeMs === null) continue;
      parsed[variant] = { won: raw['won'] === true, moves, timeMs };
    }
    if (Object.keys(parsed).length > 0) log[day] = parsed;
  }
  return log;
}
