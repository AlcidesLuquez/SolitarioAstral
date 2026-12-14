/**
 * Coleccionables (v2): reversos, fondos de mesa y orlas para las figuras. Cada uno se desbloquea
 * con un logro o con una constelación completa; los de base están siempre. Funciones puras.
 */
import { constellationProgress, type ConstellationId } from './achievements';

export const BACKS = [
  'classic',
  'spring',
  'summer',
  'autumn',
  'winter',
  'oak',
  'willow',
  'aurora',
  'eclipse',
] as const;
export const TABLES = ['night', 'forest', 'dawn', 'snow'] as const;
export const ORLAS = ['none', 'ivy', 'stars', 'hearts'] as const;

export type BackId = (typeof BACKS)[number];
export type TableId = (typeof TABLES)[number];
export type OrlaId = (typeof ORLAS)[number];
export type CollectionKind = 'back' | 'table' | 'orla';

export type Requirement =
  | { readonly kind: 'free' }
  | { readonly kind: 'achievement'; readonly id: string }
  | { readonly kind: 'constellation'; readonly id: ConstellationId };

const FREE: Requirement = { kind: 'free' };
const achievement = (id: string): Requirement => ({ kind: 'achievement', id });
const constellation = (id: ConstellationId): Requirement => ({ kind: 'constellation', id });

/** Qué desbloquea cada coleccionable. */
export const REQUIREMENTS: {
  readonly back: Readonly<Record<BackId, Requirement>>;
  readonly table: Readonly<Record<TableId, Requirement>>;
  readonly orla: Readonly<Record<OrlaId, Requirement>>;
} = {
  back: {
    classic: FREE,
    spring: constellation('seed'),
    summer: achievement('wins-50'),
    autumn: achievement('time-10h'),
    winter: constellation('owl'),
    oak: constellation('root'),
    willow: constellation('branch'),
    aurora: achievement('daily-streak-7'),
    eclipse: achievement('daily-new-moon'),
  },
  table: {
    night: FREE,
    forest: achievement('wins-10'),
    dawn: achievement('daily-full-moon'),
    snow: achievement('streak-7'),
  },
  orla: {
    none: FREE,
    ivy: achievement('spider-2'),
    stars: constellation('moon'),
    hearts: constellation('heart'),
  },
};

export function isUnlocked(
  requirement: Requirement,
  unlocked: Readonly<Record<string, string>>,
): boolean {
  switch (requirement.kind) {
    case 'free':
      return true;
    case 'achievement':
      return requirement.id in unlocked;
    case 'constellation': {
      return constellationProgress(unlocked).some((c) => c.id === requirement.id && c.complete);
    }
  }
}

/** Coleccionables que pasaron a estar disponibles entre dos estados de logros. */
export function newlyCollected(
  before: Readonly<Record<string, string>>,
  after: Readonly<Record<string, string>>,
): { kind: CollectionKind; id: string }[] {
  const fresh: { kind: CollectionKind; id: string }[] = [];
  for (const kind of ['back', 'table', 'orla'] as const) {
    for (const [id, req] of Object.entries(REQUIREMENTS[kind])) {
      if (req.kind !== 'free' && !isUnlocked(req, before) && isUnlocked(req, after)) {
        fresh.push({ kind, id });
      }
    }
  }
  return fresh;
}

/** El elegido, si existe y está disponible; si no, el de base (el primero de la lista). */
export function effectiveChoice<T extends string>(
  options: readonly T[],
  requirements: Readonly<Record<T, Requirement>>,
  chosen: unknown,
  unlocked: Readonly<Record<string, string>>,
): T {
  const found = options.find((id) => id === chosen);
  const base = options[0];
  if (base === undefined) throw new RangeError('effectiveChoice: lista vacía');
  return found !== undefined && isUnlocked(requirements[found], unlocked) ? found : base;
}
