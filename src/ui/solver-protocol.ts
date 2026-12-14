import type { BaseMove, GameState } from '../engine';

/** Pedidos de la app al worker del solver. */
export type SolverRequest =
  | {
      readonly id: number;
      readonly kind: 'winnable';
      readonly variant: string;
      readonly options: unknown;
      /** Tiempo máximo total para encontrar una mano verificada. */
      readonly timeLimitMs: number;
    }
  | {
      readonly id: number;
      readonly kind: 'hint';
      readonly state: GameState;
      readonly timeLimitMs: number;
    };

export type SolverResponse =
  | {
      readonly id: number;
      readonly kind: 'winnable';
      readonly seed: string;
      /** true: el solver encontró una solución (o la semilla está en la lista verificada). */
      readonly verified: boolean;
    }
  | {
      readonly id: number;
      readonly kind: 'hint';
      /** Próximo move sugerido (null si no hay ninguno legal). */
      readonly move: BaseMove | null;
      /** El move sale de una solución completa encontrada desde el estado actual. */
      readonly solved: boolean;
    };
