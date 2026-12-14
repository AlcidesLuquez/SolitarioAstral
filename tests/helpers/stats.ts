/** Estadístico chi-cuadrado de conteos observados contra una distribución uniforme. */
export function chiSquareUniform(counts: readonly number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  const expected = total / counts.length;
  return counts.reduce((acc, observed) => acc + (observed - expected) ** 2 / expected, 0);
}

/**
 * Valor crítico aproximado de chi-cuadrado para p = 0.001 (Wilson–Hilferty).
 * z(0.999) ≈ 3.0902. Precisión de sobra para estos tests.
 */
export function chiSquareCritical999(degreesOfFreedom: number): number {
  const k = degreesOfFreedom;
  const z = 3.0902;
  return k * (1 - 2 / (9 * k) + z * Math.sqrt(2 / (9 * k))) ** 3;
}
