/**
 * Copias internas del progreso en IndexedDB: un almacenamiento distinto de localStorage, para
 * recuperarse si los datos se dañan. Nunca lanza ni deja esperando: si IndexedDB no está o no
 * responde, la app sigue sin copias.
 */
import {
  newestFirst,
  parseBackup,
  planSnapshot,
  recoverFrom,
  unreadableKeys,
  type Backup,
  type Snapshot,
} from './backup';
import { localDay } from './progress';
import { isRecord, type KeyValueStore } from './storage';

const DB_NAME = 'solitario-copias';
const STORE_NAME = 'copias';
const TIMEOUT_MS = 1500;

export interface SnapshotStore {
  /** Copias válidas, de la más nueva a la más vieja. */
  list(): Promise<readonly Snapshot[]>;
  /** Guarda la copia del día y descarta las que sobran. */
  save(backup: Backup): Promise<boolean>;
  /** Guarda una copia con un nombre fijo. */
  put(snapshot: Snapshot): Promise<boolean>;
}

/** Nunca rechaza: si el trabajo falla o tarda demasiado, resuelve con `fallback`. */
function settleWithin<T>(work: Promise<T>, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(fallback);
    }, TIMEOUT_MS);
    const finish = (value: T): void => {
      clearTimeout(timer);
      resolve(value);
    };
    work.then(finish, () => {
      finish(fallback);
    });
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(new Error('IndexedDB no disponible'));
    };
  });
}

/** Ejecuta una transacción y resuelve cuando terminó (en escritura, ya guardada). */
async function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => () => T,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const result = run(tx.objectStore(STORE_NAME));
      tx.oncomplete = () => {
        resolve(result());
      };
      tx.onabort = () => {
        reject(new Error('Falló la transacción de copias'));
      };
    });
  } finally {
    db.close();
  }
}

function parseSnapshots(rows: readonly unknown[]): readonly Snapshot[] {
  const out: Snapshot[] = [];
  for (const row of rows) {
    if (!isRecord(row) || typeof row['id'] !== 'string') continue;
    const backup = parseBackup(row['backup']);
    if (typeof backup !== 'string') out.push({ id: row['id'], backup });
  }
  return newestFirst(out);
}

function readAll(): Promise<readonly Snapshot[]> {
  return transact('readonly', (s) => {
    const request: IDBRequest<unknown[]> = s.getAll();
    return () => parseSnapshots(request.result);
  });
}

function writeAll(put: readonly Snapshot[], remove: readonly string[]): Promise<boolean> {
  return transact('readwrite', (s) => {
    for (const snapshot of put) s.put(snapshot);
    for (const id of remove) s.delete(id);
    return () => true;
  });
}

export function createSnapshotStore(): SnapshotStore {
  // Las escrituras van de a una: cada una decide según las copias que ya hay.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = (work: () => Promise<boolean>): Promise<boolean> => {
    const next = queue.then(() => settleWithin(work(), false));
    queue = next;
    return next;
  };
  return {
    list: () => settleWithin(readAll(), []),
    save: (backup) =>
      enqueue(async () => {
        const plan = planSnapshot(await readAll(), localDay(new Date(backup.createdAt)), backup);
        return writeAll(plan.put, plan.remove);
      }),
    put: (snapshot) => enqueue(() => writeAll([snapshot], [])),
  };
}

/** Al abrir: si falta o está dañado algo guardado, lo completa con la última copia interna. */
export async function recoverDamaged(
  store: KeyValueStore,
  snapshots: SnapshotStore,
): Promise<boolean> {
  if (unreadableKeys(store).length === 0) return false;
  const latest = (await snapshots.list())[0];
  return latest ? recoverFrom(store, latest.backup) : false;
}

/** Pide que el navegador no borre los datos por falta de espacio o de uso. Puede negarse. */
export async function requestPersistence(): Promise<boolean> {
  try {
    // Los tipos del DOM dan `storage` por seguro; algunos navegadores no lo tienen.
    const nav: Partial<Pick<Navigator, 'storage'>> = navigator;
    if (!nav.storage) return false;
    return (await nav.storage.persisted()) || (await nav.storage.persist());
  } catch {
    return false;
  }
}
