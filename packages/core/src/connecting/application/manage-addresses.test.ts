import { connection, fakeConnectingWorld, OTHER_KEY, SERVER_KEY, serverInfo } from '@magnest-ext/testing/fakes';
import { AddAddress, DismissLocalHint, MoveAddress, RemoveAddress } from './manage-addresses';

const magnest = { kind: 'magnest' as const, info: serverInfo() };

function setUp() {
  const world = fakeConnectingWorld({
    info: {
      'https://nas.tail.ts.net': magnest,
      'https://other.example': magnest,
      'https://router': { kind: 'not-magnest' },
    },
    proofs: { 'https://nas.tail.ts.net': { key: SERVER_KEY }, 'https://other.example': { key: OTHER_KEY } },
  });
  world.store.connection = connection({ addresses: ['192.168.1.20:8080'] });
  return world;
}

describe('EXT-CONN-2: use several addresses', () => {
  it('adds an address of my server without signing in again', async () => {
    const world = setUp();

    const change = await new AddAddress(world.store, world.resolver).run('NAS.tail.ts.net/');

    expect(change).toMatchObject({ kind: 'changed', state: { addresses: ['192.168.1.20:8080', 'nas.tail.ts.net'] } });
    expect(world.api.exchanges).toEqual([]);
    expect(world.store.connection?.token).toBe('mgn_token');
  });

  it('keeps changes made while the new address was being checked', async () => {
    const world = setUp();
    world.store.connection = connection({ addresses: ['192.168.1.20:8080', 'nas.local'] });
    const add = new AddAddress(world.store, world.resolver);
    const check = world.resolver.check.bind(world.resolver);
    world.resolver.check = async (address, key) => {
      const result = await check(address, key);
      // Meanwhile, the user removed an address and signed out.
      const { token, ...signedOut } = connection({ addresses: ['nas.local'] });
      world.store.connection = { ...signedOut, status: 'signed-out' };
      return result;
    };

    const change = await add.run('nas.tail.ts.net');

    expect(change).toMatchObject({ kind: 'changed', state: { kind: 'signed-out' } });
    expect(world.store.connection).toMatchObject({ addresses: ['nas.local', 'nas.tail.ts.net'], status: 'signed-out' });
    expect(world.store.connection).not.toHaveProperty('token', 'mgn_token');
  });

  it('adds an address that does not answer now', async () => {
    const world = setUp();

    expect(await new AddAddress(world.store, world.resolver).run('magnest.example')).toMatchObject({ kind: 'changed' });
  });

  it.each([
    ['an address already in the list', '192.168.1.20:8080', 'duplicate'],
    ['something that is not Magnest', 'router', 'not-magnest'],
    ['a text that is not an address', 'a b', 'invalid'],
  ])('refuses %s', async (_case, input, reason) => {
    const world = setUp();

    expect(await new AddAddress(world.store, world.resolver).run(input)).toEqual({ kind: 'refused', reason });
    expect(world.store.connection?.addresses).toEqual(['192.168.1.20:8080']);
  });

  it('removes and reorders addresses, but never the last one', async () => {
    const world = setUp();
    world.store.connection = connection({ addresses: ['a.example', 'b.example'] });

    expect(await new MoveAddress(world.store).run('b.example', 'up')).toMatchObject({
      state: { addresses: ['b.example', 'a.example'] },
    });
    expect(await new MoveAddress(world.store).run('x', 'up')).toEqual({ kind: 'refused', reason: 'invalid' });
    expect(await new RemoveAddress(world.store).run('b.example')).toMatchObject({
      state: { addresses: ['a.example'] },
    });
    expect(await new RemoveAddress(world.store).run('a.example')).toEqual({ kind: 'refused', reason: 'last-address' });
    expect(await new RemoveAddress(world.store).run('x')).toEqual({ kind: 'refused', reason: 'invalid' });
  });

  it('changes nothing without a connection', async () => {
    const world = setUp();
    world.store.connection = undefined;
    const refused = { kind: 'refused', reason: 'not-connected' };

    expect(await new AddAddress(world.store, world.resolver).run('nas')).toEqual(refused);
    expect(await new RemoveAddress(world.store).run('nas')).toEqual(refused);
    expect(await new MoveAddress(world.store).run('nas', 'down')).toEqual(refused);
    expect(await new DismissLocalHint(world.store).run()).toEqual({ kind: 'not-connected' });
  });
});

describe('EXT-CONN-4: be sure it is my server', () => {
  it('refuses the address of a different Magnest server', async () => {
    const world = setUp();

    expect(await new AddAddress(world.store, world.resolver).run('other.example')).toEqual({
      kind: 'refused',
      reason: 'other-server',
    });
  });
});

describe('EXT-CONN-3: local-address hint', () => {
  it('can be dismissed for good', async () => {
    const world = setUp();

    expect(await new DismissLocalHint(world.store).run()).toMatchObject({ localHint: false });
    expect(world.store.connection?.localHintDismissed).toBe(true);
  });
});
