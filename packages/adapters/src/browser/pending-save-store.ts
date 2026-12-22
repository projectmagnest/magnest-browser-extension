import type { PendingSave, PendingSaveStore } from '@magnest-ext/core';

const DATABASE = 'magnest';
const SAVES = 'pendingSaves';
/** Bumped when the stored shape changes; records of another version are ignored and removed. */
const VERSION = 1;

interface StoredSave {
  readonly id: string;
  readonly version: number;
  readonly save: PendingSave;
  readonly bytes?: Uint8Array;
}

/**
 * Keeps pending saves with their image in IndexedDB (pass `indexedDB`): the service worker may stop while the popup
 * is open, `storage.session` holds only 10 MB, and images can be larger. The database belongs to the extension's
 * origin; web pages cannot read it. Database and store names: packages/adapters/docs/browser.md.
 */
export class IndexedDbPendingSaveStore implements PendingSaveStore {
  private opened: Promise<IDBDatabase> | undefined;

  constructor(private readonly factory: IDBFactory) {}

  async put(save: PendingSave, bytes?: Uint8Array): Promise<void> {
    const record: StoredSave = bytes
      ? { id: save.id, version: VERSION, save, bytes }
      : { id: save.id, version: VERSION, save };
    await this.run('readwrite', (store) => store.put(record));
  }

  async update(save: PendingSave): Promise<void> {
    const db = await this.db();
    const transaction = db.transaction(SAVES, 'readwrite');
    const store = transaction.objectStore(SAVES);
    const current = await request<unknown>(store.get(save.id));
    if (isStored(current)) store.put({ ...current, save } satisfies StoredSave);
    await done(transaction);
  }

  async get(id: string): Promise<{ readonly save: PendingSave; readonly bytes?: Uint8Array } | undefined> {
    const stored = await this.run<unknown>('readonly', (store) => store.get(id));
    if (!isStored(stored)) return undefined;
    return stored.bytes ? { save: stored.save, bytes: stored.bytes } : { save: stored.save };
  }

  async delete(id: string): Promise<void> {
    await this.run('readwrite', (store) => store.delete(id));
  }

  async list(): Promise<readonly PendingSave[]> {
    const all = await this.run<unknown[]>('readonly', (store) => store.getAll());
    const valid = all.filter(isStored);
    // Records of another version can never be finished: remove them, so they do not take room.
    const stale = all
      .filter((record) => !isStored(record))
      .map(idOf)
      .filter((id) => id !== undefined);
    await Promise.all(stale.map((id) => this.delete(id)));
    return valid.map((record) => record.save);
  }

  private async run<T>(mode: IDBTransactionMode, call: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.db();
    const transaction = db.transaction(SAVES, mode);
    const result = request<T>(call(transaction.objectStore(SAVES)));
    await done(transaction);
    return result;
  }

  private db(): Promise<IDBDatabase> {
    this.opened ??= new Promise((resolve, reject) => {
      const opening = this.factory.open(DATABASE, 1);
      opening.onupgradeneeded = () => {
        opening.result.createObjectStore(SAVES, { keyPath: 'id' });
      };
      opening.onsuccess = () => {
        resolve(opening.result);
      };
      opening.onerror = () => {
        this.opened = undefined;
        reject(opening.error ?? new Error('IndexedDB could not be opened'));
      };
    });
    return this.opened;
  }
}

function request<T>(call: IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    call.onsuccess = () => {
      resolve(call.result as T);
    };
    call.onerror = () => {
      reject(call.error ?? new Error('IndexedDB request failed'));
    };
  });
}

function done(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onerror = () => {
      reject(transaction.error ?? new Error('IndexedDB transaction failed'));
    };
    transaction.onabort = () => {
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}

function isStored(value: unknown): value is StoredSave {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  const save = record['save'] as Record<string, unknown> | null | undefined;
  return (
    record['version'] === VERSION &&
    typeof record['id'] === 'string' &&
    typeof save === 'object' &&
    save !== null &&
    save['id'] === record['id'] &&
    typeof save['idempotencyKey'] === 'string' &&
    typeof save['createdAt'] === 'number' &&
    (record['bytes'] === undefined || record['bytes'] instanceof Uint8Array)
  );
}

function idOf(value: unknown): string | undefined {
  const id = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)['id'] : undefined;
  return typeof id === 'string' ? id : undefined;
}
