/**
 * Sesión de juego: une una variante, su historial y la lógica de interacción (toque, arrastre,
 * movimientos automáticos, deshacer/rehacer). No toca el DOM, así se testea con Vitest.
 *
 * La UI trabaja con la interfaz `Session`, sin tipos de variante: `createSession` captura los
 * tipos concretos de la variante adentro de la clausura.
 */
import {
  canRedo,
  canUndo,
  createHistory,
  pushState,
  redo,
  undo,
  type BaseMove,
  type GameState,
  type History,
  type LayoutDescriptor,
  type MoveView,
  type PileKind,
  type VariantRules,
} from '../engine';

type AnyState = GameState;

/** Estados a dibujar en orden: el resultado del move y, después, cada subida automática. */
export interface Step {
  readonly states: readonly AnyState[];
}

export interface Session {
  readonly variantId: string;
  readonly seed: string;
  readonly options: unknown;
  readonly layout: LayoutDescriptor;
  readonly state: AnyState;
  readonly autoFoundation: boolean;
  setAutoFoundation(enabled: boolean): void;
  canUndo(): boolean;
  canRedo(): boolean;
  undo(): Step | null;
  redo(): Step | null;
  /** Toque sobre la carta `index` de una pila (o sobre la pila, con `index` = -1). */
  tap(pileId: string, index: number): Step | null;
  /** Se puede levantar la carta `index` (y las de arriba) de esa pila. */
  canDrag(pileId: string, index: number): boolean;
  /** Pilas a las que se pueden soltar las cartas desde `index` hacia arriba. */
  dropTargets(pileId: string, index: number): readonly string[];
  drop(pileId: string, index: number, targetPileId: string): Step | null;
  /** Vista de un move (p. ej. una pista del solver); null si no es legal ahora. */
  describe(move: unknown): MoveView | null;
  /**
   * Todo está boca arriba, el mazo vacío y cada columna en orden descendente: subir todo a la
   * fundación es mecánico.
   */
  canAutoComplete(): boolean;
  /** Sube todas las cartas a la fundación (se deshace de una vez). */
  autoComplete(): Step | null;
  /** Registro de moves para guardar la partida (rehacer incluido). */
  snapshot(): MoveLog;
  /** La partida se reconstruyó desde `init.replay` (false si no había o era inválido). */
  readonly restored: boolean;
}

/** Moves desde el reparto y posición actual (cuántos están aplicados; el resto es rehacer). */
export interface MoveLog {
  readonly moves: readonly { readonly move: unknown; readonly auto: boolean }[];
  readonly cursor: number;
}

interface Entry<TOptions, TMove> {
  readonly state: GameState<TOptions>;
  /** Move que produjo este estado (null en el reparto). */
  readonly move: TMove | null;
  /** Estado producido por una subida automática (deshacer la salta junto con su move). */
  readonly auto: boolean;
}

/** Prioridad de destino al tocar una carta: fundación, columna con cartas, celda, columna vacía. */
function targetRank(kind: PileKind, empty: boolean): number {
  switch (kind) {
    case 'foundation':
      return 0;
    case 'tableau':
      return empty ? 3 : 1;
    case 'freecell':
      return 2;
    case 'stock':
    case 'waste':
      return 4;
  }
}

export interface SessionInit {
  readonly seed: string;
  /** Opciones sin validar (de la UI o de almacenamiento): inválidas → las de la variante. */
  readonly options?: unknown;
  readonly autoFoundation?: boolean;
  /** Partida guardada: se reaplica move por move validando cada uno. */
  readonly replay?: MoveLog;
}

/**
 * Reconstruye el historial reaplicando un registro guardado. Devuelve null si algún move no es
 * legal (guardado corrupto o de otra versión de las reglas): en ese caso se empieza de cero.
 */
