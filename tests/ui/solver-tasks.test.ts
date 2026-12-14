import { describe, expect, it } from 'vitest';
import { freeCellRules, klondikeRules, seedFromBytes } from '../../src/engine';
import { findHint, findWinnable } from '../../src/ui/solver-tasks';
import { freecell } from '../helpers/freecell';
import { klondike } from '../helpers/klondike';

const clock = { now: () => performance.now() };
let counter = 0;
const nextSeed = (): string => seedFromBytes(new Uint8Array([counter++, 7, 3, 1, 9, 2, 5, 8]));

describe('tareas del solver', () => {
  it('FreeCell: devuelve una mano verificada', () => {
    counter = 0;
    const found = findWinnable('freecell', { freeCells: 4 }, 20_000, clock, nextSeed, () => 0);
    expect(found.verified).toBe(true);
  });

  it('Spider de 4 palos no se puede verificar: mano aleatoria al instante', () => {
    const found = findWinnable('spider', { suits: 4 }, 20_000, clock, nextSeed, () => 0);
    expect(found.verified).toBe(false);
  });

  it('variante desconocida: no verificada', () => {
    expect(findWinnable('golf', {}, 1000, clock, nextSeed, () => 0).verified).toBe(false);
  });

  it('sin tiempo: devuelve una semilla sin verificar', () => {
    const frozen = {
      now: (() => {
        let t = 0;
        return () => (t += 1000);
      })(),
    };
    const found = findWinnable('klondike', {}, 10, frozen, nextSeed, () => 0);
    expect(found).toMatchObject({ verified: false });
    expect(found.seed).toMatch(/^[0-9A-Z]{10}$/);
  });

  it('pista: un move legal, de una solución si la hay', () => {
    const state = freeCellRules.deal(seedFromBytes(new Uint8Array([0, 7, 3, 1, 9, 2, 5, 8])), {
      freeCells: 4,
    });
    const hint = findHint(state, 20_000, clock);
    expect(hint.solved).toBe(true);
    expect(hint.move && freeCellRules.isLegal(state, hint.move as never)).toBe(true);
  });

  it('pista sin moves legales: null', () => {
    const stuck = klondike({
      tableau: ['#AS KH', '#2S KD', '#3S QH', '#4S QD', '#5S JH', '#6S JD', '#7S 10H'],
      options: { redeals: 0 },
    });
    expect(findHint(stuck, 1000, clock)).toEqual({ move: null, solved: false });
    expect(klondikeRules.legalMoves(stuck)).toEqual([]);
  });

  it('pista sin solución pero con moves: el mejor por heurística', () => {
    // Columna trabada pero con un move posible.
    const state = freecell({ freeCells: 0, tableau: ['5S', '6H'] });
    const hint = findHint(state, 1000, clock);
    expect(hint.move).not.toBeNull();
  });
});
