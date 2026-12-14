/**
 * Tipos base del motor. Todo el estado es inmutable (`readonly`).
 *
 * El motor nunca produce texto para el usuario: los errores y estados son códigos
 * que la UI traduce (la app está en español y ruso).
 */

export const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'] as const;
export type Suit = (typeof SUITS)[number];

export type SuitColor = 'red' | 'black';

/** 1 = As, 11 = J, 12 = Q, 13 = K. */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export interface Card {
  /** Único dentro de una partida, también con varios mazos (p. ej. `KH`, `KH.1`). */
  readonly id: string;
  readonly suit: Suit;
  readonly rank: Rank;
  readonly faceUp: boolean;
}

export type PileKind = 'stock' | 'waste' | 'foundation' | 'tableau' | 'freecell';

export interface Pile {
  readonly id: string;
  readonly kind: PileKind;
  /** De abajo (índice 0) hacia arriba (último). */
  readonly cards: readonly Card[];
}

export type GameStatus = 'playing' | 'won';

export interface GameState<TOptions = unknown> {
  readonly variant: string;
  readonly options: Readonly<TOptions>;
  readonly seed: string;
  readonly piles: readonly Pile[];
  readonly moveCount: number;
  readonly status: GameStatus;
  /** Contadores propios de la variante (p. ej. redeals usados en Klondike). */
  readonly counters: Readonly<Record<string, number>>;
}

/** Cada variante define su unión discriminada de moves; todas tienen `type`. */
export interface BaseMove {
  readonly type: string;
}

/** Cómo se despliegan las cartas de una pila en la mesa. */
export type PileFan = 'none' | 'down' | 'right';

/**
 * Qué indica una pila vacía (el renderer dibuja una runa tenue):
 * fundación (As), solo Rey, cualquier carta, mazo o celda libre.
 */
export type EmptyHint = 'foundation' | 'king' | 'any' | 'stock' | 'cell';

export interface PileSlot {
  readonly pileId: string;
  readonly kind: PileKind;
  readonly emptyHint: EmptyHint;
  /** Posición en una grilla abstracta, en unidades de "ancho de carta" (columna) y "fila". */
  readonly column: number;
  readonly row: number;
  readonly fan: PileFan;
  /** Para waste de Klondike con robo de 3: cuántas cartas superiores se abren en abanico. */
  readonly maxVisibleFan?: number;
}

export interface LayoutDescriptor {
  /** Ancho total de la mesa en columnas de carta. */
  readonly columns: number;
  readonly slots: readonly PileSlot[];
  /**
   * Cuántas cartas solapadas por columna conviene poder mostrar sin comprimir (el renderer
   * achica las cartas para que entren). Por defecto, 5.
   */
  readonly fanDepth?: number;
}

/** Códigos de error de validación de opciones; la UI los traduce. */
export type OptionsErrorCode = 'invalid-type' | 'invalid-value';

export interface OptionsError {
  readonly code: OptionsErrorCode;
  /** Nombre de la opción problemática (clave técnica, no texto para el usuario). */
  readonly field: string;
}

export type OptionsResult<TOptions> =
  | { readonly ok: true; readonly options: TOptions }
  | { readonly ok: false; readonly errors: readonly OptionsError[] };

/**
 * Descripción genérica de un move para la UI, sin conocer la variante: qué cartas salen de qué
 * pila y adónde van. Así el renderer traduce toques y arrastres a moves concretos.
 */
export interface MoveView {
  /** Pila de la que salen las cartas (de arriba). */
  readonly from: string;
  /** Pila a la que llegan; `null` si van a varias (p. ej. repartir en Spider). */
  readonly to: string | null;
  /** Cuántas cartas se mueven. */
  readonly count: number;
  /** Moves "de pila" (robar, reciclar, repartir): se disparan tocando esta pila. */
  readonly tapPile?: string;
}

export interface VariantRules<TOptions, TMove extends BaseMove> {
  /** Identificador estable (`klondike`, `spider`, `freecell`); clave de i18n en la UI. */
  readonly id: string;
  readonly defaultOptions: Readonly<TOptions>;
  /** Valida y normaliza opciones venidas de afuera (UI, almacenamiento). */
  validateOptions(input: unknown): OptionsResult<TOptions>;
  deal(seed: string, options: TOptions): GameState<TOptions>;
  legalMoves(state: GameState<TOptions>): readonly TMove[];
  isLegal(state: GameState<TOptions>, move: TMove): boolean;
  /** Precondición: `isLegal(state, move)`. Devuelve un estado nuevo. */
  apply(state: GameState<TOptions>, move: TMove): GameState<TOptions>;
  /** Movimientos seguros a fundaciones, en el orden en que deben aplicarse. */
  autoMoves(state: GameState<TOptions>): readonly TMove[];
  isWon(state: GameState<TOptions>): boolean;
  layout(options: TOptions): LayoutDescriptor;
  /** Precondición: `isLegal(state, move)`. */
  describeMove(state: GameState<TOptions>, move: TMove): MoveView;
}

/** Para `switch` exhaustivos sobre uniones discriminadas. */
export function assertNever(value: never): never {
  throw new Error(`Valor inesperado: ${JSON.stringify(value)}`);
}
