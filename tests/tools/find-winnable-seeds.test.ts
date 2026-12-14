/**
 * Herramienta (no es un test): busca semillas ganables de Spider de 2 palos para la lista
 * pre-verificada de `src/engine/solver/verified-seeds.ts`. Tarda minutos; solo corre con
 * `FIND_SEEDS=<cantidad de intentos> npx vitest run find-winnable-seeds`.
 */
import { it } from 'vitest';
import { seedFromBytes, solve, spiderRules, spiderSuccessors } from '../../src/engine';

const attempts = Number(import.meta.env['FIND_SEEDS'] ?? 0);
const suits = Number(import.meta.env['FIND_SEEDS_SUITS'] ?? 2) as 1 | 2 | 4;
const maxNodes = Number(import.meta.env['FIND_SEEDS_NODES'] ?? 150_000);

it.skipIf(attempts <= 0)(
  'buscar semillas ganables',
  () => {
    const found: string[] = [];
    for (let i = 0; i < attempts; i++) {
      const seed = seedFromBytes(new Uint8Array([0x5e, suits, i & 0xff, i >> 8, 0x2a, 0x11, 0x07]));
      const result = solve(
        spiderRules,
        spiderRules.deal(seed, { suits, allowDealWithEmpty: false }),
        {
          maxNodes,
          successors: spiderSuccessors,
        },
      );
      if (result.kind === 'solved') {
        found.push(seed);
        console.log('SEED %s %d', seed, result.moves.length);
      }
    }
    console.log('FOUND %d/%d: %s', found.length, attempts, JSON.stringify(found));
  },
  24 * 60 * 60 * 1000,
);
