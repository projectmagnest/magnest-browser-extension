import { connection, fakeConnectingWorld, SERVER_KEY, serverInfo } from '@magnest-ext/testing/fakes';
import { ChangeServer, SignOut } from './sign-out';
import { RetryRevocations } from './token-revoker';

const ORIGIN = 'https://nas.tail.ts.net';
const reachable = () =>
  fakeConnectingWorld({
    info: { [ORIGIN]: { kind: 'magnest', info: serverInfo() } },
    proofs: { [ORIGIN]: { key: SERVER_KEY } },
  });
const unreachable = () => fakeConnectingWorld({});
const revocation = { token: 'mgn_token', addresses: ['nas.tail.ts.net'], serverKey: SERVER_KEY };
const emptyQueue = { count: () => Promise.resolve(0) };

describe('EXT-CONN-5: sign out', () => {
  it('ends the access on the server too, and keeps the addresses', async () => {
    const world = reachable();
    world.store.connection = connection({ addresses: ['nas.tail.ts.net'] });

    const state = await new SignOut(world.store, world.revoker).run();

    expect(state).toMatchObject({ kind: 'signed-out', addresses: ['nas.tail.ts.net'] });
    expect(world.store.connection).toMatchObject({ status: 'signed-out', addresses: ['nas.tail.ts.net'] });
    expect(world.store.connection).not.toHaveProperty('token');
    expect(world.api.revokes).toEqual([{ origin: ORIGIN, token: 'mgn_token' }]);
    expect(world.store.revocations).toEqual([]);
  });

  it('signs out at once and ends the token later when the server is unreachable', async () => {
    const world = unreachable();
    world.store.connection = connection({ addresses: ['nas.tail.ts.net'] });

    expect(await new SignOut(world.store, world.revoker).run()).toMatchObject({ kind: 'signed-out' });
    expect(world.store.revocations).toEqual([revocation]);
  });

  it('only sends the token to my server', async () => {
    const world = fakeConnectingWorld({
      info: { [ORIGIN]: { kind: 'magnest', info: serverInfo() } },
      proofs: { [ORIGIN]: { badSignatureFor: SERVER_KEY } },
    });
    world.store.connection = connection({ addresses: ['nas.tail.ts.net'] });

    await new SignOut(world.store, world.revoker).run();

    expect(world.api.revokes).toEqual([]);
    expect(world.store.revocations).toEqual([revocation]);
  });

  it('does nothing without a connection', async () => {
    const world = reachable();

    expect(await new SignOut(world.store, world.revoker).run()).toEqual({ kind: 'not-connected' });
  });
});

describe('EXT-CONN-5: ending tokens later', () => {
  it('retries until the server answers, then forgets the token', async () => {
    const world = reachable();
    world.store.revocations = [revocation, { ...revocation, token: 'mgn_old', addresses: ['192.168.1.20'] }];

    await new RetryRevocations(world.revoker, world.store).run();

    expect(world.api.revokes).toEqual([{ origin: ORIGIN, token: 'mgn_token' }]);
    expect(world.store.revocations).toEqual([{ ...revocation, token: 'mgn_old', addresses: ['192.168.1.20'] }]);
  });

  it('forgets a token the server already ended', async () => {
    const world = reachable();
    world.store.revocations = [revocation];
    world.api.problem = 'token-invalid';

    await new RetryRevocations(world.revoker, world.store).run();

    expect(world.store.revocations).toEqual([]);
  });

  it.each(['no-answer', 'failed'] as const)('keeps the token when the call itself ends with %s', async (problem) => {
    const world = reachable();
    world.store.revocations = [revocation];
    world.api.problem = problem;

    await new RetryRevocations(world.revoker, world.store).run();

    expect(world.store.revocations).toEqual([revocation]);
  });

  it('does nothing when nothing is pending', async () => {
    const world = reachable();

    await new RetryRevocations(world.revoker, world.store).run();

    expect(world.reader.calls).toEqual([]);
  });
});

describe('EXT-CONN-5: change server', () => {
  it('removes the connection with all its addresses and ends the token', async () => {
    const world = reachable();
    world.store.connection = connection({ addresses: ['nas.tail.ts.net', '192.168.1.20'] });

    expect(await new ChangeServer(world.store, world.revoker, emptyQueue).run({ confirmed: false })).toEqual({
      kind: 'changed',
    });
    expect(world.store.connection).toBeUndefined();
    expect(world.api.revokes).toEqual([{ origin: ORIGIN, token: 'mgn_token' }]);
  });

  it('asks first when images wait in the queue', async () => {
    const world = reachable();
    world.store.connection = connection();
    const queue = { count: () => Promise.resolve(3) };

    expect(await new ChangeServer(world.store, world.revoker, queue).run({ confirmed: false })).toEqual({
      kind: 'needs-confirmation',
      queued: 3,
    });
    expect(world.store.connection).toBeDefined();
    expect(await new ChangeServer(world.store, world.revoker, queue).run({ confirmed: true })).toEqual({
      kind: 'changed',
    });
    expect(world.store.connection).toBeUndefined();
  });

  it('works while signed out, without a token to end', async () => {
    const world = reachable();
    const { token, ...signedOut } = connection();
    world.store.connection = { ...signedOut, status: 'signed-out' };

    await new ChangeServer(world.store, world.revoker, emptyQueue).run({ confirmed: false });

    expect(world.store.connection).toBeUndefined();
    expect(world.api.revokes).toEqual([]);
  });
});
