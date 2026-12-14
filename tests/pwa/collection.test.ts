import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/pwa/achievements';
import {
  BACKS,
  effectiveChoice,
  isUnlocked,
  newlyCollected,
  ORLAS,
  REQUIREMENTS,
  TABLES,
} from '../../src/pwa/collection';

const all = (constellation: string): Record<string, string> =>
  Object.fromEntries(
    ACHIEVEMENTS.filter((a) => a.constellation === constellation).map((a) => [a.id, '2026-12-14']),
  );

describe('coleccionables', () => {
  it('cada requisito apunta a un logro que existe', () => {
    const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const kind of ['back', 'table', 'orla'] as const) {
      for (const req of Object.values(REQUIREMENTS[kind])) {
        if (req.kind === 'achievement') expect(ids.has(req.id)).toBe(true);
      }
    }
  });

  it('los de base siempre; el resto con su logro o constelación', () => {
    expect(isUnlocked(REQUIREMENTS.back.classic, {})).toBe(true);
    expect(isUnlocked(REQUIREMENTS.orla.hearts, {})).toBe(false);
    expect(isUnlocked(REQUIREMENTS.orla.hearts, all('heart'))).toBe(true);
    expect(isUnlocked(REQUIREMENTS.table.forest, { 'wins-10': 'x' })).toBe(true);
  });

  it('avisa lo nuevo al completar una constelación', () => {
    const heart = all('heart');
    const before = { ...heart };
    Reflect.deleteProperty(before, 'heart-hint');
    expect(newlyCollected(before, heart)).toEqual([{ kind: 'orla', id: 'hearts' }]);
    expect(newlyCollected(heart, heart)).toEqual([]);
  });

  it('una elección no disponible o desconocida vuelve a la de base', () => {
    expect(effectiveChoice(BACKS, REQUIREMENTS.back, 'oak', {})).toBe('classic');
    expect(effectiveChoice(BACKS, REQUIREMENTS.back, 'oak', all('root'))).toBe('oak');
    expect(effectiveChoice(TABLES, REQUIREMENTS.table, 'marte', {})).toBe('night');
    expect(effectiveChoice(ORLAS, REQUIREMENTS.orla, 42, {})).toBe('none');
  });
});
