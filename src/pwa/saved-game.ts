import { parseGameMode, type GameMode } from './game-mode';
import { isRecord } from './storage';

/** Partida en curso guardada: se reconstruye repartiendo con la semilla y reaplicando moves. */
export interface SavedGame {
  readonly variant: string;
  readonly seed: string;
  readonly options: unknown;
  readonly moves: readonly { readonly move: unknown; readonly auto: boolean }[];
  readonly cursor: number;
  /** Tiempo de juego acumulado, en milisegundos. */
  readonly elapsedMs: number;
  /** Parte de `elapsedMs` ya sumada al tiempo jugado de las estadísticas. */
  readonly creditedMs: number;
  /** La partida ya sumó a "jugadas" en las estadísticas. */
  readonly counted: boolean;
  /** La victoria ya se registró (deshacer y volver a ganar no cuenta dos veces). */
  readonly recordedWin: boolean;
  /** La mano se verificó como ganable antes de repartirla. */
  readonly verified: boolean;
  /** Veces que se deshizo y pistas pedidas (para los logros). */
  readonly undos: number;
  readonly hints: number;
  /** Normal, mano del día, desafío o camino del bosque. */
  readonly mode: GameMode;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;
}

/** Valida la forma de un guardado leído de almacenamiento; null si no sirve. */
export function parseSavedGame(value: unknown): SavedGame | null {
  if (!isRecord(value)) return null;
  const {
    variant,
    seed,
    options,
    moves,
    cursor,
    elapsedMs,
    creditedMs,
    counted,
    recordedWin,
    verified,
    undos,
    hints,
    mode,
  } = value;
  if (typeof variant !== 'string' || typeof seed !== 'string') return null;
  if (!Array.isArray(moves) || typeof cursor !== 'number') return null;
  const parsedMoves: SavedGame['moves'][number][] = [];
  for (const entry of moves) {
    if (!isRecord(entry) || typeof entry['auto'] !== 'boolean') return null;
    parsedMoves.push({ move: entry['move'], auto: entry['auto'] });
  }
  const elapsed = typeof elapsedMs === 'number' && elapsedMs >= 0 ? elapsedMs : 0;
  return {
    variant,
    seed,
    options,
    moves: parsedMoves,
    cursor,
    elapsedMs: elapsed,
    // Guardados de antes del tiempo jugado: lo ya jugado no se cuenta (no se sabe si se sumó).
    creditedMs:
      typeof creditedMs === 'number' && creditedMs >= 0 ? Math.min(creditedMs, elapsed) : elapsed,
    counted: counted === true,
    recordedWin: recordedWin === true,
    verified: verified === true,
    undos: count(undos),
    hints: count(hints),
    mode: parseGameMode(mode),
  };
}
