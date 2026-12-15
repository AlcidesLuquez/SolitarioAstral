/**
 * Copias de seguridad del progreso: formato del archivo, validación, recuperación de datos
 * dañados, qué copias internas se conservan y cuándo conviene recordar guardar una. Todo puro
 * (la hora entra como parámetro); IndexedDB está en `snapshots.ts` y el archivo en `backup-file.ts`.
 */
import { constellationProgress } from './achievements';
import { parseDailyLog } from './daily';
import { parsePathProgress } from './forest-path';
import { parseProgress } from './progress';
import { parseRecords } from './records';
import { parseSavedGame } from './saved-game';
import { parseSettings } from './settings';
import { parseStatsTable } from './stats';
import { isRecord, type KeyValueStore } from './storage';
import { parseWeeklyLog } from './weekly';

const BACKUP_APP = 'cartas-con-diana';
const BACKUP_FORMAT = 1;
/** Un archivo real pesa decenas de KB; más que esto no es una copia nuestra. */
export const MAX_BACKUP_BYTES = 5_000_000;

/** Cada clave con su validador: lo que entra de un archivo pasa siempre por acá. */
const PARSERS = {
  settings: parseSettings,
  stats: parseStatsTable,
  progress: parseProgress,
  daily: parseDailyLog,
  records: parseRecords,
  path: parsePathProgress,
  weekly: parseWeeklyLog,
} as const;
type BackupKey = keyof typeof PARSERS;
type BackupData = { readonly [K in BackupKey]: ReturnType<(typeof PARSERS)[K]> };
const KEYS = Object.keys(PARSERS) as BackupKey[]; // las claves son las del literal de arriba
const KEY_GAME = 'game';

export interface Backup {
  readonly app: typeof BACKUP_APP;
  readonly format: number;
  /** Momento de la copia, ISO 8601. */
  readonly createdAt: string;
  readonly data: BackupData;
  /** Partida en curso; null si no había (las copias internas nunca la llevan). */
  readonly game: unknown;
}

function parseData(read: (key: BackupKey) => unknown): BackupData {
  return {
    settings: PARSERS.settings(read('settings')),
    stats: PARSERS.stats(read('stats')),
    progress: PARSERS.progress(read('progress')),
    daily: PARSERS.daily(read('daily')),
    records: PARSERS.records(read('records')),
    path: PARSERS.path(read('path')),
    weekly: PARSERS.weekly(read('weekly')),
  };
}

/** Copia de lo guardado. Incluye todas las claves, aunque estén vacías. */
export function createBackup(store: KeyValueStore, now: Date, withGame: boolean): Backup {
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    createdAt: now.toISOString(),
    data: parseData((key) => store.read(key)),
    game: withGame ? parseSavedGame(store.read(KEY_GAME)) : null,
  };
}

/** Valida la forma de una copia; `newer` si la hizo una versión con otro formato. */
export function parseBackup(value: unknown): Backup | 'invalid' | 'newer' {
  if (!isRecord(value) || value['app'] !== BACKUP_APP) return 'invalid';
  const { format, createdAt, data, game } = value;
  if (typeof format !== 'number' || !Number.isInteger(format) || format < 1) return 'invalid';
  if (format > BACKUP_FORMAT) return 'newer';
  if (typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) return 'invalid';
  // Sin estadísticas ni progreso no es una copia: restaurarla solo borraría lo que hay.
  if (!isRecord(data) || !isRecord(data['stats']) || !isRecord(data['progress'])) return 'invalid';
  return {
    app: BACKUP_APP,
    format,
    createdAt,
    data: parseData((key) => data[key]),
    game: parseSavedGame(game),
  };
}

export function parseBackupText(text: string): Backup | 'invalid' | 'newer' {
  if (text.length > MAX_BACKUP_BYTES) return 'invalid';
  try {
    // `__proto__` nunca es una clave nuestra: se descarta.
    const value: unknown = JSON.parse(text, (key, v: unknown) =>
      key === '__proto__' ? undefined : v,
    );
    return parseBackup(value);
  } catch {
    return 'invalid';
  }
}

/** Escribe la copia completa; si algo falla (cuota llena), deja todo como estaba. */
export function applyBackup(store: KeyValueStore, backup: Backup): boolean {
  const before = new Map<string, unknown>([...KEYS, KEY_GAME].map((k) => [k, store.read(k)]));
  const put = (key: string, value: unknown): boolean => {
    if (value !== undefined) return store.write(key, value);
    store.remove(key);
    return true;
  };
  const ok =
    KEYS.every((key) => put(key, backup.data[key])) && put(KEY_GAME, backup.game ?? undefined);
  if (!ok) for (const [key, value] of before) put(key, value);
  return ok;
}

/** Claves que faltan o no se pueden leer (JSON roto o de otro tipo). */
export function unreadableKeys(store: KeyValueStore): readonly BackupKey[] {
  return KEYS.filter((key) => !isRecord(store.read(key)));
}

/**
 * Completa con una copia interna las claves que faltan o están dañadas; las sanas no se tocan.
 * Devuelve true si recuperó estadísticas o logros (lo que el jugador notaría).
 */
