/**
 * Historial inmutable con deshacer/rehacer ilimitado. Guarda estados completos; como los
 * estados comparten estructura (solo cambian las pilas tocadas), el costo es bajo.
 */
export interface History<S> {
  readonly past: readonly S[];
  readonly present: S;
  readonly future: readonly S[];
}

export function createHistory<S>(initial: S): History<S> {
  return { past: [], present: initial, future: [] };
}

/** Registra un estado nuevo. Descarta la rama de rehacer. */
export function pushState<S>(history: History<S>, next: S): History<S> {
  return { past: [...history.past, history.present], present: next, future: [] };
}

export function canUndo<S>(history: History<S>): boolean {
  return history.past.length > 0;
}

export function canRedo<S>(history: History<S>): boolean {
  return history.future.length > 0;
}

/** Si no hay nada para deshacer, devuelve el mismo historial. */
export function undo<S>(history: History<S>): History<S> {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

/** Si no hay nada para rehacer, devuelve el mismo historial. */
export function redo<S>(history: History<S>): History<S> {
  const [next, ...rest] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future: rest };
}
