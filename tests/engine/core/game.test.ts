import { describe, expect, it } from 'vitest';
import { newGame, play, redo, undo, type GameHistory } from '../../../src/engine';
import { toyRules, type ToyOptions } from '../../helpers/toy-variant';

function mustPlay(history: GameHistory<ToyOptions>): GameHistory<ToyOptions> {
  const result = play(toyRules, history, { type: 'flip' });
  if (!result.ok) throw new Error(result.error);
  return result.history;
}

describe('partida', () => {
  it('misma semilla + misma variante + mismas opciones = mismo reparto', () => {
    const a = newGame(toyRules, 'ABCDEFGHJK', { cards: 20 });
    const b = newGame(toyRules, 'ABCDEFGHJK', { cards: 20 });
    expect(a.present).toEqual(b.present);
  });

  it('aplica moves legales y los registra en el historial', () => {
    const h = mustPlay(newGame(toyRules, 'ABCDEFGHJK', { cards: 3 }));
    expect(h.present.moveCount).toBe(1);
    expect(h.past).toHaveLength(1);
    expect(h.present.piles[1]?.cards).toHaveLength(1);
  });

  it('un move ilegal no cambia nada y devuelve un código', () => {
    const h = newGame(toyRules, 'ABCDEFGHJK', { cards: 3 });
    expect(play(toyRules, h, { type: 'noop' })).toEqual({ ok: false, error: 'illegal-move' });
  });

  it('no se juega después de ganar', () => {
    let h = newGame(toyRules, 'ABCDEFGHJK', { cards: 2 });
    h = mustPlay(mustPlay(h));
    expect(h.present.status).toBe('won');
    expect(play(toyRules, h, { type: 'flip' })).toEqual({ ok: false, error: 'game-over' });
  });

  it('deshacer y rehacer devuelven estados idénticos a los jugados', () => {
    const start = newGame(toyRules, 'Q1W2E3R4T5', { cards: 10 });
    let h = start;
    const seen = [h.present];
    for (let i = 0; i < 10; i++) {
      h = mustPlay(h);
      seen.push(h.present);
    }
    // Deshacer todo recorre los estados en orden inverso, idénticos (misma referencia).
    for (let i = 10; i >= 0; i--) {
      expect(h.present).toBe(seen[i]);
      h = undo(h);
    }
    expect(h.present).toEqual(start.present);
    for (let i = 0; i <= 10; i++) h = redo(h);
    expect(h.present).toBe(seen[10]);
  });

  it('apply no muta el estado anterior', () => {
    const h = newGame(toyRules, 'ABCDEFGHJK', { cards: 3 });
    const before = structuredClone(h.present);
    mustPlay(h);
    expect(h.present).toEqual(before);
  });

  it('legalMoves es coherente con isLegal', () => {
    let h = newGame(toyRules, 'ABCDEFGHJK', { cards: 4 });
    while (h.present.status === 'playing') {
      const moves = toyRules.legalMoves(h.present);
      for (const m of moves) expect(toyRules.isLegal(h.present, m)).toBe(true);
      const [first] = moves;
      if (!first) break;
      const r = play(toyRules, h, first);
      if (!r.ok) throw new Error(r.error);
      h = r.history;
    }
    expect(toyRules.isWon(h.present)).toBe(true);
  });
});
