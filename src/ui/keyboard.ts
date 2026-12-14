/**
 * Juego con teclado:
 * - flechas: mueven el cursor por la mesa;
 * - Enter: juega la carta señalada como un toque (al mejor destino; en el mazo, roba);
 * - Espacio: levanta las cartas desde la señalada; con cartas levantadas, Espacio o Enter las
 *   suelta en la pila señalada;
 * - Esc: suelta las cartas levantadas (y, si no hay, esconde el cursor);
 * - H: pista. Deshacer y rehacer (Ctrl+Z, Ctrl+Y) los maneja la app.
 * El cursor aparece con la primera tecla y se esconde al tocar la mesa con el dedo o el mouse.
 */
import type { Board } from './board';
import { moveCursor, type Direction } from './keyboard-nav';
import type { Session, Step } from './session';

export interface KeyboardCallbacks {
  session(): Session;
  play(step: Step): void;
  interrupt(): void;
  hint(): void;
  /** Texto para lectores de pantalla (región aria-live). */
  announce(text: string): void;
  /** La tecla no debe llegar a la mesa (hay un diálogo abierto, por ejemplo). */
  blocked(): boolean;
}

const ARROWS: Readonly<Record<string, Direction>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

/** Controles de formulario: ahí las teclas son del control, no de la mesa. */
function isFormField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Enter y Espacio sobre un botón o link lo activan: no robárselos. */
function isActivatable(target: EventTarget | null): boolean {
  return target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement;
}

export function attachKeyboard(board: Board, callbacks: KeyboardCallbacks): void {
  const announceCursor = (): void => {
    callbacks.announce(board.describeCursor());
  };

  const pick = (): void => {
    const cursor = board.keyboardCursor;
    const session = callbacks.session();
    if (!cursor || cursor.index < 0 || !session.canDrag(cursor.pileId, cursor.index)) {
      if (cursor) board.shake(cursor.pileId, cursor.index);
      return;
    }
    board.setKeyboard(cursor, cursor);
    board.highlight(session.dropTargets(cursor.pileId, cursor.index));
  };

  const drop = (): void => {
    const cursor = board.keyboardCursor;
    const selection = board.keyboardSelection;
    if (!cursor || !selection) return;
    if (cursor.pileId === selection.pileId) {
      cancel();
      return;
    }
    const step = callbacks.session().drop(selection.pileId, selection.index, cursor.pileId);
    if (!step) {
      board.shake(cursor.pileId, cursor.index);
      return;
    }
    board.setKeyboard(cursor, null);
    callbacks.play(step);
  };

  const cancel = (): void => {
    if (board.keyboardSelection) {
      board.setKeyboard(board.keyboardCursor, null);
      board.highlight([]);
    } else {
      board.setKeyboard(null, null);
    }
  };

  const tap = (): void => {
    const cursor = board.keyboardCursor;
    if (!cursor) return;
    const step = callbacks.session().tap(cursor.pileId, cursor.index);
    if (step) callbacks.play(step);
    else board.shake(cursor.pileId, cursor.index);
  };

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || callbacks.blocked()) return;
    if (isFormField(event.target)) return;
    const direction = ARROWS[event.key];
    const session = callbacks.session();
    if (direction) {
      event.preventDefault();
      callbacks.interrupt();
      const next = moveCursor(session.layout, session.state, board.keyboardCursor, direction);
      board.setKeyboard(next, board.keyboardSelection);
      announceCursor();
      return;
    }
    if (event.key === 'Escape') {
      cancel();
      return;
    }
    if (event.key === 'h' || event.key === 'H') {
      callbacks.hint();
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && !isActivatable(event.target)) {
      event.preventDefault();
      // Sin cursor, la tecla solo lo hace aparecer.
      if (!board.keyboardCursor) {
        board.setKeyboard(moveCursor(session.layout, session.state, null, 'down'), null);
        announceCursor();
        return;
      }
      callbacks.interrupt();
      if (board.keyboardSelection) drop();
      else if (event.key === ' ') pick();
      else tap();
    }
  });

  // Tocar la mesa con el dedo o el mouse pasa a modo táctil: el cursor desaparece.
  board.element.addEventListener('pointerdown', () => {
    if (board.keyboardCursor) board.setKeyboard(null, null);
  });
}
