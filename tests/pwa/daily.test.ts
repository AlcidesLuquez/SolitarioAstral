import { describe, expect, it } from 'vitest';
import { parseSeed } from '../../src/engine';
import {
  currentStreak,
  dailySeed,
  longestStreak,
  parseDailyLog,
  recordDaily,
  type DailyLog,
} from '../../src/pwa/daily';

const played = { won: false, moves: 10, timeMs: 1000 };
const won = (moves: number) => ({ won: true, moves, timeMs: 1000 });

describe('mano del día', () => {
  it('la semilla depende solo del día y del juego, y es válida', () => {
    const a = dailySeed('2026-12-14', 'klondike');
    expect(parseSeed(a)).toBe(a);
    expect(dailySeed('2026-12-14', 'klondike')).toBe(a);
    expect(dailySeed('2026-12-15', 'klondike')).not.toBe(a);
    expect(dailySeed('2026-12-14', 'spider')).not.toBe(a);
  });

  it('una victoria no se pisa; entre victorias queda la mejor', () => {
    let log: DailyLog = {};
    log = recordDaily(log, '2026-12-14', 'klondike', won(120));
    log = recordDaily(log, '2026-12-14', 'klondike', played);
    expect(log['2026-12-14']?.['klondike']).toEqual(won(120));
    log = recordDaily(log, '2026-12-14', 'klondike', won(100));
    expect(log['2026-12-14']?.['klondike']?.moves).toBe(100);
    log = recordDaily(log, '2026-12-14', 'klondike', won(130));
    expect(log['2026-12-14']?.['klondike']?.moves).toBe(100);
  });

  it('rachas: la actual sigue viva hasta que termina el día', () => {
    let log: DailyLog = {};
    for (const day of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']) {
      log = recordDaily(log, day, 'freecell', played);
    }
    log = recordDaily(log, '2026-12-01', 'spider', played);
    expect(currentStreak(log, '2026-12-13')).toBe(4);
    expect(currentStreak(log, '2026-12-14')).toBe(4);
    expect(currentStreak(log, '2026-12-15')).toBe(0);
    expect(longestStreak(log)).toBe(4);
    // Cruza de mes y de año.
    let edge: DailyLog = {};
    for (const day of ['2026-12-30', '2026-12-31', '2027-01-01']) {
      edge = recordDaily(edge, day, 'klondike', played);
    }
    expect(longestStreak(edge)).toBe(3);
  });

  it('parsea descartando basura', () => {
    expect(
      parseDailyLog({
        '2026-12-14': { klondike: won(90), spider: { won: true, moves: -1, timeMs: 3 } },
        ayer: { klondike: won(1) },
        '2026-12-13': 'x',
      }),
    ).toEqual({ '2026-12-14': { klondike: won(90) } });
  });
});
