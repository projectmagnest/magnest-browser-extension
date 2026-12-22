import { asciiBytes, toBase64Url } from '../../shared';
import {
  connection,
  fakeConnectingWorld,
  OTHER_KEY,
  REDIRECT_URI,
  SERVER_KEY,
  serverInfo,
} from '@magnest-ext/testing/fakes';
import { StartConnecting, StartSigningInAgain } from './start-connecting';

const magnest = (overrides = {}) => ({ kind: 'magnest' as const, info: serverInfo(overrides) });
const { identity, ...withoutIdentity } = serverInfo();
const start = (world: ReturnType<typeof fakeConnectingWorld>) => new StartConnecting(world);

describe('EXT-CONN-1: connect to my server', () => {
  it('opens the server sign-in page with PKCE and keeps the flow for later', async () => {
    const world = fakeConnectingWorld({ info: { 'http://192.168.1.20:8080': magnest() } });

    const outcome = await start(world).run('192.168.1.20:8080');

    expect(outcome.kind).toBe('sign-in');
    const pending = world.pending.pending;
    expect(pending).toMatchObject({
      mode: 'new',
      address: '192.168.1.20:8080',
      origin: 'http://192.168.1.20:8080',
      serverVersion: '0.2.0',
      redirectUri: REDIRECT_URI,
      startedAt: 1_000_000,
    });
    expect(pending?.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const challenge = toBase64Url(await world.crypto.sha256(asciiBytes(pending?.codeVerifier ?? '')));
    const url = outcome.kind === 'sign-in' ? new URLLike(outcome.authorizeUrl) : undefined;
    expect(url?.base).toBe('http://192.168.1.20:8080/connect');
    expect(url?.get('code_challenge')).toBe(challenge);
    expect(url?.get('state')).toBe(pending?.state);
    expect(url?.get('platform')).toBe('chrome');
  });

  it.each([
    ['setup is not finished', magnest({ setupOpen: true }), { kind: 'setup-open' }],
    [
      'a public server is reached over plain HTTP',
      magnest({ httpsRequired: true }),
      { kind: 'https-required', httpsAddress: 'https://nas' },
    ],
    ['the server is older than API 1.1.0', magnest({ apiVersion: '1.0.0' }), { kind: 'too-old' }],
    ['the server has no identity', { kind: 'magnest' as const, info: withoutIdentity }, { kind: 'too-old' }],
  ])('stops before any sign-in page when %s', async (_case, answer, expected) => {
    const world = fakeConnectingWorld({ info: { 'http://nas': answer } });

    expect(await start(world).run('http://nas')).toEqual(expected);
    expect(world.pending.pending).toBeUndefined();
  });

  it('passes on what the address check found', async () => {
    const world = fakeConnectingWorld({ info: { 'https://router': { kind: 'not-magnest' } } });

    expect(await start(world).run('router')).toEqual({ kind: 'not-magnest' });
    expect(await start(world).run('')).toEqual({ kind: 'invalid-address', reason: 'empty' });
  });
});

describe('EXT-CONN-5: sign in again', () => {
  it('signs in on the first address where my server proves itself', async () => {
    const world = fakeConnectingWorld({
      info: { 'https://nas.tail.ts.net': magnest() },
      proofs: { 'https://nas.tail.ts.net': { key: SERVER_KEY } },
    });
    world.store.connection = connection({ status: 'signed-out', addresses: ['192.168.1.20', 'nas.tail.ts.net'] });

    const outcome = await new StartSigningInAgain(world).run();

    expect(outcome.kind).toBe('sign-in');
    expect(world.pending.pending).toMatchObject({ mode: 'again', address: 'nas.tail.ts.net' });
  });

  it('says when only another server answers, or nothing', async () => {
    const world = fakeConnectingWorld({
      info: { 'https://nas': magnest() },
      proofs: { 'https://nas': { key: OTHER_KEY } },
    });
    world.store.connection = connection({ addresses: ['nas'] });
    expect(await new StartSigningInAgain(world).run()).toEqual({ kind: 'other-server' });

    world.store.connection = connection({ addresses: ['elsewhere'] });
    expect(await new StartSigningInAgain(world).run()).toEqual({ kind: 'nothing-answers' });

    world.store.connection = undefined;
    expect(await new StartSigningInAgain(world).run()).toEqual({ kind: 'nothing-answers' });
  });
});

/** The parts of an authorize URL, read without the URL class (core has no DOM types). */
class URLLike {
  readonly base: string;
  private readonly parameters = new Map<string, string>();

  constructor(url: string) {
    const [base = '', query = ''] = url.split('?');
    this.base = base;
    for (const pair of query.split('&')) {
      const [key = '', value = ''] = pair.split('=');
      this.parameters.set(key, decodeURIComponent(value));
    }
  }

  get(name: string): string | undefined {
    return this.parameters.get(name);
  }
}
