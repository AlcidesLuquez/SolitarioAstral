/** Worker del solver: las búsquedas nunca corren en el hilo de la interfaz. */
import { randomSeed } from './seed';
import type { SolverRequest, SolverResponse } from './solver-protocol';
import { findHint, findWinnable } from './solver-tasks';

// En un worker `self` es el DedicatedWorkerGlobalScope; la lib DOM lo tipa como Window.
const scope = self as unknown as DedicatedWorkerGlobalScope;
const clock = { now: () => performance.now() };
const pick = (n: number): number => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % n;

scope.addEventListener('message', (event: MessageEvent<SolverRequest>) => {
  const request = event.data;
  let response: SolverResponse;
  switch (request.kind) {
    case 'winnable': {
      const found = findWinnable(
        request.variant,
        request.options,
        request.timeLimitMs,
        clock,
        randomSeed,
        pick,
      );
      response = { id: request.id, kind: 'winnable', ...found };
      break;
    }
    case 'hint':
      response = {
        id: request.id,
        kind: 'hint',
        ...findHint(request.state, request.timeLimitMs, clock),
      };
      break;
  }
  scope.postMessage(response);
});
