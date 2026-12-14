import type { Rank } from '../engine';

/**
 * Posiciones de los pips de las cartas numéricas, en coordenadas de carta (viewBox 100 × 140).
 * `flip` indica pips de la mitad inferior, que se dibujan invertidos (como en un mazo clásico).
 */
export interface PipPosition {
  readonly x: number;
  readonly y: number;
  readonly flip: boolean;
}

const L = 34;
const C = 50;
const R = 66;
// Filas dentro de la orla (y de 8 a 132).
const TOP = 24;
const BOTTOM = 116;
const MID = 70;
const Q1 = 54.7; // cuartos para 9 y 10
const Q3 = 85.3;
const UPPER = 47; // pip central superior del 7 y del 8
const LOWER = 93;
const TEN_UP = 39.3;
const TEN_DOWN = 100.7;

type Point = readonly [number, number];

const LAYOUTS: Readonly<Record<number, readonly Point[]>> = {
  2: [
    [C, TOP],
    [C, BOTTOM],
  ],
  3: [
    [C, TOP],
    [C, MID],
    [C, BOTTOM],
  ],
  4: [
    [L, TOP],
    [R, TOP],
    [L, BOTTOM],
    [R, BOTTOM],
  ],
  5: [
    [L, TOP],
    [R, TOP],
    [C, MID],
    [L, BOTTOM],
    [R, BOTTOM],
  ],
  6: [
    [L, TOP],
    [R, TOP],
    [L, MID],
    [R, MID],
    [L, BOTTOM],
    [R, BOTTOM],
  ],
  7: [
    [L, TOP],
    [R, TOP],
    [C, UPPER],
    [L, MID],
    [R, MID],
    [L, BOTTOM],
    [R, BOTTOM],
  ],
  8: [
    [L, TOP],
    [R, TOP],
    [C, UPPER],
    [L, MID],
    [R, MID],
    [C, LOWER],
    [L, BOTTOM],
    [R, BOTTOM],
  ],
  9: [
    [L, TOP],
    [R, TOP],
    [L, Q1],
    [R, Q1],
    [C, MID],
    [L, Q3],
    [R, Q3],
    [L, BOTTOM],
    [R, BOTTOM],
  ],
  10: [
    [L, TOP],
    [R, TOP],
    [C, TEN_UP],
    [L, Q1],
    [R, Q1],
    [L, Q3],
    [R, Q3],
    [C, TEN_DOWN],
    [L, BOTTOM],
    [R, BOTTOM],
  ],
};

/** Pips de una carta numérica (2–10). As y figuras no tienen pips: devuelven []. */
export function pipLayout(rank: Rank): readonly PipPosition[] {
  const points = LAYOUTS[rank] ?? [];
  return points.map(([x, y]) => ({ x, y, flip: y > MID }));
}

/** Tamaño de un pip (lado del cuadrado), en unidades de carta. */
export const PIP_SIZE = 17;
