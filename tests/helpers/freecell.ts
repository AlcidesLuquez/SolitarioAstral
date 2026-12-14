import {
  FC_FOUNDATIONS,
  FC_TABLEAUS,
  formatCards,
  freeCellIds,
  parseCards,
  type FreeCellState,
  type Pile,
} from '../../src/engine';

export interface FreeCellLayout {
  /** Contenido de cada celda ('' = vacía). La cantidad de celdas sale de `freeCells`. */
  readonly cells?: readonly string[];
  readonly freeCells?: number;
  readonly foundations?: readonly string[];
  readonly tableau?: readonly string[];
}

export function freecell(layout: FreeCellLayout = {}): FreeCellState {
  const cellCount = layout.freeCells ?? 4;
  const piles: Pile[] = [
    ...freeCellIds(cellCount).map((id, i): Pile => ({
      id,
      kind: 'freecell',
      cards: parseCards(layout.cells?.[i] ?? ''),
    })),
    ...FC_FOUNDATIONS.map((id, i): Pile => ({
      id,
      kind: 'foundation',
      cards: parseCards(layout.foundations?.[i] ?? ''),
    })),
    ...FC_TABLEAUS.map((id, i): Pile => ({
      id,
      kind: 'tableau',
      cards: parseCards(layout.tableau?.[i] ?? ''),
    })),
  ];
  return {
    variant: 'freecell',
    options: { freeCells: cellCount },
    seed: '0000000000',
    piles,
    moveCount: 0,
    status: 'playing',
    counters: {},
  };
}

export function fcCards(state: FreeCellState, id: string): string {
  const pile = state.piles.find((p) => p.id === id);
  if (!pile) throw new Error(`No existe la pila ${id}`);
  return formatCards(pile.cards);
}

/** Columnas llenas de relleno que no interactúan entre sí (para no dejar columnas vacías). */
export const FILLER = ['2C', '2S', '2D', '2H', '3C', '3S', '3D', '3H'];
