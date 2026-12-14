/**
 * Acceso a localStorage tolerante a fallos: modo privado, cuota llena o almacenamiento
 * deshabilitado nunca rompen el juego (simplemente no se guarda).
 */
export interface KeyValueStore {
  read(key: string): unknown;
  write(key: string, value: unknown): boolean;
  remove(key: string): void;
}

/** Prefijo con versión del esquema: un cambio incompatible sube el número y deja atrás lo viejo. */
export const STORAGE_PREFIX = 'solitario:v1:';

export function createStore(backend: Storage | null): KeyValueStore {
  return {
    read(key) {
      try {
        const raw = backend?.getItem(STORAGE_PREFIX + key);
        return raw ? (JSON.parse(raw) as unknown) : undefined;
      } catch {
        return undefined;
      }
    },
    write(key, value) {
      try {
        backend?.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
        return backend !== null;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        backend?.removeItem(STORAGE_PREFIX + key);
      } catch {
        // Sin almacenamiento disponible: no hay nada que borrar.
      }
    },
  };
}

/** localStorage si existe y se puede usar; si no, null (en Safari privado puede lanzar). */
export function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
