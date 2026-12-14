import type { Rng } from './rng';

/**
 * Mezcla Fisher-Yates (variante de Durstenfeld): recorre de atrás hacia adelante e
 * intercambia cada posición `i` con una `j` uniforme en `[0, i]`. Devuelve un arreglo nuevo.
 */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.intBelow(i + 1);
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}
