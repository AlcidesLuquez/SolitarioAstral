import { createHistory, pushState, type History } from './history';
import type { BaseMove, GameState, VariantRules } from './types';

export type GameHistory<TOptions> = History<GameState<TOptions>>;

/** Motivos de rechazo de un move, como códigos para que la UI los traduzca. */
export type PlayErrorCode = 'illegal-move' | 'game-over';

export type PlayResult<TOptions> =
  | { readonly ok: true; readonly history: GameHistory<TOptions> }
  | { readonly ok: false; readonly error: PlayErrorCode };

export function newGame<TOptions, TMove extends BaseMove>(
  rules: VariantRules<TOptions, TMove>,
  seed: string,
  options: TOptions,
): GameHistory<TOptions> {
  return createHistory(rules.deal(seed, options));
}

/**
 * Valida y aplica un move, y lo registra en el historial. Un move ilegal no cambia nada:
 * devuelve un código de error (la UI hace el "rebote" sin mostrar modales).
 */
export function play<TOptions, TMove extends BaseMove>(
  rules: VariantRules<TOptions, TMove>,
  history: GameHistory<TOptions>,
  move: TMove,
): PlayResult<TOptions> {
  const state = history.present;
  if (state.status === 'won') return { ok: false, error: 'game-over' };
  if (!rules.isLegal(state, move)) return { ok: false, error: 'illegal-move' };
  return { ok: true, history: pushState(history, rules.apply(state, move)) };
}
