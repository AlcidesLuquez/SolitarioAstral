import { seedFromBytes } from '../engine';

/** Semilla nueva con azar criptográfico del dispositivo (fuera del motor, que es puro). */
export function randomSeed(): string {
  return seedFromBytes(crypto.getRandomValues(new Uint8Array(8)));
}
