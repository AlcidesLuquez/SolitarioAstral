import { createRegistry } from '../core/registry';
import { klondikeRules } from './klondike';

export * from './klondike';

/** Todas las variantes disponibles en la app. */
export const variantRegistry = createRegistry([klondikeRules]);
