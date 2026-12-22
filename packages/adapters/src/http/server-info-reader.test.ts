import { coreApi, notMagnest, serverInfo } from '@magnest-ext/testing';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { HttpServerInfoReader } from './server-info-reader';

const origin = 'https://nas:8080';
const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const read = (timeoutMs = 2000) => new HttpServerInfoReader().read(origin, { timeoutMs });

describe('EXT-CONN-1: reading server info', () => {
  it('recognizes a Magnest server', async () => {
    server.use(coreApi(origin).serverInfo(serverInfo({ installationType: 'public' })));

    expect(await read()).toEqual({ kind: 'magnest', info: serverInfo({ installationType: 'public' }) });
  });

  it('keeps only the known fields', async () => {
    server.use(http.get(`${origin}/api/v1/server/info`, () => HttpResponse.json({ ...serverInfo(), extra: 'x' })));

    expect(await read()).toEqual({ kind: 'magnest', info: serverInfo() });
  });

  it('EXT-CONN-1, 4: reads setup state, the HTTPS rule and the identity key (API 1.1.0)', async () => {
    const info = serverInfo({ setupOpen: true, httpsRequired: true });
    server.use(coreApi(origin).serverInfo(info));

    expect(await read()).toEqual({ kind: 'magnest', info });
  });

  it('EXT-CONN-1: reads a server older than API 1.1.0', async () => {
    server.use(
      http.get(`${origin}/api/v1/server/info`, () =>
        HttpResponse.json({ apiVersion: '1.0.0', serverVersion: '0.1.0', installationType: 'home' }),
      ),
    );

    expect(await read()).toEqual({
      kind: 'magnest',
      info: {
        apiVersion: '1.0.0',
        serverVersion: '0.1.0',
        installationType: 'home',
        setupOpen: false,
        httpsRequired: false,
      },
    });
  });

  it('ignores an identity of an unknown kind', async () => {
    server.use(
      http.get(`${origin}/api/v1/server/info`, () =>
        HttpResponse.json({ ...serverInfo(), identity: { algorithm: 'rsa', publicKey: 'x' } }),
      ),
    );

    expect(await read()).toMatchObject({ kind: 'magnest', info: { apiVersion: '1.1.0' } });
    expect(await read()).not.toHaveProperty('info.identity');
  });

  it('says not Magnest for an HTML page', async () => {
    server.use(notMagnest(origin));

    expect(await read()).toEqual({ kind: 'not-magnest' });
  });

  it('says not Magnest for other JSON', async () => {
    server.use(http.get(`${origin}/api/v1/server/info`, () => HttpResponse.json({ status: 'ok' })));

    expect(await read()).toEqual({ kind: 'not-magnest' });
  });

  it('says not Magnest for an error status', async () => {
    server.use(http.get(`${origin}/api/v1/server/info`, () => new HttpResponse(null, { status: 404 })));

    expect(await read()).toEqual({ kind: 'not-magnest' });
  });

  it('says no answer when the connection fails', async () => {
    server.use(http.get(`${origin}/api/v1/server/info`, () => HttpResponse.error()));

    expect(await read()).toEqual({ kind: 'no-answer' });
  });

  it('EXT-CONN-2: says no answer after the timeout', async () => {
    server.use(
      http.get(`${origin}/api/v1/server/info`, async () => {
        await delay(500);
        return HttpResponse.json(serverInfo());
      }),
    );

    expect(await read(50)).toEqual({ kind: 'no-answer' });
  });
});
