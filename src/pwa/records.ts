/**
 * Récords personales por juego y desafíos superados (v2). Funciones puras; se guardan en la
 * clave `records`.
 */
import { isRecord } from './storage';

export interface Best {
  readonly score: number;
  readonly moves: number;
  readonly timeMs: number;
  readonly day: string;
}

export interface Records {
  /** Mejor puntaje por juego (solo partidas ganadas). */
  readonly best: Readonly<Record<string, Best>>;
  /** Desafíos superados: el mejor intento (menos movimientos). */
  readonly challenges: Readonly<Record<string, Best>>;
}

export const EMPTY_RECORDS: Records = { best: {}, challenges: {} };

/** Guarda un récord si mejora el anterior. Devuelve si fue nuevo. */
export function addBest(records: Records, variant: string, entry: Best): [Records, boolean] {
  const prev = records.best[variant];
  if (prev && prev.score >= entry.score) return [records, false];
  return [{ ...records, best: { ...records.best, [variant]: entry } }, true];
}

/** Marca un desafío superado; si ya estaba, queda el intento con menos movimientos. */
export function addChallenge(records: Records, id: string, entry: Best): Records {
  const prev = records.challenges[id];
  if (prev && prev.moves <= entry.moves) return records;
  return { ...records, challenges: { ...records.challenges, [id]: entry } };
}

function parseBest(value: unknown): Best | null {
  if (!isRecord(value)) return null;
  const { score, moves, timeMs, day } = value;
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!ok(score) || !ok(moves) || !ok(timeMs)) return null;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  return { score, moves, timeMs, day };
}

function parseTable(value: unknown): Record<string, Best> {
  const out: Record<string, Best> = {};
  if (!isRecord(value)) return out;
  for (const [key, raw] of Object.entries(value)) {
    const best = parseBest(raw);
    if (best && /^[a-z0-9-]{1,40}$/.test(key)) out[key] = best;
  }
  return out;
}

export function parseRecords(value: unknown): Records {
  if (!isRecord(value)) return EMPTY_RECORDS;
  return { best: parseTable(value['best']), challenges: parseTable(value['challenges']) };
}
