import type { PendingSave } from '@magnest-ext/core';
import { IDBFactory } from 'fake-indexeddb';
import { IndexedDbPendingSaveStore } from './pending-save-store';

const save = (id: string, overrides: Partial<PendingSave> = {}): PendingSave => ({
  id,
  idempotencyKey: `key-${id}`,
  createdAt: 1,
  serverKey: 'server',
  pageUrl: 'https://photos.example/',
  imageUrl: 'https://img.example/a.jpg',
  fileName: 'a.jpg',
  view: { kind: 'cannot-save-here' },
  ...overrides,
});

describe('EXT-IMG-1: pending saves outlive the service worker', () => {
  it('keeps a save with its image, also for a new store on the same database', async () => {
    const factory = new IDBFactory();
    const bytes = Uint8Array.from([1, 2, 3]);
    await new IndexedDbPendingSaveStore(factory).put(save('a'), bytes);

    const again = new IndexedDbPendingSaveStore(factory);
    expect(await again.get('a')).toEqual({ save: save('a'), bytes });
    expect(await again.list()).toEqual([save('a')]);
  });

  it('changes a save and keeps its image; deletes it', async () => {
    const store = new IndexedDbPendingSaveStore(new IDBFactory());
    const bytes = Uint8Array.from([9]);
    await store.put(save('a'), bytes);
    await store.put(save('b'));

    await store.update(save('a', { sent: { target: { kind: 'unsorted' }, mode: 'original' } }));
    await store.update(save('missing'));

    expect(await store.get('a')).toEqual({
      save: save('a', { sent: { target: { kind: 'unsorted' }, mode: 'original' } }),
      bytes,
    });
    expect(await store.get('b')).toEqual({ save: save('b') });
    expect(await store.get('missing')).toBeUndefined();

    await store.delete('a');
    expect(await store.get('a')).toBeUndefined();
  });

  it('ignores and removes records of another version', async () => {
    const factory = new IDBFactory();
    const store = new IndexedDbPendingSaveStore(factory);
    await store.put(save('a'));
    const db = await new Promise<IDBDatabase>((resolve) => {
      const opening = factory.open('magnest', 1);
      opening.onsuccess = () => {
        resolve(opening.result);
      };
    });
    await new Promise<void>((resolve) => {
      const transaction = db.transaction('pendingSaves', 'readwrite');
      transaction.objectStore('pendingSaves').put({ id: 'old', version: 0, save: {} });
      transaction.oncomplete = () => {
        resolve();
      };
    });

    expect(await store.get('old')).toBeUndefined();
    expect(await store.list()).toEqual([save('a')]);
    expect(await store.get('old')).toBeUndefined();
  });
});
