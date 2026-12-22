import { coreApi, createServerKeyPair, problemResponse } from '@magnest-ext/testing';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { HttpIdentityProver } from './identity-prover';

const origin = 'http://192.168.1.20:8080';
const server = setupServer();
const url = `${origin}/api/v1/server/identity-proof`;

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const prove = (timeoutMs = 2000) =>
  new HttpIdentityProver().prove(origin, 'bm9uY2Utbm9uY2Utbm9uY2Utbm9uY2U', { timeoutMs });

describe('EXT-CONN-4: asking the server to prove its identity', () => {
  it('sends the nonce and returns the signature', async () => {
    const key = await createServerKeyPair();
    const bodies: unknown[] = [];
    server.events.on('request:start', ({ request }) => {
      void request
        .clone()
        .json()
        .then(
          (body) => bodies.push(body),
          () => undefined,
        );
    });
    server.use(coreApi(origin).identityProof(key));

    const answer = await prove();

    expect(answer).toMatchObject({ kind: 'signature', publicKey: key.publicKey });
    expect(bodies).toEqual([{ nonce: 'bm9uY2Utbm9uY2Utbm9uY2Utbm9uY2U' }]);
    server.events.removeAllListeners();
  });

  it('counts a refused or odd answer as "not my server"', async () => {
    server.use(http.post(url, () => problemResponse(404, 'not-found')));
    expect(await prove()).toEqual({ kind: 'refused' });

    server.use(http.post(url, () => HttpResponse.json({ hello: 'world' })));
    expect(await prove()).toEqual({ kind: 'refused' });

    server.use(http.post(url, () => HttpResponse.text('<html>Router</html>')));
    expect(await prove()).toEqual({ kind: 'refused' });
  });

  it('counts too many proofs, a broken connection or a timeout as no answer', async () => {
    server.use(http.post(url, () => problemResponse(429, 'setup.too-many-requests')));
    expect(await prove()).toEqual({ kind: 'no-answer' });

    server.use(http.post(url, () => HttpResponse.error()));
    expect(await prove()).toEqual({ kind: 'no-answer' });

    // A server or reverse proxy that is restarting is not another server.
    server.use(http.post(url, () => HttpResponse.text('Bad gateway', { status: 502 })));
    expect(await prove()).toEqual({ kind: 'no-answer' });

    server.use(
      http.post(url, async () => {
        await delay(500);
        return HttpResponse.json({});
      }),
    );
    expect(await prove(50)).toEqual({ kind: 'no-answer' });
  });
});
