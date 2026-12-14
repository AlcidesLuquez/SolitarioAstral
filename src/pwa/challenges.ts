/**
 * Desafíos (v2): una mano con opciones fijas y reglas que la app verifica mientras se juega
 * (sin deshacer, sin pistas, tope de movimientos o de tiempo). Funciones puras.
 */

export interface ChallengeRules {
  readonly noUndo?: boolean;
  readonly noHint?: boolean;
  /** Ganar en este número de movimientos o menos. */
  readonly maxMoves?: number;
  /** Ganar en este tiempo o menos (ms). */
  readonly maxTimeMs?: number;
}

export interface Challenge {
  readonly id: string;
  readonly variant: string;
  readonly options: unknown;
  readonly rules: ChallengeRules;
}

export const CHALLENGES: readonly Challenge[] = [
  {
    id: 'klondike-no-undo',
    variant: 'klondike',
    options: { draw: 1, redeals: 'unlimited' },
    rules: { noUndo: true },
  },
  {
    id: 'klondike-no-redeal',
    variant: 'klondike',
    options: { draw: 1, redeals: 0 },
    rules: {},
  },
  {
    id: 'klondike-five-minutes',
    variant: 'klondike',
    options: { draw: 1, redeals: 'unlimited' },
    rules: { maxTimeMs: 5 * 60_000 },
  },
  {
    id: 'spider-no-hint',
    variant: 'spider',
    options: { suits: 1, allowDealWithEmpty: false },
    rules: { noHint: true },
  },
  {
    id: 'spider-two-no-undo',
    variant: 'spider',
    options: { suits: 2, allowDealWithEmpty: false },
    rules: { noUndo: true },
  },
  {
    id: 'freecell-no-cells',
    variant: 'freecell',
    options: { freeCells: 0 },
    rules: {},
  },
  {
    id: 'freecell-hundred',
    variant: 'freecell',
    options: { freeCells: 4 },
    rules: { maxMoves: 100 },
  },
  {
    id: 'freecell-pure',
    variant: 'freecell',
    options: { freeCells: 4 },
    rules: { noUndo: true, noHint: true },
  },
];

export function challengeById(id: string): Challenge | undefined {
  return CHALLENGES.find((c) => c.id === id);
}

export interface ChallengeLive {
  readonly undos: number;
  readonly hints: number;
  readonly moves: number;
  readonly timeMs: number;
}

/** Primera regla rota, o `null` si el desafío sigue en pie. */
export function brokenRule(
  rules: ChallengeRules,
  live: ChallengeLive,
): 'undo' | 'hint' | 'moves' | 'time' | null {
  if (rules.noUndo && live.undos > 0) return 'undo';
  if (rules.noHint && live.hints > 0) return 'hint';
  if (rules.maxMoves !== undefined && live.moves > rules.maxMoves) return 'moves';
  if (rules.maxTimeMs !== undefined && live.timeMs > rules.maxTimeMs) return 'time';
  return null;
}
