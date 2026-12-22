import { fakeConnectingWorld, OTHER_KEY, SERVER_KEY, serverInfo } from '@magnest-ext/testing/fakes';

const magnest = (overrides = {}) => ({ kind: 'magnest' as const, info: serverInfo(overrides) });

describe('EXT-CONN-4: be sure it is my server', () => {
  it('uses an address only after the server proved the pinned key', async () => {
    const world = fakeConnectingWorld({
      info: { 'https://nas:8080': magnest() },
      proofs: { 'https://nas:8080': { key: SERVER_KEY } },
    });

    const result = await world.resolver.check('nas:8080', SERVER_KEY);

    expect(result).toMatchObject({ status: 'ok', origin: 'https://nas:8080' });
    expect(world.prover.calls).toHaveLength(1);
    expect(world.prover.calls[0]?.nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('skips a server whose info names another key, without asking for a proof', async () => {
    const world = fakeConnectingWorld({
      info: { 'https://nas': magnest({ identity: { algorithm: 'ed25519', publicKey: OTHER_KEY } }) },
    });

    expect(await world.resolver.check('nas', SERVER_KEY)).toEqual({ status: 'other-server' });
    expect(world.prover.calls).toEqual([]);
  });

  it.each([
    ['proves another key', { key: OTHER_KEY }],
    ['signs wrongly', { badSignatureFor: SERVER_KEY }],
    ['refuses to prove', 'refused' as const],
  ])('treats a device that %s as another server', async (_case, proof) => {
    const world = fakeConnectingWorld({ info: { 'https://nas': magnest() }, proofs: { 'https://nas': proof } });

    expect(await world.resolver.check('nas', SERVER_KEY)).toEqual({ status: 'other-server' });
  });

  it('proves again in a new run, but not twice in the same run', async () => {
    const network = { info: { 'https://nas': magnest() }, proofs: { 'https://nas': { key: SERVER_KEY } } };
    const world = fakeConnectingWorld(network);

    await world.resolver.check('nas', SERVER_KEY);
    await world.resolver.check('nas', SERVER_KEY);
    expect(world.prover.calls).toHaveLength(1);

    const nextRun = fakeConnectingWorld(network);
    await nextRun.resolver.check('nas', SERVER_KEY);
    expect(nextRun.prover.calls).toHaveLength(1);
  });

  it('proves again after the address stopped answering', async () => {
    const info: Record<string, ReturnType<typeof magnest> | { kind: 'no-answer' }> = { 'https://nas': magnest() };
    const world = fakeConnectingWorld({ info, proofs: { 'https://nas': { key: SERVER_KEY } } });
    await world.resolver.check('nas', SERVER_KEY);

    info['https://nas'] = { kind: 'no-answer' };
    expect(await world.resolver.check('nas', SERVER_KEY)).toEqual({ status: 'no-answer' });
    info['https://nas'] = magnest();
    await world.resolver.check('nas', SERVER_KEY);

    expect(world.prover.calls).toHaveLength(2);
  });

  it('proves again when the info of the address no longer names the pinned key', async () => {
    const info: Record<string, ReturnType<typeof magnest>> = { 'https://nas': magnest() };
    const proofs: Record<string, { key: string }> = { 'https://nas': { key: SERVER_KEY } };
    const world = fakeConnectingWorld({ info, proofs });
    await world.resolver.check('nas', SERVER_KEY);

    // Another device took the address in the same worker run, and its info has no identity.
    const { identity, ...withoutIdentity } = serverInfo();
    info['https://nas'] = { kind: 'magnest', info: withoutIdentity };
    proofs['https://nas'] = { key: OTHER_KEY };

    expect(await world.resolver.check('nas', SERVER_KEY)).toEqual({ status: 'other-server' });
    expect(world.prover.calls).toHaveLength(2);
  });

  it('does not count a server that answers info but not the proof', async () => {
    const world = fakeConnectingWorld({ info: { 'https://nas': magnest() } });

    expect(await world.resolver.check('nas', SERVER_KEY)).toEqual({ status: 'not-magnest' });
  });

  it('skips plain HTTP of a public server and takes HTTPS', async () => {
    const world = fakeConnectingWorld({
      info: {
        'https://photos.example': { kind: 'no-answer' },
        'http://photos.example': magnest({ httpsRequired: true }),
      },
    });

    expect(await world.resolver.check('photos.example', SERVER_KEY)).toEqual({ status: 'not-magnest' });
    expect(world.prover.calls).toEqual([]);
  });

  it('reports addresses that are not Magnest, or that are not addresses', async () => {
    const world = fakeConnectingWorld({ info: { 'https://router': { kind: 'not-magnest' } } });

    expect(await world.resolver.check('router', SERVER_KEY)).toEqual({ status: 'not-magnest' });
    expect(await world.resolver.check('ftp://x', SERVER_KEY)).toEqual({ status: 'no-answer' });
  });
});

describe('EXT-CONN-2: use several addresses', () => {
  const world = () =>
    fakeConnectingWorld({
      info: { 'https://nas.tail.ts.net': magnest(), 'https://other.example': magnest() },
      proofs: { 'https://nas.tail.ts.net': { key: SERVER_KEY }, 'https://other.example': { key: OTHER_KEY } },
    });

  it('uses the first address in order that is my server', async () => {
    const inUse = await world().resolver.first(['192.168.1.20:8080', 'other.example', 'nas.tail.ts.net'], SERVER_KEY);

    expect(inUse).toMatchObject({ address: 'nas.tail.ts.net', origin: 'https://nas.tail.ts.net' });
  });

  it('gives every address its status for the settings, with the one in use', async () => {
    const result = await world().resolver.all(['192.168.1.20:8080', 'other.example', 'nas.tail.ts.net'], SERVER_KEY);

    expect(result.checks).toEqual([
      { address: '192.168.1.20:8080', status: 'no-answer', local: true },
      { address: 'other.example', status: 'other-server', local: false },
      { address: 'nas.tail.ts.net', status: 'in-use', local: false },
    ]);
    expect(result.inUse?.address).toBe('nas.tail.ts.net');
  });

  it('marks later addresses of my server as answering', async () => {
    const both = fakeConnectingWorld({
      info: { 'https://nas.tail.ts.net': magnest(), 'http://192.168.1.20:8080': magnest() },
      proofs: { 'https://nas.tail.ts.net': { key: SERVER_KEY }, 'http://192.168.1.20:8080': { key: SERVER_KEY } },
    });

    const result = await both.resolver.all(['nas.tail.ts.net', '192.168.1.20:8080'], SERVER_KEY);

    expect(result.checks.map((check) => check.status)).toEqual(['in-use', 'answers']);
  });

  it('skips an address after 2 seconds', async () => {
    const w = world();
    await w.resolver.first(['192.168.1.20:8080'], SERVER_KEY);

    expect(w.reader.calls.every((call) => call.timeoutMs === 2000)).toBe(true);
  });

  it('finds nothing when no address answers', async () => {
    expect(await world().resolver.first(['192.168.1.20:8080'], SERVER_KEY)).toBeUndefined();
    expect((await world().resolver.all(['192.168.1.20:8080'], SERVER_KEY)).inUse).toBeUndefined();
  });
});
