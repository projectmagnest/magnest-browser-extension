import {
  connection,
  fakeConnectingWorld,
  OTHER_KEY,
  REDIRECT_URI,
  SERVER_KEY,
  serverInfo,
  user,
} from '@magnest-ext/testing/fakes';
import type { PendingSignIn } from '../ports/pending-sign-in-store';
import { FinishConnecting } from './finish-connecting';

const ORIGIN = 'http://192.168.1.20:8080';
const pendingSignIn = (overrides: Partial<PendingSignIn> = {}): PendingSignIn => ({
  mode: 'new',
  address: '192.168.1.20:8080',
  origin: ORIGIN,
  serverVersion: '0.2.0',
  redirectUri: REDIRECT_URI,
  state: 'state-1',
  codeVerifier: 'verifier-1',
  startedAt: 1_000_000,
  ...overrides,
});
const redirect = (query: string) => ({ kind: 'redirect' as const, url: `${REDIRECT_URI}?${query}` });

function setUp(proofKey = SERVER_KEY) {
  const world = fakeConnectingWorld({
    info: { [ORIGIN]: { kind: 'magnest', info: serverInfo() } },
    proofs: { [ORIGIN]: { key: proofKey } },
  });
  world.pending.pending = pendingSignIn();
  return { world, finish: new FinishConnecting(world) };
}

describe('EXT-CONN-1: connect to my server', () => {
  it('exchanges the code, checks the identity and stores the connection', async () => {
    const { world, finish } = setUp();

    const outcome = await finish.run(redirect('code=abc&state=state-1'));

    expect(world.api.exchanges).toEqual([
      {
        origin: ORIGIN,
        request: {
          code: 'abc',
          redirectUri: REDIRECT_URI,
          clientId: 'magnest-browser-extension',
          codeVerifier: 'verifier-1',
        },
      },
    ]);
    expect(world.prover.calls.map((call) => call.origin)).toEqual([ORIGIN]);
    expect(world.store.connection).toEqual(connection({ addresses: ['192.168.1.20:8080'] }));
    expect(outcome).toEqual({
      kind: 'connected',
      state: {
        kind: 'connected',
        addresses: ['192.168.1.20:8080'],
        user: user(),
        serverVersion: '0.2.0',
        localHint: true,
      },
    });
    expect(world.pending.pending).toBeUndefined();
  });

  it.each([
    ['the window was closed', { kind: 'closed' as const }, 'cancelled'],
    ['the user cancelled on the server', redirect('error=access_denied&state=state-1'), 'cancelled'],
    ['the state does not match', redirect('code=abc&state=other'), 'failed'],
  ])('stores nothing when %s', async (_case, result, kind) => {
    const { world, finish } = setUp();

    expect(await finish.run(result)).toEqual({ kind });
    expect(world.api.exchanges).toEqual([]);
    expect(world.store.connection).toBeUndefined();
  });

  it('refuses a sign-in that was not started or took too long', async () => {
    const { world, finish } = setUp();
    world.clock.now += 10 * 60 * 1000 + 1;
    expect(await finish.run(redirect('code=abc&state=state-1'))).toEqual({ kind: 'expired' });

    expect(await finish.run(redirect('code=abc&state=state-1'))).toEqual({ kind: 'expired' });
  });

  it.each([
    ['code-invalid', 'failed'],
    ['no-answer', 'failed'],
    ['https-required', 'https-required'],
  ] as const)('reports a failed exchange (%s)', async (problem, kind) => {
    const { world, finish } = setUp();
    world.api.problem = problem;

    expect(await finish.run(redirect('code=abc&state=state-1'))).toEqual({ kind });
    expect(world.store.connection).toBeUndefined();
  });
});

describe('EXT-CONN-4: be sure it is my server', () => {
  it('stores nothing and ends the token when the server cannot prove the key of the token', async () => {
    const { world, finish } = setUp(OTHER_KEY);

    expect(await finish.run(redirect('code=abc&state=state-1'))).toEqual({ kind: 'failed' });
    expect(world.store.connection).toBeUndefined();
    expect(world.api.revokes).toEqual([{ origin: ORIGIN, token: 'mgn_token' }]);
  });
});

describe('EXT-CONN-5: sign in again', () => {
  it('keeps the addresses and the settings, with the new token', async () => {
    const { world, finish } = setUp();
    const { token, ...signedOut } = connection({
      addresses: ['a.example', '192.168.1.20:8080'],
      localHintDismissed: true,
    });
    world.store.connection = { ...signedOut, status: 'signed-out' };
    world.pending.pending = pendingSignIn({ mode: 'again' });
    world.api.exchangeResult = {
      ok: true,
      grant: { accessToken: 'mgn_new', user: user(), serverKey: SERVER_KEY, apiVersion: '1.1.0' },
    };

    expect((await finish.run(redirect('code=abc&state=state-1'))).kind).toBe('connected');
    expect(world.store.connection).toEqual(
      connection({ addresses: ['a.example', '192.168.1.20:8080'], localHintDismissed: true, token: 'mgn_new' }),
    );
  });

  it('refuses a different Magnest server and ends its token', async () => {
    const { world, finish } = setUp(OTHER_KEY);
    world.store.connection = connection({ status: 'signed-out' });
    world.pending.pending = pendingSignIn({ mode: 'again' });
    world.api.exchangeResult = {
      ok: true,
      grant: { accessToken: 'mgn_other', user: user(), serverKey: OTHER_KEY, apiVersion: '1.1.0' },
    };

    expect(await finish.run(redirect('code=abc&state=state-1'))).toEqual({ kind: 'other-server' });
    expect(world.store.connection).toMatchObject({ status: 'signed-out' });
    expect(world.api.revokes).toEqual([{ origin: ORIGIN, token: 'mgn_other' }]);
  });
});
