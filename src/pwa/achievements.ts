/**
 * Logros (v2), agrupados en constelaciones. Cada uno se evalúa con una función pura sobre la
 * partida recién terminada (si la hay), las estadísticas y el registro de partidas.
 * Los acumulativos se pueden cumplir sin partida (al abrir la app con progreso de la 1.x).
 */
import { longestStreak, MOON_HAND_KEY, type DailyLog } from './daily';
import { specialMoonDay } from './moon';
import type { GameRecord } from './progress';
import type { StatsTable } from './stats';
import { isRecord } from './storage';

/** Constelaciones: el orden es el del cielo de la portada. */
/**
 * Constelaciones: el orden es el del cielo. El Corazón (de Diana) es la primera y la más fácil:
 * está pensada para completarse jugando normal, antes que las demás.
 */
export const CONSTELLATIONS = ['heart', 'seed', 'root', 'branch', 'moon', 'owl'] as const;
export type ConstellationId = (typeof CONSTELLATIONS)[number];

export interface AchievementContext {
  /** La partida que acaba de terminar o abandonarse; null al evaluar al abrir la app. */
  readonly record: GameRecord | null;
  readonly stats: StatsTable;
  readonly journal: readonly GameRecord[];
  /** Deshacer y pistas de la partida en curso (para avisar en el momento, sin esperar al final). */
  readonly live: { readonly undos: number; readonly hints: number } | null;
  /** Manos del día jugadas. */
  readonly daily: DailyLog;
}

export interface Achievement {
  readonly id: string;
  readonly constellation: ConstellationId;
  /** Secreto: en el cielo no se dice cómo se consigue hasta tenerlo. */
  readonly secret: boolean;
  readonly check: (ctx: AchievementContext) => boolean;
}

const HOUR_MS = 3_600_000;

/** Suma un campo de las estadísticas de un juego (o de todos), separando la práctica. */
function sumStats(
  stats: StatsTable,
  field: 'won' | 'played' | 'playTimeMs',
  filter: { variant?: string; practice?: boolean } = {},
): number {
  let total = 0;
  for (const [key, s] of Object.entries(stats)) {
    const parts = key.split('|');
    if (filter.variant !== undefined && parts[0] !== filter.variant) continue;
    if (filter.practice !== undefined && parts.includes('practice') !== filter.practice) continue;
    total += s[field];
  }
  return total;
}

function bestStreak(stats: StatsTable): number {
  return Object.values(stats).reduce((best, s) => Math.max(best, s.bestStreak), 0);
}

function option(record: GameRecord, name: string): unknown {
  return isRecord(record.options) ? record.options[name] : undefined;
}

/** La mano especial de luna llena (o nueva) ganada alguna vez. */
function wonDailyOn(daily: DailyLog, moon: 'full' | 'new'): boolean {
  return Object.entries(daily).some(
    ([day, games]) => specialMoonDay(day) === moon && games[MOON_HAND_KEY]?.won === true,
  );
}

/** La partida recién terminada es una victoria que cumple `test`. */
function wonWith(test: (r: GameRecord) => boolean): (ctx: AchievementContext) => boolean {
  return ({ record }) => record !== null && record.won && test(record);
}

function wonIn(variant: string): (ctx: AchievementContext) => boolean {
  return ({ stats }) => sumStats(stats, 'won', { variant }) > 0;
}