export function recoverFrom(store: KeyValueStore, backup: Backup): boolean {
  const lost = unreadableKeys(store);
  for (const key of lost) store.write(key, backup.data[key]);
  const { played, achievements } = summarize(backup);
  return (lost.includes('stats') && played > 0) || (lost.includes('progress') && achievements > 0);
}

export interface BackupSummary {
  readonly played: number;
  readonly won: number;
  readonly achievements: number;
  readonly constellations: number;
}

export function summarize(backup: Backup): BackupSummary {
  const stats = Object.values(backup.data.stats);
  const unlocked = backup.data.progress.unlocked;
  return {
    played: stats.reduce((sum, s) => sum + s.played, 0),
    won: stats.reduce((sum, s) => sum + s.won, 0),
    achievements: Object.keys(unlocked).length,
    constellations: constellationProgress(unlocked).filter((c) => c.complete).length,
  };
}

/* ---------------- Copias internas ---------------- */

export interface Snapshot {
  /** Día (`AAAA-MM-DD`), día con `-previa`, o `PRE_RESTORE`. */
  readonly id: string;
  readonly backup: Backup;
}

/** Lo que había justo antes de restaurar otra copia, para poder arrepentirse. */
export const PRE_RESTORE = 'antes-de-restaurar';
const RECENT_SNAPSHOTS = 7;
const MONTHLY_SNAPSHOTS = 6;

export function newestFirst(snapshots: readonly Snapshot[]): readonly Snapshot[] {
  return [...snapshots].sort(
    (a, b) => Date.parse(b.backup.createdAt) - Date.parse(a.backup.createdAt),
  );
}

/**
 * Qué guardar y qué borrar al sumar la copia de hoy. Hay una por día, y si la nueva tiene menos
 * partidas que la de hoy (se perdieron datos), la anterior se conserva aparte. Quedan las 7 más
 * nuevas y la última de cada uno de los últimos 6 meses con copias.
 */
export function planSnapshot(
  existing: readonly Snapshot[],
  day: string,
  backup: Backup,
): { readonly put: readonly Snapshot[]; readonly remove: readonly string[] } {
  const put: Snapshot[] = [{ id: day, backup }];
  const today = existing.find((s) => s.id === day);
  if (today && summarize(today.backup).played > summarize(backup).played) {
    const id = `${day}-previa`;
    const previous = existing.find((s) => s.id === id);
    if (!previous || summarize(previous.backup).played <= summarize(today.backup).played) {
      put.push({ id, backup: today.backup });
    }
  }
  const ids = new Set(put.map((s) => s.id));
  const all = newestFirst([...put, ...existing.filter((s) => !ids.has(s.id))]).filter(
    (s) => s.id !== PRE_RESTORE,
  );
  const months = new Map<string, string>();
  for (const s of all) {
    const month = s.id.slice(0, 7);
    if (!months.has(month) && months.size < MONTHLY_SNAPSHOTS) months.set(month, s.id);
  }
  const keep = new Set([...all.slice(0, RECENT_SNAPSHOTS).map((s) => s.id), ...months.values()]);
  return { put, remove: all.map((s) => s.id).filter((id) => !keep.has(id)) };
}

/* ---------------- Recordatorio ---------------- */

/** Cuándo se guardó el último archivo, y cuánto progreso tenía. */
export interface BackupMeta {
  readonly savedAt: string | null;
  readonly played: number;
  readonly constellations: number;
  /** Última vez que se cerró el recordatorio sin guardar, ISO 8601. */
  readonly dismissedAt: string | null;
}

export const KEY_BACKUP_META = 'backup';
const DAY_MS = 86_400_000;
const REMIND_AFTER_DAYS = 14;
const REMIND_AFTER_GAMES = 10;
const DISMISS_DAYS = 7;

export function parseBackupMeta(value: unknown): BackupMeta {
  const v = isRecord(value) ? value : {};
  const date = (d: unknown): string | null =>
    typeof d === 'string' && !Number.isNaN(Date.parse(d)) ? d : null;
  const count = (n: unknown): number =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : 0;
  return {
    savedAt: date(v['savedAt']),
    played: count(v['played']),
    constellations: count(v['constellations']),
    dismissedAt: date(v['dismissedAt']),
  };
}

/** Días completos desde un momento (en valor absoluto: el reloj pudo cambiarse). */
export function daysSince(iso: string, now: Date): number {
  return Math.floor(Math.abs(now.getTime() - Date.parse(iso)) / DAY_MS);
}

/**
 * Recordar guardar una copia: con 10 partidas nuevas y dos semanas desde la última (o ninguna
 * copia todavía), o al completar una constelación. "Ahora no" lo calla por una semana.
 */
export function shouldRemind(meta: BackupMeta, current: BackupSummary, now: Date): boolean {
  if (meta.dismissedAt !== null && daysSince(meta.dismissedAt, now) < DISMISS_DAYS) return false;
  if (current.constellations > meta.constellations) return true;
  if (current.played - meta.played < REMIND_AFTER_GAMES) return false;
  return meta.savedAt === null || daysSince(meta.savedAt, now) >= REMIND_AFTER_DAYS;
}
