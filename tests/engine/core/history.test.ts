import { describe, expect, it } from 'vitest';
import { canRedo, canUndo, createHistory, pushState, redo, undo } from '../../../src/engine';

describe('historial', () => {
  it('empieza sin deshacer ni rehacer', () => {
    const h = createHistory('a');
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });

  it('deshacer y rehacer devuelven exactamente los mismos estados', () => {
    const s0 = { n: 0 };
    const s1 = { n: 1 };
    const s2 = { n: 2 };
    const h = pushState(pushState(createHistory(s0), s1), s2);
    const back = undo(undo(h));
    expect(back.present).toBe(s0);
    const forward = redo(redo(back));
    expect(forward.present).toBe(s2);
    expect(forward).toEqual(h);
  });

  it('un estado nuevo después de deshacer descarta la rama de rehacer', () => {
    const h = undo(pushState(pushState(createHistory(0), 1), 2));
    expect(canRedo(h)).toBe(true);
    const branched = pushState(h, 99);
    expect(canRedo(branched)).toBe(false);
    expect(branched.past).toEqual([0, 1]);
    expect(branched.present).toBe(99);
  });

  it('no tiene límite y no muta historiales anteriores', () => {
    let h = createHistory(0);
    for (let i = 1; i <= 5000; i++) h = pushState(h, i);
    const snapshot = h;
    for (let i = 0; i < 5000; i++) h = undo(h);
    expect(h.present).toBe(0);
    expect(canUndo(h)).toBe(false);
    expect(snapshot.present).toBe(5000);
    for (let i = 0; i < 5000; i++) h = redo(h);
    expect(h).toEqual(snapshot);
  });
});
