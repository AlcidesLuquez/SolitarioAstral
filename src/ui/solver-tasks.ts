/**
 * Tareas del solver con límite de tiempo. Corren en el worker, pero no dependen de él: el reloj
 * y el azar entran como parámetros (así se pueden testear en Node).
 */
import {
  createRegistry,
  freeCellRules,
  yukonRules,
  scorpionRules,
  heuristic,
  klondikeRules,
  searchFor,
  spiderRules,
  verificationPlan,
  type BaseMove,
  type GameState,
} from '../engine';

const rulesById = createRegistry([
  klondikeRules,
  spiderRules,
  freeCellRules,
  yukonRules,
  scorpionRules,
]);

export interface Clock {
  now(): number;
}

/** Nodos por tanda: cada cuánto se mira el reloj. */
const BATCH = 400;

function dealFor(variant: string, seed: string, options: unknown): GameState | null {
  const rules = rulesById.get(variant);
  if (!rules) return null;
  const validated = rules.validateOptions(options);
  const opts = validated.ok ? validated.options : rules.defaultOptions;
  // Opciones validadas por la misma variante que reparte.
  return rules.deal(seed, opts as never);
}

/**
 * Busca una semilla ganable dentro del tiempo dado. Si no lo logra (o la variante no se puede
 * verificar), devuelve la última semilla probada como no verificada.
 */
export function findWinnable(
  variant: string,
  options: unknown,
  timeLimitMs: number,
  clock: Clock,
  nextSeed: () => string,
  pick: (n: number) => number,
): { seed: string; verified: boolean } {
  const deadline = clock.now() + timeLimitMs;
  let seed = nextSeed();
  const probe = dealFor(variant, seed, options);
  if (!probe) return { seed, verified: false };
  const plan = verificationPlan(probe);
  switch (plan.kind) {
    case 'none':
      return { seed, verified: false };
    case 'list':
      return { seed: plan.seeds[pick(plan.seeds.length)] ?? seed, verified: true };
    case 'search':
      break;
  }
  for (let first = true; clock.now() < deadline; first = false) {
    if (!first) seed = nextSeed();
    const state = first ? probe : dealFor(variant, seed, options);
    const search = state && searchFor(state, plan.maxNodesPerSeed);
    if (!search) return { seed, verified: false };
    for (;;) {
      const status = search.step(BATCH);
      if (status.kind === 'solved') return { seed, verified: true };
      if (status.kind !== 'searching' || clock.now() >= deadline) break;
    }
  }
  return { seed, verified: false };
}

/**
 * Pista: el primer move de una solución desde el estado actual; si no se encuentra a tiempo,
 * el move legal que deja la mejor posición según la heurística.
 */
export function findHint(
  state: GameState,
  timeLimitMs: number,
  clock: Clock,
): { move: BaseMove | null; solved: boolean } {
  const deadline = clock.now() + timeLimitMs;
  const search = searchFor(state, 200_000);
  if (search) {
    while (clock.now() < deadline) {
      const status = search.step(BATCH);
      if (status.kind === 'solved') return { move: status.moves[0] ?? null, solved: true };
      if (status.kind !== 'searching') break;
    }
  }
  const rules = rulesById.get(state.variant);
  if (!rules) return { move: null, solved: false };
  // Estado de la misma variante que las reglas.
  const typed = state as never;
  let best: { move: BaseMove; score: number } | null = null;
  for (const move of rules.legalMoves(typed) as BaseMove[]) {
    const score = heuristic(rules.apply(typed, move as never));
    if (!best || score > best.score) best = { move, score };
  }
  return { move: best?.move ?? null, solved: false };
}
