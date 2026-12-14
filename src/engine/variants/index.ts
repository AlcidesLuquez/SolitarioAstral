import { createRegistry } from '../core/registry';
import { freeCellRules } from './freecell';
import { klondikeRules } from './klondike';
import { scorpionRules } from './scorpion';
import { spiderRules } from './spider';
import { yukonRules } from './yukon';

export * from './freecell';
export * from './klondike';
export * from './scorpion';
export * from './spider';
export * from './yukon';
export * from './shared/explain';

/** Todas las variantes disponibles en la app. */
export const variantRegistry = createRegistry([
  klondikeRules,
  spiderRules,
  freeCellRules,
  yukonRules,
  scorpionRules,
]);
