/**
 * Cómo verificar manos de cada variante: con qué sucesores buscar y con cuántos nodos por
 * semilla (medido: con estos presupuestos una semilla se decide en menos de un segundo en un
 * teléfono, aprox.). Las variantes que el solver no resuelve a tiempo usan semillas
 * pre-verificadas o no se verifican.
 */
import type { GameState } from '../core/types';
import type { FreeCellState } from '../variants/freecell/rules';
import { freeCellRules } from '../variants/freecell/rules';
import type { KlondikeState } from '../variants/klondike/rules';
import { klondikeRules } from '../variants/klondike/rules';
import type { SpiderState } from '../variants/spider/rules';
import { spiderRules } from '../variants/spider/rules';
import type { ScorpionState } from '../variants/scorpion/rules';
import { scorpionRules } from '../variants/scorpion/rules';
import type { YukonState } from '../variants/yukon/rules';
import { yukonRules } from '../variants/yukon/rules';
import { createSearch, type Search } from './solve';
import { freeCellSuccessors, klondikeSuccessors, spiderSuccessors } from './successors';
import { VERIFIED_SPIDER_2_SUITS } from './verified-seeds';

export type VerificationPlan =
  /** Buscar en el momento con este límite de nodos por semilla. */
  | { readonly kind: 'search'; readonly maxNodesPerSeed: number }
  /** Elegir de una lista de semillas ya verificadas. */
  | { readonly kind: 'list'; readonly seeds: readonly string[] }
  /** No hay forma de verificar a tiempo. */
  | { readonly kind: 'none' };

export function verificationPlan(state: GameState): VerificationPlan {
  switch (state.variant) {
    case 'freecell':
      return { kind: 'search', maxNodesPerSeed: 20_000 };
    case 'klondike':
      return { kind: 'search', maxNodesPerSeed: 4_000 };
    case 'spider': {
      const suits = (state as SpiderState).options.suits; // variante comprobada arriba
      if (suits === 1) return { kind: 'search', maxNodesPerSeed: 20_000 };
      if (suits === 2 && VERIFIED_SPIDER_2_SUITS.length > 0) {
        return { kind: 'list', seeds: VERIFIED_SPIDER_2_SUITS };
      }
      return { kind: 'none' };
    }
    case 'yukon':
    case 'scorpion':
      return { kind: 'search', maxNodesPerSeed: 20_000 };
    default:
      return { kind: 'none' };
  }
}

/** Búsqueda con los sucesores de la variante del estado (null si la variante no se conoce). */
export function searchFor(state: GameState, maxNodes: number): Search | null {
  // En cada caso el id de variante garantiza la forma del estado.
  switch (state.variant) {
    case 'freecell':
      return createSearch(freeCellRules, state as FreeCellState, {
        maxNodes,
        successors: freeCellSuccessors,
      });
    case 'klondike':
      return createSearch(klondikeRules, state as KlondikeState, {
        maxNodes,
        successors: klondikeSuccessors,
      });
    case 'spider':
      return createSearch(spiderRules, state as SpiderState, {
        maxNodes,
        successors: spiderSuccessors,
      });
    // Sin sucesores podados: todos los moves legales (el solver los ordena por heurística).
    case 'yukon':
      return createSearch(yukonRules, state as YukonState, { maxNodes });
    case 'scorpion':
      return createSearch(scorpionRules, state as ScorpionState, { maxNodes });
    default:
      return null;
  }
}
