/**
 * Cliente del worker del solver. Un pedido nuevo cancela el anterior (se reinicia el worker:
 * la búsqueda es síncrona dentro del worker y no hay otra forma de cortarla).
 */
import type { BaseMove, GameState } from '../engine';
import type { SolverRequest, SolverResponse } from './solver-protocol';

type Pending = {
  readonly id: number;
  readonly resolve: (response: SolverResponse | null) => void;
};

export class SolverClient {
  private worker: Worker | null = null;
  private pending: Pending | null = null;
  private nextId = 1;

  private ensureWorker(): Worker | null {
    if (this.worker) return this.worker;
    try {
      const worker = new Worker(new URL('./solver.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.addEventListener('message', (event: MessageEvent<SolverResponse>) => {
        if (this.pending?.id !== event.data.id) return;
        const { resolve } = this.pending;
        this.pending = null;
        resolve(event.data);
      });
      worker.addEventListener('error', () => {
        this.cancel();
      });
      this.worker = worker;
      return worker;
    } catch {
      // Sin workers (navegador viejo o entorno restringido): no hay verificación ni pistas.
      return null;
    }
  }

  /** Cancela el pedido en curso, que se resuelve con null. */
  cancel(): void {
    if (!this.pending) return;
    this.pending.resolve(null);
    this.pending = null;
    this.worker?.terminate();
    this.worker = null;
  }

  private request(build: (id: number) => SolverRequest): Promise<SolverResponse | null> {
    this.cancel();
    const worker = this.ensureWorker();
    if (!worker) return Promise.resolve(null);
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending = { id, resolve };
      worker.postMessage(build(id));
    });
  }

  /** Semilla ganable verificada (o null si se canceló o no hay worker). */
  async winnable(
    variant: string,
    options: unknown,
    timeLimitMs: number,
  ): Promise<{ seed: string; verified: boolean } | null> {
    const response = await this.request((id) => ({
      id,
      kind: 'winnable',
      variant,
      options,
      timeLimitMs,
    }));
    return response?.kind === 'winnable' ? response : null;
  }

  async hint(
    state: GameState,
    timeLimitMs: number,
  ): Promise<{ move: BaseMove | null; solved: boolean } | null> {
    const response = await this.request((id) => ({ id, kind: 'hint', state, timeLimitMs }));
    return response?.kind === 'hint' ? response : null;
  }
}
