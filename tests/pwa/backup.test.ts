import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/pwa/achievements';
import {
  applyBackup,
  createBackup,
  parseBackup,
  parseBackupMeta,
  parseBackupText,
  planSnapshot,
  PRE_RESTORE,
  recoverFrom,
  shouldRemind,
  summarize,
  type Backup,
  type BackupSummary,
  type Snapshot,
} from '../../src/pwa/backup';
import { recoverDamaged, type SnapshotStore } from '../../src/pwa/snapshots';
import { EMPTY_STATS } from '../../src/pwa/stats';
import type { KeyValueStore } from '../../src/pwa/storage';

/** Almacén en memoria; `failOn` simula la cuota llena al escribir esa clave. */
function memoryStore(
  initial: Readonly<Record<string, unknown>> = {},
  failOn?: string,
): KeyValueStore & { readonly map: Map<string, unknown> } {
  const map = new Map(Object.entries(initial));
  return {
    map,
    read: (key) => map.get(key),
    write: (key, value) => {
      if (key === failOn) return false;
      map.set(key, value);
      return true;
    },
    remove: (key) => {
      map.delete(key);
    },
  };
}

const NOW = new Date('2026-12-15T12:00:00Z');
const stats = (played: number): object => ({ klondike: { ...EMPTY_STATS, played, won: 1 } });
const progress = { journal: [], unlocked: { [ACHIEVEMENTS[0]?.id ?? '']: '2026-12-01' } };
const game = { variant: 'spider', seed: 'SP1DER0000', options: {}, moves: [], cursor: 0 };

function backupWith(played: number, at = NOW): Backup {
  return createBackup(memoryStore({ stats: stats(played), progress }), at, false);
}

describe('archivo de copia', () => {
  it('guardar y restaurar en un dispositivo vacío devuelve lo mismo', () => {
    const source = memoryStore({ stats: stats(12), progress, game });
    const text = JSON.stringify(createBackup(source, NOW, true));
    const parsed = parseBackupText(text);
    if (typeof parsed === 'string') throw new Error(parsed);
    const target = memoryStore();
    expect(applyBackup(target, parsed)).toBe(true);
    expect(JSON.stringify(createBackup(target, NOW, true))).toBe(text);
    expect(target.map.get('game')).toMatchObject({ variant: 'spider' });
    expect(summarize(parsed)).toMatchObject({ played: 12, won: 1, achievements: 1 });
  });

  it('rechaza lo que no es una copia y avisa si es de un formato más nuevo', () => {
    const good = backupWith(1);
    for (const bad of ['', '{roto', 'null', '[]', '{}', '{"app":"otra"}']) {
      expect(parseBackupText(bad)).toBe('invalid');
    }
    expect(parseBackup({ ...good, data: {} })).toBe('invalid');
    expect(parseBackup({ ...good, createdAt: 'ayer' })).toBe('invalid');
    expect(parseBackup({ ...good, format: 99 })).toBe('newer');
  });

  it('un archivo alterado pasa por los validadores', () => {
    const parsed = parseBackup({
      ...backupWith(5),
      data: { stats: { klondike: { played: 'x' } }, progress: { unlocked: { a: 3 } } },
      game: { variant: 1 },
    });
    if (typeof parsed === 'string') throw new Error(parsed);
    expect(summarize(parsed)).toMatchObject({ played: 0, achievements: 0 });
    expect(parsed.game).toBeNull();
  });

  it('si falla una escritura, el progreso queda como estaba', () => {
    const before = { stats: stats(3), progress, game };
    const store = memoryStore(before, 'weekly');
    expect(applyBackup(store, backupWith(50))).toBe(false);
    expect(Object.fromEntries(store.map)).toEqual(before);
  });
});

