import {
  coreApi,
  createServerKeyPair,
  serverInfo,
  tokenGrant,
  tokenInfo,
  type ServerKeyPair,
} from '@magnest-ext/testing';
import { fakeBrowser } from '@webext-core/fake-browser';
import { FakeImageTools } from '@magnest-ext/testing';
import { IDBFactory } from 'fake-indexeddb';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { FakeSavingBrowser } from '../test/fake-saving-browser';
import { createBackground } from './container';

const ORIGIN = 'http://127.0.0.1:59123';
const REDIRECT_URI = 'https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/';
const server = setupServer();
let key: ServerKeyPair;
let validTokens: Set<string>;
const exchanges: unknown[] = [];

beforeAll(async () => {
  key = await createServerKeyPair();
  server.listen({ onUnhandledFrame: 'bypass' });
});
beforeEach(() => {
  fakeBrowser.reset();
  validTokens = new Set(['mgn_token']);
  exchanges.length = 0;
  // Only the HTTP origin has handlers; HTTPS goes to the network and finds nothing on this unused port (refused).
  server.use(
    coreApi(ORIGIN).serverInfo(serverInfo({ identity: { algorithm: 'ed25519', publicKey: key.publicKey } })),
    coreApi(ORIGIN).identityProof(key),
    coreApi(ORIGIN).tokenExchange(tokenGrant(key), exchanges),
    ...coreApi(ORIGIN).token(validTokens, tokenInfo()),
  );
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const background = () =>
  createBackground({
    storage: fakeBrowser.storage.local,
    sessionStorage: fakeBrowser.storage.session,
    fetch: (...args) => fetch(...args),
    crypto: globalThis.crypto,
    config: { platform: 'chrome', redirectUri: REDIRECT_URI },
    now: () => Date.now(),
    indexedDB: new IDBFactory(),
    savingBrowser: new FakeSavingBrowser(),
    images: new FakeImageTools(),
  });

/** What the server's page does when the user presses "Connect": back to the extension with a code and the state. */
function approve(authorizeUrl: string): { kind: 'redirect'; url: string } {
  const state = new URL(authorizeUrl).searchParams.get('state') ?? '';
  return { kind: 'redirect', url: `${REDIRECT_URI}?code=one-time&state=${encodeURIComponent(state)}` };
}

async function connect(api = background().api) {
  const started = await api.startConnect('127.0.0.1:59123');
  if (started.kind !== 'sign-in') throw new Error(`not started: ${started.kind}`);
  return { api, started, finished: await api.finishConnect(approve(started.authorizeUrl)) };
}

describe('background API wired to real use cases and adapters', () => {
  it('EXT-QUEUE-1: is not connected after the installation', async () => {
    expect(await background().api.getConnectionState()).toEqual({ kind: 'not-connected' });
  });

  it('EXT-CONN-1, 4: connects with the code flow and PKCE, after a real Ed25519 identity proof', async () => {
    const { api, started, finished } = await connect();

    const url = new URL(started.authorizeUrl);
    expect(url.origin + url.pathname).toBe(`${ORIGIN}/connect`);
    expect(url.searchParams.get('redirect_uri')).toBe(REDIRECT_URI);
    expect(exchanges).toEqual([
      expect.objectContaining({ grantType: 'authorization_code', code: 'one-time', redirectUri: REDIRECT_URI }),
    ]);
    expect(finished).toMatchObject({ kind: 'connected', state: { kind: 'connected', addresses: ['127.0.0.1:59123'] } });
    expect(await api.getConnectionState()).toMatchObject({ kind: 'connected', user: { displayName: 'Alex' } });
    expect(JSON.stringify(await fakeBrowser.storage.session.get(null))).toBe('{}');
  });

  it('EXT-CONN-1: the PKCE verifier matches the challenge the server saw', async () => {
    const { started } = await connect();
    const verifier = (exchanges[0] as { codeVerifier: string }).codeVerifier;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const challenge = Buffer.from(digest).toString('base64url');

    expect(new URL(started.authorizeUrl).searchParams.get('code_challenge')).toBe(challenge);
  });

  it('EXT-CONN-4: refuses a server that cannot sign with the key of the token', async () => {
    const impostor = await createServerKeyPair();
    server.use(coreApi(ORIGIN).identityProof(impostor));

    const { api, finished } = await connect();

    expect(finished).toEqual({ kind: 'failed' });
    expect(await api.getConnectionState()).toEqual({ kind: 'not-connected' });
  });

  it('EXT-CONN-2, QUEUE-1: checks the addresses and the token', async () => {
    const { api } = await connect();

    expect(await api.checkConnection()).toMatchObject({
      inUse: '127.0.0.1:59123',
      libraryUrl: `${ORIGIN}/`,
      checks: [{ address: '127.0.0.1:59123', status: 'in-use', local: true }],
    });
  });

  it('EXT-CONN-5, QUEUE-5: notices a sign-out in the web app', async () => {
    const { api } = await connect();
    validTokens.clear();

    expect((await api.checkConnection()).state.kind).toBe('signed-out');
  });

  it('EXT-CONN-5: signs out on the server, and later when it was unreachable', async () => {
    const { api } = await connect();
    server.use(http.delete(`${ORIGIN}/api/v1/auth/token`, () => HttpResponse.error()));

    expect(await api.signOut()).toMatchObject({ kind: 'signed-out' });
    expect(validTokens.has('mgn_token')).toBe(true);

    server.resetHandlers();
    server.use(
      coreApi(ORIGIN).serverInfo(serverInfo({ identity: { algorithm: 'ed25519', publicKey: key.publicKey } })),
      coreApi(ORIGIN).identityProof(key),
      ...coreApi(ORIGIN).token(validTokens, tokenInfo()),
    );
    await background().retryRevocations();

    expect(validTokens.has('mgn_token')).toBe(false);
    expect(await fakeBrowser.storage.local.get('pendingRevocations')).toEqual({});
  });

  it('EXT-CONN-5: changing the server forgets everything', async () => {
    const { api } = await connect();

    expect(await api.changeServer({ confirmed: false })).toEqual({ kind: 'changed' });
    expect(await api.getConnectionState()).toEqual({ kind: 'not-connected' });
    expect(validTokens.size).toBe(0);
  });

  it('EXT-CONN-2: adds, moves and removes addresses', async () => {
    const { api } = await connect();

    expect(await api.addAddress('127.0.0.1:59124')).toMatchObject({ kind: 'changed' });
    expect(await api.moveAddress({ address: '127.0.0.1:59124', direction: 'up' })).toMatchObject({
      state: { addresses: ['127.0.0.1:59124', '127.0.0.1:59123'] },
    });
    expect(await api.removeAddress('127.0.0.1:59124')).toMatchObject({ state: { addresses: ['127.0.0.1:59123'] } });
    expect(await api.dismissLocalHint()).toMatchObject({ localHint: false });
  });

  it('EXT-CONN-5: signs in again on the same server', async () => {
    const { api } = await connect();
    await api.signOut();

    const started = await api.startSignInAgain();
    if (started.kind !== 'sign-in') throw new Error(started.kind);

    expect(await api.finishConnect(approve(started.authorizeUrl))).toMatchObject({ kind: 'connected' });
  });
});
