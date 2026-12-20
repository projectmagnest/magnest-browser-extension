import { coreApi, serverInfo } from '@magnest-ext/testing';
import { fakeBrowser } from '@webext-core/fake-browser';
import { setupServer } from 'msw/node';
import { createBackgroundApi } from './container';

const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'bypass' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});
beforeEach(() => {
  fakeBrowser.reset();
});

const api = () =>
  createBackgroundApi({
    storage: fakeBrowser.storage.local,
    fetch: (...args) => fetch(...args),
  });

describe('background API wired to real use cases and adapters', () => {
  it('EXT-QUEUE-1: is not connected after the installation', async () => {
    expect(await api().getConnectionState()).toEqual({ kind: 'not-connected' });
  });

  it('EXT-CONN-1: finds a server over HTTP when HTTPS does not answer', async () => {
    // Only the HTTP origin has a handler; the HTTPS request goes to the network and finds nothing on this unused port (refused).
    server.use(coreApi('http://127.0.0.1:59123').serverInfo(serverInfo()));

    expect(await api().probeServer('127.0.0.1:59123')).toEqual({
      kind: 'found',
      origin: 'http://127.0.0.1:59123',
      info: serverInfo(),
    });
  });
});
