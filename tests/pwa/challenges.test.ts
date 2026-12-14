import { describe, expect, it } from 'vitest';
import { variantRegistry } from '../../src/engine';
import { brokenRule, challengeById, CHALLENGES } from '../../src/pwa/challenges';
import { score } from '../../src/pwa/score';
import { addBest, addChallenge, EMPTY_RECORDS, parseRecords } from '../../src/pwa/records';

const live = { undos: 0, hints: 0, moves: 50, timeMs: 60_000 };

describe('desafíos', () => {
  it('ids únicos y opciones válidas para su juego', () => {
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
    for (const c of CHALLENGES) {
      expect(variantRegistry.get(c.variant)?.validateOptions(c.options).ok).toBe(true);
    }
  });

  it('detecta la primera regla rota', () => {
    expect(brokenRule({ noUndo: true }, live)).toBeNull();
    expect(brokenRule({ noUndo: true }, { ...live, undos: 1 })).toBe('undo');
    expect(brokenRule({ noHint: true }, { ...live, hints: 2 })).toBe('hint');
    expect(brokenRule({ maxMoves: 50 }, live)).toBeNull();
    expect(brokenRule({ maxMoves: 49 }, live)).toBe('moves');
    expect(brokenRule({ maxTimeMs: 59_000 }, live)).toBe('time');
    expect(challengeById('freecell-pure')?.rules).toEqual({ noUndo: true, noHint: true });
  });
});

describe('puntaje', () => {
  const base = {
    variant: 'klondike',
    won: false,
    foundationCards: 10,
    moves: 80,
    timeMs: 1,
    undos: 0,
    hints: 0,
  };
  it('suma por carta, bonus por ganar y por tiempo; resta ayudas', () => {
    expect(score(base)).toBe(100);
    const fast = score({ ...base, won: true, foundationCards: 52, timeMs: 120_000 });
    const slow = score({ ...base, won: true, foundationCards: 52, timeMs: 1_200_000 });
    expect(fast).toBeGreaterThan(slow);
    expect(slow).toBeGreaterThan(52 * 10 + 500);
    expect(score({ ...base, undos: 2, hints: 1 })).toBe(100 - 10 - 15);
    expect(score({ ...base, foundationCards: 0, undos: 50 })).toBe(0);
  });
});

describe('récords', () => {
  const entry = (s: number, moves = 100) => ({ score: s, moves, timeMs: 1000, day: '2026-12-14' });
  it('solo guarda si mejora', () => {
    const [a, newA] = addBest(EMPTY_RECORDS, 'klondike', entry(900));
    expect(newA).toBe(true);
    const [b, newB] = addBest(a, 'klondike', entry(800));
    expect(newB).toBe(false);
    expect(b.best['klondike']?.score).toBe(900);
    const c = addChallenge(
      addChallenge(b, 'freecell-pure', entry(0, 90)),
      'freecell-pure',
      entry(0, 120),
    );
    expect(c.challenges['freecell-pure']?.moves).toBe(90);
  });

  it('parsea descartando basura', () => {
    expect(
      parseRecords({
        best: { klondike: entry(5), 'MAL ID': entry(1), spider: { score: -1 } },
        challenges: 'x',
      }),
    ).toEqual({ best: { klondike: entry(5) }, challenges: {} });
  });
});