export const ACHIEVEMENTS: readonly Achievement[] = [
  // El Corazón de Diana: los primeros pasos, todos al alcance en la primera hora de juego.
  {
    id: 'heart-hello',
    constellation: 'heart',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'played') >= 1,
  },
  {
    id: 'first-win',
    constellation: 'heart',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'won') > 0,
  },
  {
    id: 'heart-games-5',
    constellation: 'heart',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'played') >= 5,
  },
  {
    id: 'heart-wins-3',
    constellation: 'heart',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'won') >= 3,
  },
  {
    id: 'heart-time-15',
    constellation: 'heart',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'playTimeMs') >= 15 * 60_000,
  },
  {
    id: 'heart-undo',
    constellation: 'heart',
    secret: false,
    check: ({ record, live, journal }) =>
      (live?.undos ?? 0) > 0 || (record?.undos ?? 0) > 0 || journal.some((r) => r.undos > 0),
  },
  {
    id: 'heart-hint',
    constellation: 'heart',
    secret: false,
    check: ({ record, live, journal }) =>
      (live?.hints ?? 0) > 0 || (record?.hints ?? 0) > 0 || journal.some((r) => r.hints > 0),
  },
  {
    id: 'heart-two-games',
    constellation: 'heart',
    secret: false,
    check: ({ stats }) =>
      ['klondike', 'spider', 'freecell'].filter(
        (variant) => sumStats(stats, 'played', { variant }) > 0,
      ).length >= 2,
  },

  // La semilla: la primera victoria en cada juego.
  { id: 'first-klondike', constellation: 'seed', secret: false, check: wonIn('klondike') },
  { id: 'first-spider', constellation: 'seed', secret: false, check: wonIn('spider') },
  { id: 'first-freecell', constellation: 'seed', secret: false, check: wonIn('freecell') },
  {
    id: 'first-practice',
    constellation: 'seed',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'won', { practice: true }) > 0,
  },
  { id: 'first-yukon', constellation: 'seed', secret: false, check: wonIn('yukon') },
  { id: 'first-scorpion', constellation: 'seed', secret: false, check: wonIn('scorpion') },

  // La raíz: constancia.
  {
    id: 'wins-10',
    constellation: 'root',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'won') >= 10,
  },
  {
    id: 'wins-50',
    constellation: 'root',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'won') >= 50,
  },
  {
    id: 'wins-100',
    constellation: 'root',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'won') >= 100,
  },
  {
    id: 'streak-3',
    constellation: 'root',
    secret: false,
    check: ({ stats }) => bestStreak(stats) >= 3,
  },
  {
    id: 'streak-7',
    constellation: 'root',
    secret: false,
    check: ({ stats }) => bestStreak(stats) >= 7,
  },
  {
    id: 'time-1h',
    constellation: 'root',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'playTimeMs') >= HOUR_MS,
  },
  {
    id: 'time-10h',
    constellation: 'root',
    secret: false,
    check: ({ stats }) => sumStats(stats, 'playTimeMs') >= 10 * HOUR_MS,
  },

  // La rama: destreza.
  { id: 'no-undo', constellation: 'branch', secret: false, check: wonWith((r) => r.undos === 0) },
  { id: 'no-hint', constellation: 'branch', secret: false, check: wonWith((r) => r.hints === 0) },
  {
    id: 'klondike-draw3',
    constellation: 'branch',
    secret: false,
    check: wonWith((r) => r.variant === 'klondike' && option(r, 'draw') === 3),
  },
  {
    id: 'klondike-swift',
    constellation: 'branch',
    secret: false,
    check: wonWith((r) => r.variant === 'klondike' && r.timeMs < 3 * 60_000),
  },
  {
    id: 'spider-2',
    constellation: 'branch',
    secret: false,
    check: wonWith((r) => r.variant === 'spider' && option(r, 'suits') === 2),
  },
  {
    id: 'spider-4',
    constellation: 'branch',
    secret: false,
    check: wonWith((r) => r.variant === 'spider' && option(r, 'suits') === 4),
  },
  {
    id: 'freecell-frugal',
    constellation: 'branch',
    secret: false,
    check: wonWith((r) => r.variant === 'freecell' && r.moves <= 90),
  },
  {
    id: 'freecell-0',
    constellation: 'branch',
    secret: false,
    check: wonWith((r) => r.variant === 'freecell' && option(r, 'freeCells') === 0),
  },

  // La luna: la mano del día y el calendario lunar.
  {
    id: 'daily-first',
    constellation: 'moon',
    secret: false,
    check: ({ daily }) => Object.keys(daily).length > 0,
  },
  {
    id: 'daily-streak-7',
    constellation: 'moon',
    secret: false,
    check: ({ daily }) => longestStreak(daily) >= 7,
  },
  {
    id: 'daily-streak-30',
    constellation: 'moon',
    secret: false,
    check: ({ daily }) => longestStreak(daily) >= 30,
  },
  {
    id: 'daily-full-moon',
    constellation: 'moon',
    secret: false,
    check: ({ daily }) => wonDailyOn(daily, 'full'),
  },
  {
    id: 'daily-new-moon',
    constellation: 'moon',
    secret: false,
    check: ({ daily }) => wonDailyOn(daily, 'new'),
  },

  // El búho: curiosidades (las secretas no dicen cómo se consiguen).
  {
    id: 'practice-all',
    constellation: 'owl',
    secret: false,
    check: ({ stats }) =>
      ['klondike', 'spider', 'freecell'].every(
        (variant) => sumStats(stats, 'won', { variant, practice: true }) > 0,
      ),
  },
  {
    id: 'pure',
    constellation: 'owl',
    secret: true,
    check: wonWith((r) => r.undos === 0 && r.hints === 0 && !r.practice),
  },
  {
    id: 'patience',
    constellation: 'owl',
    secret: true,
    check: wonWith((r) => r.undos >= 20),
  },
  {
    id: 'marathon',
    constellation: 'owl',
    secret: true,
    check: wonWith((r) => r.timeMs >= 30 * 60_000),
  },
  {
    id: 'three-in-a-day',
    constellation: 'owl',
    secret: true,
    check: ({ record, journal }) => {
      if (!record?.won) return false;
      const games = new Set(
        journal.filter((r) => r.won && r.day === record.day).map((r) => r.variant),
      );
      return ['klondike', 'spider', 'freecell'].every((v) => games.has(v));
    },
  },
];

/** Logros que se cumplen ahora y todavía no estaban desbloqueados, en el orden del catálogo. */
export function evaluateAchievements(
  ctx: AchievementContext,
  unlocked: Readonly<Record<string, string>>,
): readonly string[] {
  return ACHIEVEMENTS.filter((a) => !(a.id in unlocked) && a.check(ctx)).map((a) => a.id);
}

export interface ConstellationProgress {
  readonly id: ConstellationId;
  /** Logros de la constelación, en el orden del catálogo (= el orden de sus estrellas). */
  readonly achievements: readonly Achievement[];
  readonly got: number;
  readonly complete: boolean;
}

/** Cuántas estrellas de cada constelación están encendidas. */
export function constellationProgress(
  unlocked: Readonly<Record<string, string>>,
): readonly ConstellationProgress[] {
  return CONSTELLATIONS.map((id) => {
    const achievements = ACHIEVEMENTS.filter((a) => a.constellation === id);
    const got = achievements.filter((a) => a.id in unlocked).length;
    return { id, achievements, got, complete: got === achievements.length };
  });
}

/** Constelaciones que quedaron completas justo con los logros `fresh` (ya incluidos en `unlocked`). */
export function completedBy(
  fresh: readonly string[],
  unlocked: Readonly<Record<string, string>>,
): readonly ConstellationId[] {
  return constellationProgress(unlocked)
    .filter((c) => c.complete && c.achievements.some((a) => fresh.includes(a.id)))
    .map((c) => c.id);
}
