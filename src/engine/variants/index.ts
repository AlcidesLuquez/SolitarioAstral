import { createRegistry } from '../core/registry';
import { freeCellRules } from './freecell';
import { klondikeRules } from './klondike';
import { spiderRules } from './spider';

export * from './freecell';
export * from './klondike';
export * from './spider';

/** Todas las variantes disponibles en la app. */
export const variantRegistry = createRegistry([klondikeRules, spiderRules, freeCellRules]);
