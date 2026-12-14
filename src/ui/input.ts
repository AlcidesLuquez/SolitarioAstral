/**
 * Interacción con Pointer Events (mouse, dedo y lápiz con el mismo código):
 * - tocar una carta la manda al mejor destino legal; tocar el mazo roba o recicla;
 * - arrastrar levanta la carta y las de arriba, resalta los destinos legales y, al soltar en
 *   un lugar ilegal, las cartas vuelven con un rebote suave. Sin alertas ni modales.
 */
import type { Board } from './board';
import { bestDropTarget } from './geometry';
import type { Session, Step } from './session';

/**
 * Cuánto tiene que correrse el puntero para que deje de ser un toque y pase a ser un arrastre.
 * Con el dedo un toque normal se corre varios píxeles: con 6 px, en el iPhone muchos toques se
 * tomaban como arrastres cortos y la carta volvía a su lugar como si la jugada no valiera.
 */
const DRAG_THRESHOLD_PX = { mouse: 6, touch: 12 } as const;
/** Un arrastre más corto que esto que no cae en un destino legal se toma como toque. */
const TAP_SLOP_PX = 28;

export interface InputCallbacks {
  session(): Session;
  play(step: Step, mode: 'animate'): void;
  /** Se llama antes de cada interacción: termina animaciones encadenadas pendientes. */
  interrupt(): void;
  /**
   * La jugada no vale (para explicarlo en práctica): se soltó sobre `toPileId`, o se tocó una
   * carta que no tiene ningún destino (`toPileId` null).
   */
  illegal?(fromPileId: string, index: number, toPileId: string | null): void;
}

interface Press {
  readonly pointerId: number;
  readonly pileId: string;
  readonly index: number;
  readonly startX: number;
  readonly startY: number;
  readonly draggable: boolean;
  readonly threshold: number;
  readonly targets: readonly string[];
  dragging: boolean;
  dx: number;
  dy: number;
}

export function attachInput(board: Board, callbacks: InputCallbacks): void {
  const root = board.element;
  let press: Press | null = null;

  // iOS Safari no siempre respeta `touch-action: none`: dos toques rápidos sobre una carta
  // hacían zoom y la mesa quedaba agrandada sin forma de volver. Cancelar el `touchend` evita
  // el zoom por doble toque (y el clic sintético, que la mesa no usa: todo va por Pointer
  // Events); `gesturestart` es el pellizco de iOS, que en la mesa tampoco tiene sentido.
  root.addEventListener(
    'touchend',
    (event) => {
      if (event.cancelable) event.preventDefault();
    },
    { passive: false },
  );
  root.addEventListener('gesturestart', (event) => {
    event.preventDefault();
  });

  root.addEventListener('pointerdown', (event) => {
    if (press !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    // Si la página quedó con zoom (pellizco u otro camino), el toque la devuelve a su tamaño
    // y no juega: con zoom las coordenadas del toque pueden no coincidir con la carta que se ve.
    if (isZoomed()) {
      resetZoom();
      return;
    }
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
      threshold: event.pointerType === 'mouse' ? DRAG_THRESHOLD_PX.mouse : DRAG_THRESHOLD_PX.touch,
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
    if (!press.dragging && Math.hypot(dx, dy) < press.threshold) return;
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
        return;
      }
      // Arrastre corto sin destino: era un toque con el dedo un poco corrido.
      const tap =
        !cancelled && Math.hypot(current.dx, current.dy) < TAP_SLOP_PX
          ? session.tap(current.pileId, current.index)
          : null;
      if (tap) {
        board.release(current.pileId, current.index);
        callbacks.play(tap, 'animate');
      } else {
        board.settle(current.pileId, current.index, current.dx, current.dy);
        // ¿Sobre qué pila se soltó? Si es otra, la jugada no valía ahí.
        const over =
          !cancelled && lead && zones
            ? bestDropTarget(
                lead,
                [...zones.keys()].filter((id) => id !== current.pileId),
                zones,
              )
            : null;
        if (over) callbacks.illegal?.(current.pileId, current.index, over);
      }
      return;
    }
    if (cancelled) return;
    const step = session.tap(current.pileId, current.index);
    if (step) callbacks.play(step, 'animate');
    else {
      board.shake(current.pileId, current.index);
      if (current.index >= 0) callbacks.illegal?.(current.pileId, current.index, null);
    }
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

function isZoomed(): boolean {
  const scale = window.visualViewport?.scale ?? 1;
  return scale > 1.01;
}

/** iOS: reescribir el viewport hace que Safari vuelva a la escala inicial. */
function resetZoom(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  const content = meta.content;
  meta.content = `${content}, minimum-scale=1`;
  window.requestAnimationFrame(() => {
    meta.content = content;
  });
}
