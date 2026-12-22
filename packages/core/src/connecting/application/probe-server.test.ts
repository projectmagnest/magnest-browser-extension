import { FakeServerInfoReader, serverInfo } from '@magnest-ext/testing/fakes';
import { ProbeServer } from './probe-server';

describe('EXT-CONN-1: checking an address', () => {
  it('finds a server over HTTPS without trying HTTP', async () => {
    const reader = new FakeServerInfoReader({ 'https://nas:8080': { kind: 'magnest', info: serverInfo() } });

    const outcome = await new ProbeServer(reader).run('nas:8080');

    expect(outcome).toMatchObject({ kind: 'found', origin: 'https://nas:8080', info: serverInfo() });
    expect(outcome).toMatchObject({ address: { text: 'nas:8080', host: 'nas', port: 8080 } });
    expect(reader.calls).toEqual([{ origin: 'https://nas:8080', timeoutMs: 2000 }]);
  });

  it('falls back to HTTP when HTTPS does not answer', async () => {
    const reader = new FakeServerInfoReader({ 'http://nas:8080': { kind: 'magnest', info: serverInfo() } });

    const outcome = await new ProbeServer(reader).run('nas:8080');

    expect(outcome).toMatchObject({ kind: 'found', origin: 'http://nas:8080' });
    expect(reader.calls.map((call) => call.origin)).toEqual(['https://nas:8080', 'http://nas:8080']);
  });

  it('reports nothing answers', async () => {
    expect(await new ProbeServer(new FakeServerInfoReader({})).run('nas')).toEqual({ kind: 'nothing-answers' });
  });

  it('reports another kind of server', async () => {
    const reader = new FakeServerInfoReader({ 'https://router': { kind: 'not-magnest' } });

    expect(await new ProbeServer(reader).run('router')).toEqual({ kind: 'not-magnest' });
  });

  it('does not contact anything for an invalid address', async () => {
    const reader = new FakeServerInfoReader({});

    expect(await new ProbeServer(reader).run('ftp://nas')).toEqual({
      kind: 'invalid-address',
      reason: 'unsupported-scheme',
    });
    expect(reader.calls).toEqual([]);
  });
});
