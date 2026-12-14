import { describe, expect, it } from 'vitest';
import {
  EMPTY_STATS,
  formatDuration,
  parseStatsTable,
  recordLoss,
  recordPlayed,
  recordWin,
  addPlayTime,
  splitPlayTime,
  statsKey,
  summarizeStats,
} from '../../src/pwa/stats';

describe('estadísticas', () => {
  it('jugadas, victorias, rachas y mejores marcas', () => {
    let s = recordWin(recordPlayed(EMPTY_STATS), 90_000, 120);
    s = recordWin(recordPlayed(s), 60_000, 140);
    expect(s).toEqual({
      played: 2,
      won: 2,
      streak: 2,
      bestStreak: 2,
      bestTimeMs: 60_000,
      bestMoves: 120,
      playTimeMs: 0,
    });
    s = recordLoss(recordPlayed(s));
    expect(s).toMatchObject({ played: 3, won: 2, streak: 0, bestStreak: 2 });
    s = recordWin(recordPlayed(s), 100_000, 200);
    expect(s).toMatchObject({ streak: 1, bestStreak: 2, bestTimeMs: 60_000, bestMoves: 120 });
  });

  it('la clave no depende del orden de las opciones', () => {
    expect(statsKey('klondike', { draw: 3, redeals: 'unlimited' })).toBe(
      statsKey('klondike', { redeals: 'unlimited', draw: 3 }),
    );
    expect(statsKey('klondike', { draw: 3 })).not.toBe(statsKey('klondike', { draw: 1 }));
    expect(statsKey('spider', null)).toBe('spider');
  });

  it('las partidas de práctica tienen su propia clave', () => {
    expect(statsKey('freecell', { freeCells: 4 }, true)).not.toBe(
      statsKey('freecell', { freeCells: 4 }),
    );
    expect(statsKey('spider', null, true)).toBe('spider|practice');
  });

  it('parsea tablas guardadas descartando basura', () => {
    const table = parseStatsTable({
      a: { played: 3, won: 1, streak: -2, bestStreak: 'x', bestTimeMs: 5, bestMoves: null },
      b: 'roto',
    });
    expect(table).toEqual({
      a: {
        played: 3,
        won: 1,
        streak: 0,
        bestStreak: 0,
        bestTimeMs: 5,
        bestMoves: null,
        playTimeMs: 0,
      },
    });
    expect(parseStatsTable([])).toEqual({});
  });

  it('formatea duraciones', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65_400)).toBe('1:05');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
  });

  it('el resumen junta las opciones de cada juego y separa la práctica', () => {
    const won = (time: number, moves: number) => recordWin(recordPlayed(EMPTY_STATS), time, moves);
    const table = {
      [statsKey('klondike', { draw: 1 })]: addPlayTime(won(90_000, 120), 90_000),
      [statsKey('klondike', { draw: 3 })]: addPlayTime(
        recordLoss(recordPlayed(won(60_000, 150))),
        200_000,
      ),
      [statsKey('klondike', { draw: 1 }, true)]: won(30_000, 100),
      [statsKey('freecell', null)]: EMPTY_STATS,
      [statsKey('otro', null)]: won(1, 1),
    };
    expect(summarizeStats(table, ['klondike', 'spider', 'freecell'])).toEqual([
      {
        variant: 'klondike',
        practice: false,
        played: 3,
        won: 2,
        bestStreak: 1,
        bestTimeMs: 60_000,
        bestMoves: 120,
        playTimeMs: 290_000,
      },
      {
        variant: 'klondike',
        practice: true,
        played: 1,
        won: 1,
        bestStreak: 1,
        bestTimeMs: 30_000,
        bestMoves: 100,
        playTimeMs: 0,
      },
    ]);
  });

  it('tiempo jugado: se acumula y se muestra en horas y minutos', () => {
    expect(addPlayTime(EMPTY_STATS, 1500.4).playTimeMs).toBe(1500);
    expect(addPlayTime(EMPTY_STATS, -5)).toBe(EMPTY_STATS);
    expect(splitPlayTime(59_999)).toEqual({ hours: 0, minutes: 0 });
    expect(splitPlayTime(3 * 3_600_000 + 25 * 60_000 + 30_000)).toEqual({ hours: 3, minutes: 25 });
    expect(parseStatsTable({ a: { playTimeMs: 'x' } })['a']?.playTimeMs).toBe(0);
  });
});
