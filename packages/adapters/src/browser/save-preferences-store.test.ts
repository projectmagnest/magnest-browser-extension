import { fakeBrowser } from '@webext-core/fake-browser';
import { BrowserSavePreferencesStore } from './save-preferences-store';

const store = () => new BrowserSavePreferencesStore(fakeBrowser.storage.local);

beforeEach(() => {
  fakeBrowser.reset();
});

describe('EXT-IMG-2, 4: the popup remembers the last choices', () => {
  it('has none the very first time', async () => {
    expect(await store().load('server-a')).toEqual({});
  });

  it('keeps the mode for every server, the collection per server', async () => {
    await store().save('server-a', { lastCollectionId: 'c-1', mode: 'original' });
    await store().save('server-b', { lastCollectionId: 'c-9' });

    expect(await store().load('server-a')).toEqual({ lastCollectionId: 'c-1', mode: 'original' });
    expect(await store().load('server-b')).toEqual({ lastCollectionId: 'c-9', mode: 'original' });
  });

  it('forgets the collection when Unsorted was chosen', async () => {
    await store().save('server-a', { lastCollectionId: 'c-1', mode: 'compressed' });
    await store().save('server-a', { mode: 'compressed' });

    expect(await store().load('server-a')).toEqual({ mode: 'compressed' });
  });

  it('reads damaged data as nothing', async () => {
    await fakeBrowser.storage.local.set({ savePreferences: { mode: 'huge', lastCollection: { a: 1, b: 'c-2' } } });

    expect(await store().load('a')).toEqual({});
    expect(await store().load('b')).toEqual({ lastCollectionId: 'c-2' });
  });
});
