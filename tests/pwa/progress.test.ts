import { describe, expect, it } from 'vitest';
import {
  addRecord,
  EMPTY_PROGRESS,
  JOURNAL_SIZE,
  localDay,
  parseProgress,
  unlock,
  type GameRecord,
} from '../../src/pwa/progress';

const record = (over: Partial<GameRecord> = {}): GameRecord => ({
  variant: 'klondike',
  options: { draw: 1 },
  seed: 'ABCDE12345',
  practice: false,
  won: true,
  moves: 100,
  timeMs: 200_000,
  undos: 0,
  hints: 0,
  day: '2026-12-14',
  ...over,
});

describe('progreso', () => {
  it('el registro guarda lo más nuevo primero y se limita', () => {
    let p = EMPTY_PROGRESS;
    for (let i = 0; i < JOURNAL_SIZE + 5; i++) p = addRecord(p, record({ moves: i }));
    expect(p.journal).toHaveLength(JOURNAL_SIZE);
    expect(p.journal[0]?.moves).toBe(JOURNAL_SIZE + 4);
  });

  it('desbloquear conserva la fecha original', () => {
    const p1 = unlock(EMPTY_PROGRESS, ['a'], '2026-01-01');
    const p2 = unlock(p1, ['a', 'b'], '2026-02-02');
    expect(p2.unlocked).toEqual({ a: '2026-01-01', b: '2026-02-02' });
    expect(unlock(p2, ['a'], '2026-03-03')).toBe(p2);
  });

  it('día local en formato AAAA-MM-DD', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('parsea descartando registros y fechas inválidas', () => {
    const parsed = parseProgress({
      journal: [record(), { ...record(), moves: -1 }, { ...record(), day: 'ayer' }, 'roto'],
      unlocked: { ok: '2026-12-14', mal: 'hoy', otro: 3 },
    });
    expect(parsed.journal).toEqual([record()]);
    expect(parsed.unlocked).toEqual({ ok: '2026-12-14' });
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS);
    expect(parseProgress({ journal: 'x', unlocked: [] })).toEqual(EMPTY_PROGRESS);
  });
});
