/**
 * Herramienta (no es un test): elige las semillas del camino del bosque
 * (`src/pwa/forest-path.ts`). Para cada tramo prueba semillas, mide cuántos nodos necesita el
 * solver para ganarlas y se queda con una según la dificultad buscada: en cada tramo de la
 * zona (bosque, montaña, cielo) la mano es más difícil que la anterior del mismo juego.
 * Tarda minutos; corre con `CURATE_PATH=1 npx vitest run curate-forest-path`.
 */
import { it } from 'vitest';
import {
  createSearch,
  freeCellRules,
  freeCellSuccessors,
  klondikeRules,
  klondikeSuccessors,
  seedFromBytes,
  spiderRules,
  spiderSuccessors,
  VERIFIED_SPIDER_2_SUITS,
  type FreeCellOptions,
  type KlondikeOptions,
  type Search,
  type SpiderOptions,
} from '../../src/engine';
import { PATH_SPECS } from '../../src/pwa/forest-path';

/** Salida directa de Node (el proyecto no incluye sus tipos; solo se usa `write`). */
const stdout = (globalThis as unknown as { process: { stdout: { write: (s: string) => void } } })
  .process.stdout;

const enabled = Number(import.meta.env['CURATE_PATH'] ?? 0) > 0;
/** Tramos a curar, p. ej. `CURATE_LEVELS=0-4` (para correr varios procesos en paralelo). */
const range = String(import.meta.env['CURATE_LEVELS'] ?? '0-99')
  .split('-')
  .map(Number);
const CANDIDATES = 5;
const MAX_TRIES = 25;
/** Presupuesto por mano; Spider de 2 palos (de la lista ya verificada) necesita más. */
const MAX_NODES = 50_000;
const MAX_NODES_SPIDER_2 = 150_000;
/** Resolución del conteo de nodos (pasos chicos: las manos fáciles se ganan en pocos). */
const STEP = 10;

function searchFor(variant: string, options: unknown, seed: string, maxNodes: number): Search {
  // Las opciones de PATH_SPECS son válidas para su juego (lo verifica forest-path.test.ts).
  switch (variant) {
    case 'klondike': {
      const o = options as KlondikeOptions;
      return createSearch(klondikeRules, klondikeRules.deal(seed, o), {
        maxNodes,
        successors: klondikeSuccessors,
      });
    }
    case 'freecell': {
      const o = options as FreeCellOptions;
      return createSearch(freeCellRules, freeCellRules.deal(seed, o), {
        maxNodes,
        successors: freeCellSuccessors,
      });
    }
    default: {
      const o = options as SpiderOptions;
      return createSearch(spiderRules, spiderRules.deal(seed, o), {
        maxNodes,
        successors: spiderSuccessors,
      });
    }
  }
}

/** Nodos para resolver (con resolución de STEP), o null si no se resolvió. */
function effort(variant: string, options: unknown, seed: string, maxNodes: number): number | null {
  const search = searchFor(variant, options, seed, maxNodes);
  let nodes = 0;
  for (;;) {
    const status = search.step(STEP);
    if (status.kind === 'searching') {
      nodes = status.nodes;
      continue;
    }
    return status.kind === 'solved' ? nodes + STEP : null;
  }
}

it.skipIf(!enabled)(
  'curar el camino del bosque',
  () => {
    const chosen: string[] = [];
    // Cuántas veces apareció ya cada juego+opciones: la dificultad sube con cada aparición.
    const seen = new Map<string, number>();
    PATH_SPECS.forEach((spec, level) => {
      const key = `${spec.variant}:${JSON.stringify(spec.options)}`;
      const nth = seen.get(key) ?? 0;
      seen.set(key, nth + 1);
      if (level < (range[0] ?? 0) || level > (range[1] ?? 99)) return;
      const found: { seed: string; nodes: number }[] = [];
      const spider2 = spec.variant === 'spider' && (spec.options as SpiderOptions).suits === 2;
      const budget = spider2 ? MAX_NODES_SPIDER_2 : MAX_NODES;
      const pool = spider2
        ? VERIFIED_SPIDER_2_SUITS.slice(0, 4)
        : Array.from({ length: MAX_TRIES }, (_, i) =>
            seedFromBytes(new Uint8Array([0xf0, level, i & 0xff, i >> 8, 0x3c, 0x5a, 0x21])),
          );
      for (const seed of pool) {
        if (found.length >= CANDIDATES) break;
        const nodes = effort(spec.variant, spec.options, seed, budget);
        if (nodes !== null) found.push({ seed, nodes });
      }
      found.sort((a, b) => a.nodes - b.nodes);
      // Primera aparición: la más fácil; segunda: la del medio; tercera: la más difícil.
      const index = Math.min(found.length - 1, Math.floor((nth * (found.length - 1)) / 2));
      const pick = found[Math.max(0, index)];
      // stdout directo: Vitest oculta console.log de los tests que pasan.
      stdout.write(
        `LEVEL ${String(level)} ${spec.variant} ${JSON.stringify(spec.options)} -> ${pick?.seed ?? 'NINGUNA'} (${String(pick?.nodes ?? 0)} nodos; candidatos ${String(found.length)})\n`,
      );
      chosen.push(pick?.seed ?? '');
    });
    stdout.write(`PATH_SEEDS ${JSON.stringify(chosen)}\n`);
  },
  24 * 60 * 60 * 1000,
);
