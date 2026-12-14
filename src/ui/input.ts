/**
 * Interacción con Pointer Events (mouse, dedo y lápiz con el mismo código):
 * - tocar una carta la manda al mejor destino legal; tocar el mazo roba o recicla;
 * - arrastrar levanta la carta y las de arriba, resalta los destinos legales y, al soltar en
 *   un lugar ilegal, las cartas vuelven con un rebote suave. Sin alertas ni modales.
 */
import type { Board } from './board';
import { bestDropTarget } from './geometry';
import type { Session, Step } from './session';

const DRAG_THRESHOLD_PX = 6;

export interface InputCallbacks {
  session(): Session;
  play(step: Step, mode: 'animate'): void;
  /** Se llama antes de cada interacción: termina animaciones encadenadas pendientes. */
  interrupt(): void;
}

interface Press {
  readonly pointerId: number;
  readonly pileId: string;
  readonly index: number;
  readonly startX: number;
  readonly startY: number;
  readonly draggable: boolean;
  readonly targets: readonly string[];
  dragging: boolean;
  dx: number;
  dy: number;
}

export function attachInput(board: Board, callbacks: InputCallbacks): void {
  const root = board.element;
  let press: Press | null = null;

  root.addEventListener('pointerdown', (event) => {
    if (press !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const hit = board.hit(event.target);
    if (!hit) return;
    callbacks.interrupt();
    const session = callbacks.session();
    const draggable = hit.index >= 0 && session.canDrag(hit.pileId, hit.index);
    const targets = draggable ? session.dropTargets(hit.pileId, hit.index) : [];
    press = {
      pointerId: event.pointerId,
      pileId: hit.pileId,
      index: hit.index,
      startX: event.clientX,
      startY: event.clientY,
      draggable,
      targets,
      dragging: false,
      dx: 0,
      dy: 0,
    };
    // Feedback inmediato al tocar: dónde puede ir la carta.
    board.highlight(targets);
    root.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  root.addEventListener('pointermove', (event) => {
    if (press?.pointerId !== event.pointerId || !press.draggable) return;
    const dx = event.clientX - press.startX;
    const dy = event.clientY - press.startY;
    if (!press.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    press.dragging = true;
    press.dx = dx;
    press.dy = dy;
    board.dragTo(press.pileId, press.index, dx, dy);
  });

  const finish = (event: PointerEvent, cancelled: boolean): void => {
    if (press?.pointerId !== event.pointerId) return;
    const current = press;
    press = null;
    board.highlight([]);
    if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId);
    const session = callbacks.session();

    if (current.dragging) {
      const lead = cancelled
        ? null
        : board.dragTo(current.pileId, current.index, current.dx, current.dy);
      const zones = board.currentGeometry?.zones;
      const target = lead && zones ? bestDropTarget(lead, current.targets, zones) : null;
      const step = target ? session.drop(current.pileId, current.index, target) : null;
      if (step) {
        board.release(current.pileId, current.index);
        callbacks.play(step, 'animate');
      } else {
        board.settle(current.pileId, current.index, current.dx, current.dy);
      }
      return;
    }
    if (cancelled) return;
    const step = session.tap(current.pileId, current.index);
    if (step) callbacks.play(step, 'animate');
    else board.shake(current.pileId, current.index);
  };

  root.addEventListener('pointerup', (event) => {
    finish(event, false);
  });
  root.addEventListener('pointercancel', (event) => {
    finish(event, true);
  });
  // iOS: evitar el menú contextual por pulsación larga sobre las cartas.
  root.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });
}
