/**
 * Puntaje (v2, opcional): una función pura por juego. Puntos por cada carta en las fundaciones
 * (Spider: por cada escalera completa), un bonus por ganar y otro por tiempo; deshacer y pedir
 * pistas restan. Nunca baja de cero.
 */

export interface ScoreInput {
  readonly variant: string;
  readonly won: boolean;
  /** Cartas en las fundaciones (en Spider, cartas de las escaleras retiradas). */
  readonly foundationCards: number;
  readonly moves: number;
  readonly timeMs: number;
  readonly undos: number;
  readonly hints: number;
}

/** Puntos por carta en fundación y bonus por ganar, por juego. */
const TABLE: Readonly<Record<string, { card: number; win: number; parSeconds: number }>> = {
  klondike: { card: 10, win: 500, parSeconds: 300 },
  spider: { card: 5, win: 700, parSeconds: 600 },
  freecell: { card: 10, win: 500, parSeconds: 300 },
};
const FALLBACK = { card: 10, win: 500, parSeconds: 300 };

export function score(input: ScoreInput): number {
  const rule = TABLE[input.variant] ?? FALLBACK;
  let total = input.foundationCards * rule.card;
  if (input.won) {
    total += rule.win;
    // Bonus por tiempo: el doble del bonus de victoria a 0 s, la mitad al par, y baja de a poco.
    const seconds = Math.max(1, input.timeMs / 1000);
    total += Math.round((rule.win * 2 * rule.parSeconds) / (rule.parSeconds + seconds) / 2);
  }
  total -= input.undos * 5 + input.hints * 15;
  return Math.max(0, Math.round(total));
}
