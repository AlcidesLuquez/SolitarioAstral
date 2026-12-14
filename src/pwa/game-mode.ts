/**
 * Modo de la partida en curso (v2): normal, mano del día, desafío o tramo del camino del bosque.
 * Se guarda con la partida para retomarla en el mismo modo.
 */
import { isRecord } from './storage';

export type GameMode =
  | { readonly kind: 'normal' }
  | { readonly kind: 'daily'; readonly day: string; readonly moon?: 'full' | 'new' }
  | { readonly kind: 'challenge'; readonly id: string }
  | { readonly kind: 'path'; readonly level: number };

export const NORMAL_MODE: GameMode = { kind: 'normal' };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9-]{1,40}$/;

export function parseGameMode(value: unknown): GameMode {
  if (!isRecord(value)) return NORMAL_MODE;
  const { kind } = value;
  if (kind === 'daily' && typeof value['day'] === 'string' && DAY.test(value['day'])) {
    const moon = value['moon'];
    return moon === 'full' || moon === 'new'
      ? { kind, day: value['day'], moon }
      : { kind, day: value['day'] };
  }
  if (kind === 'challenge' && typeof value['id'] === 'string' && ID.test(value['id'])) {
    return { kind, id: value['id'] };
  }
  const level = value['level'];
  if (kind === 'path' && typeof level === 'number' && Number.isInteger(level) && level >= 0) {
    return { kind, level };
  }
  return NORMAL_MODE;
}
