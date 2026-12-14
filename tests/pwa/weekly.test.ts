import { describe, expect, it } from 'vitest';
import {
  favoriteVariant,
  lastWeeks,
  parseWeeklyLog,
  recordWeek,
  weekStart,
  WEEKS_KEPT,
  type WeeklyLog,
} from '../../src/pwa/weekly';

describe('partidas por semana', () => {
  it('la semana empieza el lunes', () => {
    expect(weekStart('2026-12-14')).toBe('2026-12-14'); // lunes
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // domingo
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
  });

  it('suma por semana y juego; últimas semanas en orden', () => {
    let log: WeeklyLog = {};
    log = recordWeek(log, '2026-12-14', 'klondike', true);
    log = recordWeek(log, '2026-12-16', 'klondike', false);
    log = recordWeek(log, '2026-12-08', 'spider', true);
    expect(log['2026-12-14']?.['klondike']).toEqual({ played: 2, won: 1 });
    expect(lastWeeks(log, '2026-12-17', 3)).toEqual([
      { week: '2026-11-30', played: 0, won: 0 },
      { week: '2026-12-07', played: 1, won: 1 },
      { week: '2026-12-14', played: 2, won: 1 },
    ]);
    expect(favoriteVariant(log)).toBe('klondike');
    expect(favoriteVariant({})).toBeNull();
  });

  it('guarda solo el último año', () => {
    let log: WeeklyLog = {};
    for (let i = 0; i < WEEKS_KEPT + 5; i++) {
      const d = new Date(Date.UTC(2025, 0, 6 + 7 * i));
      log = recordWeek(log, d.toISOString().slice(0, 10), 'freecell', true);
    }
    expect(Object.keys(log)).toHaveLength(WEEKS_KEPT);
  });

  it('parsea descartando basura', () => {
    expect(
      parseWeeklyLog({
        '2026-12-14': { klondike: { played: 3, won: 1 }, spider: { played: 1, won: 2 } },
        x: {},
      }),
    ).toEqual({ '2026-12-14': { klondike: { played: 3, won: 1 } } });
  });
});
