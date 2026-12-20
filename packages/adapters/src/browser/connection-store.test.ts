import { fakeBrowser } from '@webext-core/fake-browser';
import { BrowserConnectionStore } from './connection-store';

const store = () => new BrowserConnectionStore(fakeBrowser.storage.local);

beforeEach(() => {
  fakeBrowser.reset();
});

describe('EXT-QUEUE-1: stored connection', () => {
  it('is not connected when nothing is stored', async () => {
    expect(await store().load()).toEqual({ kind: 'not-connected' });
  });

  it('ignores stored data it does not understand', async () => {
    await fakeBrowser.storage.local.set({ connection: { kind: 'from-a-newer-version' } });

    expect(await store().load()).toEqual({ kind: 'not-connected' });
  });
});
