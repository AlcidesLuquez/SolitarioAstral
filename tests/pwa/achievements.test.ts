import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  completedBy,
  CONSTELLATIONS,
  constellationProgress,
  evaluateAchievements,
  type AchievementContext,
} from '../../src/pwa/achievements';
import type { GameRecord } from '../../src/pwa/progress';
import {
  addPlayTime,
  EMPTY_STATS,
  recordLoss,
  recordPlayed,
  recordWin,
  statsKey,
  type StatsTable,
} from '../../src/pwa/stats';

const record = (over: Partial<GameRecord> = {}): GameRecord => ({
  variant: 'klondike',
  options: { draw: 1, redeals: 'unlimited' },
  seed: 'ABCDE12345',
  practice: false,
  won: true,
  moves: 120,
  timeMs: 300_000,
  undos: 2,
  hints: 1,
  day: '2026-12-14',
  ...over,
});

function wins(n: number): typeof EMPTY_STATS {
  let s = EMPTY_STATS;
  for (let i = 0; i < n; i++) s = recordWin(recordPlayed(s), 1000, 100);
  return s;
}

const ctx = (over: Partial<AchievementContext> = {}): AchievementContext => ({
  record: null,
  stats: {},
  journal: [],
  live: null,
  daily: {},
  ...over,
});

const evaluate = (c: AchievementContext): readonly string[] => evaluateAchievements(c, {});

