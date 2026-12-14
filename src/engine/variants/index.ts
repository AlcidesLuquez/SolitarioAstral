import { createRegistry } from '../core/registry';
import { freeCellRules } from './freecell';
import { klondikeRules } from './klondike';

export * from './freecell';
export * from './klondike';

/** Todas las variantes disponibles en la app. */
export const variantRegistry = createRegistry([klondikeRules, freeCellRules]);
