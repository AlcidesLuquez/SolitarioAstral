import { describe, expect, it } from 'vitest';
import { createRng, formatSeed, parseSeed, SEED_LENGTH, seedFromBytes } from '../../../src/engine';
import { chiSquareCritical999, chiSquareUniform } from '../../helpers/stats';

function take(seed: string, n: number, stream?: string): number[] {
  const rng = createRng(seed, stream);
  return Array.from({ length: n }, () => rng.nextUint32());
}

describe('createRng', () => {
  it('la misma semilla produce la misma secuencia', () => {
    expect(take('ABCDE12345', 100)).toEqual(take('ABCDE12345', 100));
  });

  it('semillas distintas producen secuencias distintas', () => {
    expect(take('ABCDE12345', 10)).not.toEqual(take('ABCDE12346', 10));
  });

  it('streams distintos con la misma semilla son independientes', () => {
    expect(take('ABCDE12345', 10, 'deal')).not.toEqual(take('ABCDE12345', 10, 'otro'));
  });

  it('nextUint32 devuelve enteros de 32 bits sin signo', () => {
    for (const x of take('0000000000', 1000)) {
      expect(Number.isInteger(x)).toBe(true);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(2 ** 32);
    }
  });

  it('la secuencia es estable entre versiones (vector de referencia)', () => {
    // Si este test falla, cambió el algoritmo y las semillas viejas dejan de reproducir
    // las mismas manos: eso rompe la promesa de mezcla verificable.
    // Valores calculados con una implementación independiente (Python) de cyrb128 + sfc32.
    expect(take('0123456789', 4)).toEqual([1268296128, 1137780450, 3876417187, 1891477583]);
  });

  it('intBelow respeta el rango y rechaza n inválido', () => {
    const rng = createRng('ZZZZZZZZZZ');
    for (let i = 0; i < 1000; i++) {
      const x = rng.intBelow(7);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(7);
    }
    expect(rng.intBelow(1)).toBe(0);
    expect(() => rng.intBelow(0)).toThrow(RangeError);
    expect(() => rng.intBelow(2.5)).toThrow(RangeError);
  });

  it('intBelow es aproximadamente uniforme (chi-cuadrado, p = 0.001)', () => {
    const rng = createRng('UN1F0RME00');
    const buckets = 10;
    const counts = new Array<number>(buckets).fill(0);
    for (let i = 0; i < 100_000; i++) {
      const k = rng.intBelow(buckets);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    expect(chiSquareUniform(counts)).toBeLessThan(chiSquareCritical999(buckets - 1));
  });
});

describe('semillas', () => {
  it('seedFromBytes produce 10 símbolos de Crockford', () => {
    const seed = seedFromBytes(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]));
    expect(seed).toHaveLength(SEED_LENGTH);
    expect(seed).toMatch(/^[0-9A-HJKMNP-TV-Z]{10}$/);
  });

  it('seedFromBytes es determinístico y usa todos los bits', () => {
    const a = seedFromBytes(new Uint8Array([0, 0, 0, 0, 0, 0, 0]));
    const b = seedFromBytes(new Uint8Array([0, 0, 0, 0, 0, 0, 0x40]));
    expect(a).toBe('0000000000');
    expect(b).not.toBe(a);
    expect(seedFromBytes(new Uint8Array([255, 255, 255, 255, 255, 255, 255]))).toBe('ZZZZZZZZZZ');
  });

  it('seedFromBytes exige suficientes bytes', () => {
    expect(() => seedFromBytes(new Uint8Array(6))).toThrow(RangeError);
  });

  it('parseSeed normaliza lo que tipea el usuario', () => {
    expect(parseSeed('abcde-fghjk')).toBe('ABCDEFGHJK');
    expect(parseSeed(' 0o1il 23456 ')).toBe('0011123456');
    expect(parseSeed(formatSeed('ABCDEFGHJK'))).toBe('ABCDEFGHJK');
  });

  it('parseSeed rechaza semillas inválidas', () => {
    expect(parseSeed('')).toBeNull();
    expect(parseSeed('ABCDE')).toBeNull();
    expect(parseSeed('ABCDEFGHJKM')).toBeNull();
    expect(parseSeed('ABCDEFGHJU')).toBeNull(); // U no es Crockford
    expect(parseSeed('ABCDEFGHJ!')).toBeNull();
  });

  it('formatSeed agrega un guion en el medio', () => {
    expect(formatSeed('ABCDEFGHJK')).toBe('ABCDE-FGHJK');
  });
});
