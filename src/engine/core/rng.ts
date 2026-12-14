/**
 * Generador pseudoaleatorio con semilla (sfc32) y formato de semilla.
 *
 * La semilla es un texto corto en base32 de Crockford (10 símbolos = 50 bits), cómodo de
 * leer, copiar y tipear. El azar inicial se genera FUERA del motor (con
 * `crypto.getRandomValues`) y entra como bytes en `seedFromBytes`.
 */

/** Alfabeto de Crockford: sin I, L, O ni U para evitar confusiones al leer. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const SEED_LENGTH = 10;

export interface Rng {
  /** Entero uniforme en [0, 2^32). */
  nextUint32(): number;
  /** Entero uniforme en [0, n), sin sesgo de módulo. `n` entre 1 y 2^32. */
  intBelow(n: number): number;
}

/** Crea una semilla a partir de bytes aleatorios (necesita al menos 7 bytes). */
export function seedFromBytes(bytes: Readonly<Uint8Array>): string {
  if (bytes.length < 7) {
    throw new RangeError('seedFromBytes necesita al menos 7 bytes');
  }
  let out = '';
  // 10 símbolos de 5 bits = 50 bits, tomados de los primeros 7 bytes (56 bits).
  let acc = 0;
  let bits = 0;
  let i = 0;
  while (out.length < SEED_LENGTH) {
    if (bits < 5) {
      acc = ((acc << 8) | (bytes[i] ?? 0)) & 0xffff;
      bits += 8;
      i++;
    }
    bits -= 5;
    out += CROCKFORD[(acc >>> bits) & 31] ?? '0';
  }
  return out;
}

/**
 * Normaliza una semilla tipeada por el usuario: ignora mayúsculas, espacios y guiones;
 * mapea I/L→1 y O→0 (regla de Crockford). Devuelve `null` si no es válida.
 */
export function parseSeed(input: string): string | null {
  const cleaned = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0');
  if (cleaned.length !== SEED_LENGTH) return null;
  for (const ch of cleaned) {
    if (!CROCKFORD.includes(ch)) return null;
  }
  return cleaned;
}

/** Formato de lectura: `ABCDE-FGHJK`. */
export function formatSeed(seed: string): string {
  return seed.length === SEED_LENGTH ? `${seed.slice(0, 5)}-${seed.slice(5)}` : seed;
}

/** Hash cyrb128: deriva los 128 bits de estado inicial de sfc32 a partir del texto. */
function cyrb128(text: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/**
 * Crea un PRNG sfc32 determinístico. `stream` separa secuencias independientes con la misma
 * semilla (p. ej. reparto vs. otra necesidad futura) sin que se pisen.
 */
export function createRng(seed: string, stream = ''): Rng {
  let [a, b, c, d] = cyrb128(`${stream}:${seed}`);

  const nextUint32 = (): number => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };

  // Descartar las primeras salidas mejora la mezcla del estado inicial.
  for (let i = 0; i < 15; i++) nextUint32();

  const intBelow = (n: number): number => {
    if (!Number.isInteger(n) || n < 1 || n > 0x1_0000_0000) {
      throw new RangeError(`intBelow: n fuera de rango (${String(n)})`);
    }
    // Muestreo por rechazo: descarta el resto que no completa un múltiplo de n.
    const limit = 0x1_0000_0000 - (0x1_0000_0000 % n);
    for (;;) {
      const x = nextUint32();
      if (x < limit) return x % n;
    }
  };

  return { nextUint32, intBelow };
}
