/**
 * Progreso del jugador (v2): registro de las últimas partidas y logros desbloqueados.
 * Funciones puras; la fecha entra como parámetro (`AAAA-MM-DD`, hora local del dispositivo).
 */
import { isRecord } from './storage';

/** Una partida terminada (ganada) o abandonada después de jugar al menos una vez. */
export interface GameRecord {
  readonly variant: string;
  readonly options: unknown;
  readonly seed: string;
  /** Mano del modo práctica (verificada como ganable). */
  readonly practice: boolean;
  readonly won: boolean;
  readonly moves: number;
  readonly timeMs: number;
  readonly undos: number;
  readonly hints: number;
  /** Día en que terminó, `AAAA-MM-DD`. */
  readonly day: string;
}

export interface Progress {
  /** Partidas más recientes primero, hasta `JOURNAL_SIZE`. */
  readonly journal: readonly GameRecord[];
  /** Logro → día en que se desbloqueó. */
  readonly unlocked: Readonly<Record<string, string>>;
}

export const JOURNAL_SIZE = 30;

export const EMPTY_PROGRESS: Progress = { journal: [], unlocked: {} };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha local como `AAAA-MM-DD` (la usa la UI: el día del jugador, no el de UTC). */
export function localDay(date: Date): string {
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Agrega una partida al principio del registro y descarta las más viejas. */
export function addRecord(progress: Progress, record: GameRecord): Progress {
  return { ...progress, journal: [record, ...progress.journal].slice(0, JOURNAL_SIZE) };
}

/** Marca logros como desbloqueados; los que ya estaban conservan su fecha original. */
export function unlock(progress: Progress, ids: readonly string[], day: string): Progress {
  const fresh = ids.filter((id) => !(id in progress.unlocked));
  if (fresh.length === 0) return progress;
  const unlocked = { ...progress.unlocked };
  for (const id of fresh) unlocked[id] = day;
  return { ...progress, unlocked };
}

function nonNegative(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function parseRecord(value: unknown): GameRecord | null {
  if (!isRecord(value)) return null;
  const { variant, options, seed, practice, won, moves, timeMs, undos, hints, day } = value;
  const nums = [moves, timeMs, undos, hints].map(nonNegative);
  if (typeof variant !== 'string' || typeof seed !== 'string') return null;
  if (typeof day !== 'string' || !DAY.test(day)) return null;
  const [m, t, u, h] = nums;
  if (m == null || t == null || u == null || h == null) return null;
  return {
    variant,
    options,
    seed,
    practice: practice === true,
    won: won === true,
    moves: m,
    timeMs: t,
    undos: u,
    hints: h,
    day,
  };
}

/** Valida el progreso leído de almacenamiento; descarta lo mal formado. */
export function parseProgress(value: unknown): Progress {
  if (!isRecord(value)) return EMPTY_PROGRESS;
  const journal = Array.isArray(value['journal'])
    ? value['journal']
        .map(parseRecord)
        .filter((r): r is GameRecord => r !== null)
        .slice(0, JOURNAL_SIZE)
    : [];
  const unlocked: Record<string, string> = {};
  const rawUnlocked = value['unlocked'];
  if (isRecord(rawUnlocked)) {
    for (const [id, day] of Object.entries(rawUnlocked)) {
      if (typeof day === 'string' && DAY.test(day)) unlocked[id] = day;
    }
  }
  return { journal, unlocked };
}