describe('recuperación de datos dañados', () => {
  it('completa solo lo que falta o no se puede leer', () => {
    const store = memoryStore({ progress });
    const other = createBackup(memoryStore({ stats: stats(8) }), NOW, false);
    expect(recoverFrom(store, other)).toBe(true);
    expect(store.map.get('stats')).toEqual(stats(8));
    expect(store.map.get('progress')).toBe(progress); // sano: no se toca
  });

  it('usa la copia interna al abrir; sin copias, arranca como siempre', async () => {
    const snapshots = (list: readonly Snapshot[]): SnapshotStore => ({
      list: () => Promise.resolve(list),
      save: () => Promise.resolve(true),
      put: () => Promise.resolve(true),
    });
    expect(await recoverDamaged(memoryStore(), snapshots([]))).toBe(false);
    const store = memoryStore();
    const list = [{ id: '2026-12-15', backup: backupWith(9) }];
    expect(await recoverDamaged(store, snapshots(list))).toBe(true);
    expect(store.map.get('stats')).toEqual(stats(9));
  });
});

describe('copias internas', () => {
  const snap = (id: string, played = 1): Snapshot => ({
    id,
    backup: backupWith(played, new Date(`${id}T12:00:00Z`)),
  });

  it('una por día; si hoy se perdieron partidas, conserva la anterior', () => {
    const existing = [snap('2026-12-15', 20)];
    expect(planSnapshot(existing, '2026-12-15', backupWith(21)).put).toHaveLength(1);
    const plan = planSnapshot(existing, '2026-12-15', backupWith(1));
    expect(plan.put.map((s) => [s.id, summarize(s.backup).played])).toEqual([
      ['2026-12-15', 1],
      ['2026-12-15-previa', 20],
    ]);
    expect(plan.remove).toEqual([]);
  });

  it('quedan las 7 más nuevas y la última de cada mes; la previa a restaurar no se borra', () => {
    const existing = [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => snap(`2026-12-0${String(d)}`)),
      snap('2026-11-10'),
      snap('2026-11-28'),
      { ...snap('2026-10-01'), id: PRE_RESTORE },
    ];
    const { remove } = planSnapshot(existing, '2026-12-15', backupWith(2));
    expect([...remove].sort()).toEqual(['2026-11-10', '2026-12-01', '2026-12-02', '2026-12-03']);
  });
});

describe('recordatorio de copia', () => {
  const none = parseBackupMeta(undefined);
  const now = (played: number, constellations = 0): BackupSummary => ({
    played,
    won: 0,
    achievements: 0,
    constellations,
  });
  const daysAgo = (n: number): string => new Date(NOW.getTime() - n * 86_400_000).toISOString();

  it('sin copias, recién con 10 partidas', () => {
    expect(shouldRemind(none, now(9), NOW)).toBe(false);
    expect(shouldRemind(none, now(10), NOW)).toBe(true);
  });

  it('con una copia, pide dos semanas y 10 partidas nuevas', () => {
    const meta = { ...none, savedAt: daysAgo(14), played: 30 };
    expect(shouldRemind(meta, now(39), NOW)).toBe(false);
    expect(shouldRemind(meta, now(40), NOW)).toBe(true);
    expect(shouldRemind({ ...meta, savedAt: daysAgo(13) }, now(40), NOW)).toBe(false);
  });

  it('una constelación nueva lo adelanta, y "Ahora no" lo calla una semana', () => {
    const meta = { ...none, savedAt: daysAgo(1), played: 5 };
    expect(shouldRemind(meta, now(6, 1), NOW)).toBe(true);
    expect(shouldRemind({ ...meta, dismissedAt: daysAgo(6) }, now(6, 1), NOW)).toBe(false);
    expect(shouldRemind({ ...meta, dismissedAt: daysAgo(7) }, now(6, 1), NOW)).toBe(true);
  });

  it('datos inválidos se leen como "nunca"', () => {
    expect(parseBackupMeta({ savedAt: 'x', played: -1, dismissedAt: 4 })).toEqual(none);
  });
});
