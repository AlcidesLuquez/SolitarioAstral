import { describe, expect, it } from 'vitest';
import { parseSavedGame } from '../../src/pwa/saved-game';
import { DEFAULT_SETTINGS, parseSettings } from '../../src/pwa/settings';
import { createStore, STORAGE_PREFIX } from '../../src/pwa/storage';

class MemoryStorage implements Storage {
  readonly map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

class BrokenStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new Error('SecurityError');
  }
  override setItem(): void {
    throw new Error('QuotaExceededError');
  }
}

describe('almacenamiento', () => {
  it('guarda JSON con prefijo versionado y lo lee', () => {
    const backend = new MemoryStorage();
    const store = createStore(backend);
    expect(store.write('x', { a: 1 })).toBe(true);
    expect(backend.getItem(`${STORAGE_PREFIX}x`)).toBe('{"a":1}');
    expect(store.read('x')).toEqual({ a: 1 });
    store.remove('x');
    expect(store.read('x')).toBeUndefined();
  });

  it('JSON corrupto se lee como ausente', () => {
    const backend = new MemoryStorage();
    backend.setItem(`${STORAGE_PREFIX}x`, '{roto');
    expect(createStore(backend).read('x')).toBeUndefined();
  });

  it('si el almacenamiento falla o no existe, no lanza', () => {
    const broken = createStore(new BrokenStorage());
    expect(broken.write('x', 1)).toBe(false);
    expect(broken.read('x')).toBeUndefined();
    const none = createStore(null);
    expect(none.write('x', 1)).toBe(false);
    expect(none.read('x')).toBeUndefined();
    expect(() => {
      none.remove('x');
    }).not.toThrow();
  });
});

describe('esquemas guardados', () => {
  it('partida válida', () => {
    const saved = parseSavedGame({
      variant: 'klondike',
      seed: 'ABCDEFGHJK',
      options: { draw: 3 },
      moves: [{ move: { type: 'draw' }, auto: false }],
      cursor: 1,
      elapsedMs: 5000,
      counted: true,
      recordedWin: false,
    });
    expect(saved).toMatchObject({ variant: 'klondike', cursor: 1, elapsedMs: 5000, counted: true });
  });

  it('partida con forma inválida → null', () => {
    expect(parseSavedGame(null)).toBeNull();
    expect(parseSavedGame({ variant: 1, seed: 'x', moves: [], cursor: 0 })).toBeNull();
    expect(
      parseSavedGame({ variant: 'k', seed: 'x', moves: [{ move: {} }], cursor: 0 }),
    ).toBeNull();
  });

  it('campos opcionales con valores por defecto', () => {
    const saved = parseSavedGame({ variant: 'k', seed: 's', moves: [], cursor: 0, elapsedMs: -3 });
    expect(saved).toMatchObject({
      elapsedMs: 0,
      creditedMs: 0,
      counted: false,
      recordedWin: false,
    });
    // Sin creditedMs (guardado viejo): lo jugado se da por contado.
    const old = parseSavedGame({ variant: 'k', seed: 's', moves: [], cursor: 0, elapsedMs: 9000 });
    expect(old?.creditedMs).toBe(9000);
    const partial = parseSavedGame({
      variant: 'k',
      seed: 's',
      moves: [],
      cursor: 0,
      elapsedMs: 9000,
      creditedMs: 4000,
    });
    expect(partial?.creditedMs).toBe(4000);
  });

  it('ajustes: valores inválidos vuelven al defecto', () => {
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ locale: 'fr', autoFoundation: 'si', variant: 3 })).toEqual(
      DEFAULT_SETTINGS,
    );
    expect(parseSettings({ showTimer: true, sound: 1, largeIndices: true })).toMatchObject({
      showTimer: true,
      sound: false,
      largeIndices: true,
      winnableOnly: false,
    });
    expect(parseSettings({ dimBlocked: false }).dimBlocked).toBe(false);
    expect(parseSettings({ dimBlocked: 'no' }).dimBlocked).toBe(true);
    expect(parseSettings({ locale: 'ru', autoFoundation: false, variant: 'spider' })).toMatchObject(
      {
        locale: 'ru',
        autoFoundation: false,
        variant: 'spider',
      },
    );
  });
});
