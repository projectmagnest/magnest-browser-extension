import { connection, fakeConnectingWorld, OTHER_KEY, SERVER_KEY, serverInfo, user } from '@magnest-ext/testing/fakes';
import { CheckConnection } from './check-connection';

const ORIGIN = 'https://nas.tail.ts.net';

function setUp(key = SERVER_KEY) {
  const world = fakeConnectingWorld({
    info: { [ORIGIN]: { kind: 'magnest', info: serverInfo({ identity: { algorithm: 'ed25519', publicKey: key } }) } },
    proofs: { [ORIGIN]: { key } },
  });
  world.store.connection = connection({ addresses: ['192.168.1.20:8080', 'nas.tail.ts.net'] });
  return { world, check: new CheckConnection(world.store, world.resolver, world.api) };
}

describe('EXT-CONN-2, QUEUE-1: check the connection', () => {
  it('shows every address, the one in use, and refreshes the user name', async () => {
    const { world, check } = setUp();
    world.api.currentUser = user({ displayName: 'Alex B.' });

    const result = await check.run();

    expect(result.inUse).toBe('nas.tail.ts.net');
    expect(result.libraryUrl).toBe('https://nas.tail.ts.net/');
    expect(result.checks.map((item) => item.status)).toEqual(['no-answer', 'in-use']);
    expect(result.state).toMatchObject({ kind: 'connected', user: { displayName: 'Alex B.' } });
    expect(world.store.connection?.user.displayName).toBe('Alex B.');
    expect(world.api.whoAmIs).toEqual([{ origin: ORIGIN, token: 'mgn_token' }]);
  });

  it('is unreachable when no address answers, and keeps the state', async () => {
    const { world, check } = setUp();
    world.store.connection = connection({ addresses: ['192.168.1.20:8080'] });

    const result = await check.run();

    expect(result.inUse).toBeUndefined();
    expect(result.state.kind).toBe('connected');
    expect(world.api.whoAmIs).toEqual([]);
  });

  it('is not connected without a connection', async () => {
    const { world, check } = setUp();
    world.store.connection = undefined;

    expect(await check.run()).toEqual({ state: { kind: 'not-connected' }, checks: [] });
  });

  it('keeps the stored user when the server cannot say who it is', async () => {
    const { world, check } = setUp();
    world.api.problem = 'failed';

    expect((await check.run()).state).toMatchObject({ kind: 'connected', user: user() });
  });
});

describe('EXT-QUEUE-5, CONN-5: signed out in the web app', () => {
  it('becomes signed out when the server no longer accepts the token, keeping the addresses', async () => {
    const { world, check } = setUp();
    world.api.revoked.add('mgn_token');

    const result = await check.run();

    expect(result.state).toMatchObject({ kind: 'signed-out', addresses: ['192.168.1.20:8080', 'nas.tail.ts.net'] });
    expect(world.store.connection?.token).toBeUndefined();
    expect(world.store.connection?.status).toBe('signed-out');
  });
});

describe('EXT-CONN-4: the server lost its identity', () => {
  it('is signed out when another server answers at every address, without sending the token', async () => {
    // The admin had to create a new identity: the same server now has another key.
    const { world, check } = setUp(OTHER_KEY);
    world.store.connection = connection({ addresses: ['nas.tail.ts.net'] });

    const result = await check.run();

    expect(result.checks).toEqual([{ address: 'nas.tail.ts.net', status: 'other-server', local: false }]);
    expect(result.state.kind).toBe('signed-out');
    expect(world.store.connection).not.toHaveProperty('token');
    expect(world.api.whoAmIs).toEqual([]);
    expect(world.api.revokes).toEqual([]);
  });

  it('stays connected while one address is still unknown', async () => {
    const { check } = setUp(OTHER_KEY);

    expect((await check.run()).state.kind).toBe('connected');
  });
});
