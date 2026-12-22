import { connection } from '@magnest-ext/testing';
import { fakeBrowser } from '@webext-core/fake-browser';
import { BrowserConnectionStore, BrowserPendingSignInStore } from './connection-store';

const store = () => new BrowserConnectionStore(fakeBrowser.storage.local);
const pending = {
  mode: 'new' as const,
  address: 'nas',
  origin: 'https://nas',
  serverVersion: '0.2.0',
  redirectUri: 'https://x.chromiumapp.org/',
  state: 's',
  codeVerifier: 'v',
  startedAt: 1,
};

beforeEach(() => {
  fakeBrowser.reset();
});

describe('EXT-CONN-1, QUEUE-1: stored connection', () => {
  it('is not connected when nothing is stored', async () => {
    expect(await store().load()).toBeUndefined();
  });

  it('keeps the connection across service worker runs, and clears it', async () => {
    await store().save(connection());
    expect(await store().load()).toEqual(connection());

    await store().clear();
    expect(await store().load()).toBeUndefined();
  });

  it('keeps a signed-out connection without a token', async () => {
    const { token, ...signedOut } = connection();
    await store().save({ ...signedOut, status: 'signed-out' });

    expect(await store().load()).toEqual({ ...signedOut, status: 'signed-out' });
  });

  it.each([
    ['from a newer version', { version: 2, connection: connection() }],
    ['without addresses', { version: 1, connection: connection({ addresses: [] }) }],
    ['of the walking slice', { kind: 'not-connected' }],
  ])('ignores stored data %s', async (_case, stored) => {
    await fakeBrowser.storage.local.set({ connection: stored });

    expect(await store().load()).toBeUndefined();
  });
});

describe('EXT-CONN-5: pending revocations', () => {
  it('keeps tokens to end later, and forgets them', async () => {
    const revocation = { token: 'mgn_token', addresses: ['nas'], serverKey: 'key' };
    await store().saveRevocations([revocation]);
    expect(await store().loadRevocations()).toEqual([revocation]);

    await store().saveRevocations([]);
    expect(await store().loadRevocations()).toEqual([]);
    expect(await fakeBrowser.storage.local.get('pendingRevocations')).toEqual({});
  });

  it('drops entries it does not understand', async () => {
    await fakeBrowser.storage.local.set({ pendingRevocations: [{ token: 1 }, 'x'] });

    expect(await store().loadRevocations()).toEqual([]);
  });
});

describe('EXT-CONN-1: a started sign-in', () => {
  it('lives in session storage until it is cleared', async () => {
    const session = new BrowserPendingSignInStore(fakeBrowser.storage.session);
    await session.save(pending);
    expect(await session.load()).toEqual(pending);
    expect(await fakeBrowser.storage.local.get(null)).toEqual({});

    await session.clear();
    expect(await session.load()).toBeUndefined();
  });

  it('ignores stored data it does not understand', async () => {
    await fakeBrowser.storage.session.set({ pendingSignIn: { ...pending, mode: 'x' } });

    expect(await new BrowserPendingSignInStore(fakeBrowser.storage.session).load()).toBeUndefined();
  });
});
