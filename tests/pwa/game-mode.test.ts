import { describe, expect, it } from 'vitest';
import { NORMAL_MODE, parseGameMode } from '../../src/pwa/game-mode';

describe('modo de partida', () => {
  it('acepta los modos válidos y cae en normal con lo demás', () => {
    expect(parseGameMode({ kind: 'daily', day: '2026-12-14' })).toEqual({
      kind: 'daily',
      day: '2026-12-14',
    });
    expect(parseGameMode({ kind: 'challenge', id: 'no-undo-klondike' })).toEqual({
      kind: 'challenge',
      id: 'no-undo-klondike',
    });
    expect(parseGameMode({ kind: 'path', level: 3 })).toEqual({ kind: 'path', level: 3 });
    expect(parseGameMode({ kind: 'daily', day: '2026-12-24', moon: 'full' })).toEqual({
      kind: 'daily',
      day: '2026-12-24',
      moon: 'full',
    });
    expect(parseGameMode({ kind: 'daily', day: '2026-12-24', moon: 'roja' })).toEqual({
      kind: 'daily',
      day: '2026-12-24',
    });
    expect(parseGameMode({ kind: 'daily', day: 'hoy' })).toBe(NORMAL_MODE);
    expect(parseGameMode({ kind: 'challenge', id: '<script>' })).toBe(NORMAL_MODE);
    expect(parseGameMode({ kind: 'path', level: -1 })).toBe(NORMAL_MODE);
    expect(parseGameMode(undefined)).toBe(NORMAL_MODE);
  });
});