describe('logros', () => {
  it('ids únicos y constelaciones válidas, con al menos 3 logros cada una', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of CONSTELLATIONS) {
      expect(ACHIEVEMENTS.filter((a) => a.constellation === c).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('sin progreso no se desbloquea nada', () => {
    expect(evaluate(ctx())).toEqual([]);
  });

  it('acumulativos desde las estadísticas (también sin partida)', () => {
    const stats: StatsTable = {
      [statsKey('klondike', { draw: 1 })]: wins(7),
      [statsKey('spider', { suits: 1 })]: addPlayTime(wins(3), 3_600_000),
      [statsKey('freecell', { freeCells: 4 }, true)]: wins(1),
    };
    const got = evaluate(ctx({ stats }));
    expect(got).toEqual(
      expect.arrayContaining([
        'first-win',
        'first-klondike',
        'first-spider',
        'first-freecell',
        'first-practice',
        'wins-10',
        'streak-3',
        'streak-7',
        'time-1h',
      ]),
    );
    expect(got).not.toContain('wins-50');
    expect(got).not.toContain('practice-all');
    expect(got).not.toContain('time-10h');
  });

  it('los ya desbloqueados no se repiten', () => {
    const stats = { [statsKey('klondike', null)]: wins(1) };
    expect(evaluateAchievements(ctx({ stats }), { 'first-win': '2026-01-01' })).not.toContain(
      'first-win',
    );
  });

  it('destreza según la partida ganada', () => {
    const won = (over: Partial<GameRecord>) => evaluate(ctx({ record: record(over) }));
    expect(won({ undos: 0 })).toContain('no-undo');
    expect(won({ hints: 0 })).toContain('no-hint');
    expect(won({ undos: 0, hints: 0 })).toContain('pure');
    expect(won({ undos: 0, hints: 0, practice: true })).not.toContain('pure');
    expect(won({ options: { draw: 3 } })).toContain('klondike-draw3');
    expect(won({ timeMs: 179_000 })).toContain('klondike-swift');
    expect(won({ timeMs: 180_000 })).not.toContain('klondike-swift');
    expect(won({ variant: 'spider', options: { suits: 2 } })).toContain('spider-2');
    expect(won({ variant: 'spider', options: { suits: 4 } })).toContain('spider-4');
    expect(won({ variant: 'freecell', options: { freeCells: 0 }, moves: 90 })).toEqual(
      expect.arrayContaining(['freecell-0', 'freecell-frugal']),
    );
    expect(won({ variant: 'freecell', moves: 91 })).not.toContain('freecell-frugal');
    expect(won({ undos: 20 })).toContain('patience');
    expect(won({ timeMs: 30 * 60_000 })).toContain('marathon');
  });

  it('una partida abandonada no da logros de destreza', () => {
    expect(evaluate(ctx({ record: record({ won: false, undos: 0, hints: 0 }) }))).toEqual([]);
  });

  it('los tres juegos ganados el mismo día', () => {
    const today = [
      record({ variant: 'freecell' }),
      record({ variant: 'spider' }),
      record({ variant: 'klondike', day: '2026-12-13' }),
    ];
    const last = record({ variant: 'klondike' });
    expect(evaluate(ctx({ record: last, journal: [last, ...today] }))).toContain('three-in-a-day');
    expect(evaluate(ctx({ record: last, journal: [last, ...today.slice(1)] }))).not.toContain(
      'three-in-a-day',
    );
  });

  it('práctica en los tres juegos', () => {
    const stats: StatsTable = Object.fromEntries(
      ['klondike', 'spider', 'freecell'].map((v) => [statsKey(v, null, true), wins(1)]),
    );
    expect(evaluate(ctx({ stats }))).toContain('practice-all');
  });
});

describe('constelaciones', () => {
  it('cuenta estrellas y detecta la que se completa con los logros nuevos', () => {
    const seed = ACHIEVEMENTS.filter((a) => a.constellation === 'seed').map((a) => a.id);
    const almost = Object.fromEntries(seed.slice(1).map((id) => [id, '2026-12-01']));
    const progress = constellationProgress(almost);
    expect(progress.find((c) => c.id === 'seed')).toMatchObject({
      got: seed.length - 1,
      complete: false,
    });
    const first = seed[0] ?? '';
    const all = { ...almost, [first]: '2026-12-14' };
    expect(completedBy([first], all)).toEqual(['seed']);
    // Completa de antes: los logros nuevos de otra constelación no la "vuelven a completar".
    expect(completedBy(['wins-10'], { ...all, 'wins-10': '2026-12-14' })).toEqual([]);
  });
});

describe('El Corazón de Diana', () => {
  const heart = ACHIEVEMENTS.filter((a) => a.constellation === 'heart').map((a) => a.id);

  it('es la primera constelación', () => {
    expect(CONSTELLATIONS[0]).toBe('heart');
  });

  it('se completa con una primera hora de juego normal', () => {
    // 5 partidas en dos juegos, 3 ganadas, 20 minutos, una pista y un deshacer.
    const klondike = recordLoss(recordPlayed(wins(3)));
    const stats: StatsTable = {
      [statsKey('klondike', { draw: 1 })]: addPlayTime(recordPlayed(klondike), 15 * 60_000),
      [statsKey('spider', { suits: 1 })]: addPlayTime(recordPlayed(EMPTY_STATS), 5 * 60_000),
    };
    const got = evaluate(ctx({ stats, live: { undos: 1, hints: 1 } }));
    expect(got).toEqual(expect.arrayContaining(heart));
    // Y para entonces ninguna otra constelación está completa.
    const unlocked = Object.fromEntries(got.map((id) => [id, '2026-12-14']));
    const done = constellationProgress(unlocked).filter((c) => c.complete);
    expect(done.map((c) => c.id)).toEqual(['heart']);
  });

  it('deshacer y pistas cuentan en la partida en curso o en el registro', () => {
    expect(evaluate(ctx({ live: { undos: 1, hints: 0 } }))).toContain('heart-undo');
    expect(evaluate(ctx({ live: { undos: 0, hints: 1 } }))).toContain('heart-hint');
    expect(evaluate(ctx({ journal: [record({ won: false, hints: 2 })] }))).toContain('heart-hint');
    expect(evaluate(ctx({ live: { undos: 0, hints: 0 } }))).not.toContain('heart-undo');
  });
});

describe('La Luna (mano del día)', () => {
  it('primera mano, rachas y lunas especiales', () => {
    const played = { won: false, moves: 3, timeMs: 1000 };
    const daily: Record<string, Record<string, typeof played>> = {};
    for (let d = 1; d <= 7; d++) daily[`2024-01-0${String(d)}`] = { klondike: played };
    const got = evaluate(ctx({ daily }));
    expect(got).toEqual(expect.arrayContaining(['daily-first', 'daily-streak-7']));
    expect(got).not.toContain('daily-streak-30');
    expect(got).not.toContain('daily-full-moon');
    // 25/1/2024 fue luna llena y 11/1/2024, luna nueva.
    // Cuenta la mano especial de luna, no las de siempre.
    const plain = { '2024-01-25': { spider: { won: true, moves: 200, timeMs: 1 } } };
    expect(evaluate(ctx({ daily: plain }))).not.toContain('daily-full-moon');
    const full = { '2024-01-25': { moon: { won: true, moves: 200, timeMs: 1 } } };
    expect(evaluate(ctx({ daily: full }))).toContain('daily-full-moon');
    const fresh = { '2024-01-11': { moon: { won: true, moves: 200, timeMs: 1 } } };
    expect(evaluate(ctx({ daily: fresh }))).toContain('daily-new-moon');
  });
});