function replayLog<TOptions, TMove extends BaseMove>(
  rules: VariantRules<TOptions, TMove>,
  initial: GameState<TOptions>,
  log: MoveLog,
): History<Entry<TOptions, TMove>> | null {
  if (!Number.isInteger(log.cursor) || log.cursor < 0 || log.cursor > log.moves.length) {
    return null;
  }
  let history: History<Entry<TOptions, TMove>> = createHistory({
    state: initial,
    move: null,
    auto: false,
  });
  try {
    for (const { move: raw, auto } of log.moves) {
      if (typeof raw !== 'object' || raw === null || typeof auto !== 'boolean') return null;
      // Dato externo: se acepta como move solo si las reglas lo dan por legal.
      const move = raw as TMove;
      if (!rules.isLegal(history.present.state, move)) return null;
      const state = rules.apply(history.present.state, move);
      history = pushState(history, { state, move, auto });
    }
  } catch {
    // Un objeto con forma inesperada puede hacer fallar a las reglas: guardado inválido.
    return null;
  }
  for (let i = log.moves.length; i > log.cursor; i--) history = undo(history);
  return history;
}

export function createSession<TOptions, TMove extends BaseMove>(
  rules: VariantRules<TOptions, TMove>,
  init: SessionInit,
): Session {
  const validated = init.options === undefined ? null : rules.validateOptions(init.options);
  const options: TOptions = validated?.ok ? validated.options : rules.defaultOptions;
  const layout = rules.layout(options);
  let autoFoundation = init.autoFoundation ?? true;
  const initial = rules.deal(init.seed, options);
  const replayed = init.replay ? replayLog(rules, initial, init.replay) : null;
  let history: History<Entry<TOptions, TMove>> =
    replayed ?? createHistory({ state: initial, move: null, auto: false });

  const present = (): GameState<TOptions> => history.present.state;

  const pileSize = (state: GameState<TOptions>, id: string): number =>
    state.piles.find((p) => p.id === id)?.cards.length ?? 0;

  /** Moves de transferencia que levantan exactamente las cartas desde `index`. */
  function transfersFrom(pileId: string, index: number): { move: TMove; view: MoveView }[] {
    const state = present();
    const count = pileSize(state, pileId) - index;
    if (index < 0 || count < 1) return [];
    const result: { move: TMove; view: MoveView }[] = [];
    for (const move of rules.legalMoves(state)) {
      const view = rules.describeMove(state, move);
      if (view.tapPile === undefined && view.from === pileId && view.count === count) {
        result.push({ move, view });
      }
    }
    return result;
  }

  /** Move a la fundación de la carta de menor rango que pueda subir (para autocompletar). */
  function nextFoundationMove(state: GameState<TOptions>): TMove | null {
    let best: { move: TMove; rank: number } | null = null;
    for (const move of rules.legalMoves(state)) {
      const view = rules.describeMove(state, move);
      if (view.tapPile !== undefined || view.count !== 1 || view.to === null) continue;
      const target = state.piles.find((p) => p.id === view.to);
      const card = state.piles.find((p) => p.id === view.from)?.cards.at(-1);
      if (target?.kind !== 'foundation' || !card) continue;
      if (!best || card.rank < best.rank) best = { move, rank: card.rank };
    }
    return best?.move ?? null;
  }

  /** Aplica un move del usuario y, si corresponde, las subidas automáticas. */
  function commit(move: TMove): Step {
    const states: AnyState[] = [];
    let state = rules.apply(present(), move);
    history = pushState(history, { state, move, auto: false });
    states.push(state);
    if (autoFoundation) {
      for (const auto of rules.autoMoves(state)) {
        state = rules.apply(state, auto);
        history = pushState(history, { state, move: auto, auto: true });
        states.push(state);
      }
    }
    return { states };
  }

  return {
    variantId: rules.id,
    seed: init.seed,
    options,
    layout,
    get state() {
      return present();
    },
    get autoFoundation() {
      return autoFoundation;
    },
    setAutoFoundation(enabled) {
      autoFoundation = enabled;
    },
    canUndo: () => canUndo(history),
    canRedo: () => canRedo(history),
    undo() {
      if (!canUndo(history)) return null;
      // Revierte las subidas automáticas y el move del usuario que las provocó.
      while (history.present.auto && canUndo(history)) history = undo(history);
      history = undo(history);
      return { states: [present()] };
    },
    redo() {
      if (!canRedo(history)) return null;
      history = redo(history);
      while (history.future[0]?.auto === true) history = redo(history);
      return { states: [present()] };
    },
    tap(pileId, index) {
      const state = present();
      if (state.status !== 'playing') return null;
      // 1) Moves "de pila" (robar, reciclar, repartir).
      for (const move of rules.legalMoves(state)) {
        if (rules.describeMove(state, move).tapPile === pileId) return commit(move);
      }
      // 2) La carta tocada (con las de arriba) al mejor destino legal.
      const candidates = transfersFrom(pileId, index);
      let best: { move: TMove; rank: number } | null = null;
      const lead = state.piles.find((p) => p.id === pileId)?.cards[index];
      for (const { move, view } of candidates) {
        const target = state.piles.find((p) => p.id === view.to);
        if (!target) continue;
        let rank = targetRank(target.kind, target.cards.length === 0);
        // Desempate: entre columnas, preferir la del mismo palo (clave en Spider; en las
        // variantes de colores alternados nunca coincide).
        if (target.kind === 'tableau' && lead && target.cards.at(-1)?.suit === lead.suit) {
          rank -= 0.5;
        }
        if (best === null || rank < best.rank) best = { move, rank };
      }
      return best ? commit(best.move) : null;
    },
    canDrag(pileId, index) {
      return present().status === 'playing' && transfersFrom(pileId, index).length > 0;
    },
    dropTargets(pileId, index) {
      const targets = transfersFrom(pileId, index).map(({ view }) => view.to);
      return [...new Set(targets.filter((t): t is string => t !== null))];
    },
    drop(pileId, index, targetPileId) {
      const found = transfersFrom(pileId, index).find(({ view }) => view.to === targetPileId);
      return found ? commit(found.move) : null;
    },
    describe(move) {
      const state = present();
      if (typeof move !== 'object' || move === null) return null;
      // Move de afuera (el worker): se acepta solo si las reglas lo dan por legal.
      const candidate = move as TMove;
      try {
        return rules.isLegal(state, candidate) ? rules.describeMove(state, candidate) : null;
      } catch {
        return null;
      }
    },
    canAutoComplete() {
      const state = present();
      if (state.status !== 'playing') return false;
      for (const pile of state.piles) {
        if ((pile.kind === 'stock' || pile.kind === 'waste') && pile.cards.length > 0) return false;
        for (let i = 0; i < pile.cards.length; i++) {
          const card = pile.cards[i];
          if (!card?.faceUp) return false;
          const below = pile.cards[i - 1];
          if (pile.kind === 'tableau' && below && below.rank <= card.rank) return false;
        }
      }
      // Tiene que haber fundaciones que reciban cartas sueltas (en Spider no las hay).
      return nextFoundationMove(state) !== null;
    },
    autoComplete() {
      if (!this.canAutoComplete()) return null;
      const first = nextFoundationMove(present());
      if (!first) return null;
      const states: AnyState[] = [];
      let state = rules.apply(present(), first);
      history = pushState(history, { state, move: first, auto: false });
      states.push(state);
      for (let move = nextFoundationMove(state); move; move = nextFoundationMove(state)) {
        state = rules.apply(state, move);
        history = pushState(history, { state, move, auto: true });
        states.push(state);
      }
      return { states };
    },
    snapshot() {
      const entries = [...history.past, history.present, ...history.future].slice(1);
      return {
        moves: entries.map((e) => ({ move: e.move, auto: e.auto })),
        cursor: history.past.length,
      };
    },
    restored: replayed !== null,
  };
}
