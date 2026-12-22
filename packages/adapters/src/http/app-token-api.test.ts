import { coreApi, createServerKeyPair, problemResponse, tokenGrant, tokenInfo } from '@magnest-ext/testing';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { HttpAppTokenApi } from './app-token-api';

const origin = 'https://nas.tail.ts.net';
const server = setupServer();
const api = new HttpAppTokenApi();
const exchange = {
  code: 'abc',
  redirectUri: 'https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/',
  clientId: 'magnest-browser-extension',
  codeVerifier: 'v'.repeat(43),
};

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

describe('EXT-CONN-1: exchanging the code for the token', () => {
  it('sends the code with the PKCE verifier and reads the grant', async () => {
    const key = await createServerKeyPair();
    const requests: unknown[] = [];
    server.use(coreApi(origin).tokenExchange(tokenGrant(key), requests));

    const result = await api.exchange(origin, exchange);

    expect(requests).toEqual([{ grantType: 'authorization_code', ...exchange }]);
    expect(result).toEqual({
      ok: true,
      grant: {
        accessToken: 'mgn_token',
        user: { username: 'alex', displayName: 'Alex' },
        serverKey: key.publicKey,
        apiVersion: '1.1.0',
      },
    });
  });

  it.each([
    [400, 'auth.code-invalid', 'code-invalid'],
    [429, 'auth.too-many-attempts', 'too-many-attempts'],
    [403, 'auth.https-required', 'https-required'],
    [500, 'internal', 'failed'],
  ] as const)('maps %s %s', async (status, code, problem) => {
    server.use(coreApi(origin).tokenExchange({ status, code }));

    expect(await api.exchange(origin, exchange)).toEqual({ ok: false, problem });
  });

  it('tells an unreachable server from an unreadable answer', async () => {
    server.use(http.post(`${origin}/api/v1/auth/token`, () => HttpResponse.error()));
    expect(await api.exchange(origin, exchange)).toEqual({ ok: false, problem: 'no-answer' });

    server.use(http.post(`${origin}/api/v1/auth/token`, () => HttpResponse.text('oops', { status: 201 })));
    expect(await api.exchange(origin, exchange)).toEqual({ ok: false, problem: 'failed' });
  });

  it('refuses a grant without a token or server key', async () => {
    const key = await createServerKeyPair();
    const { accessToken, ...withoutToken } = tokenGrant(key);
    server.use(http.post(`${origin}/api/v1/auth/token`, () => HttpResponse.json(withoutToken, { status: 201 })));
    expect(await api.exchange(origin, exchange)).toEqual({ ok: false, problem: 'failed' });

    const { serverIdentity, ...withoutKey } = tokenGrant(key);
    server.use(http.post(`${origin}/api/v1/auth/token`, () => HttpResponse.json(withoutKey, { status: 201 })));
    expect(await api.exchange(origin, exchange)).toEqual({ ok: false, problem: 'failed' });
  });
});

describe('EXT-QUEUE-1, 5: who the token belongs to', () => {
  it('sends the token as a bearer token, without cookies', async () => {
    const headers: Headers[] = [];
    server.events.on('request:start', ({ request }) => headers.push(request.headers));
    server.use(...coreApi(origin).token(new Set(['mgn_token']), tokenInfo()));

    expect(await api.whoAmI(origin, 'mgn_token')).toEqual({
      ok: true,
      user: { username: 'alex', displayName: 'Alex' },
    });
    expect(headers[0]?.get('authorization')).toBe('Bearer mgn_token');
    expect(headers[0]?.get('cookie')).toBeNull();
    server.events.removeAllListeners();
  });

  it('reports a token the server no longer accepts', async () => {
    server.use(...coreApi(origin).token(new Set(), tokenInfo()));

    expect(await api.whoAmI(origin, 'mgn_old')).toEqual({ ok: false, problem: 'token-invalid' });
  });
});

describe('EXT-CONN-5: signing out on the server', () => {
  it('ends the token', async () => {
    const valid = new Set(['mgn_token']);
    server.use(...coreApi(origin).token(valid, tokenInfo()));

    expect(await api.revoke(origin, 'mgn_token')).toEqual({ ok: true });
    expect(valid.size).toBe(0);
    expect(await api.revoke(origin, 'mgn_token')).toEqual({ ok: false, problem: 'token-invalid' });
  });

  it('reports an unreachable server', async () => {
    server.use(http.delete(`${origin}/api/v1/auth/token`, () => HttpResponse.error()));

    expect(await api.revoke(origin, 'mgn_token')).toEqual({ ok: false, problem: 'no-answer' });
  });

  it('reports other errors as failed', async () => {
    server.use(http.delete(`${origin}/api/v1/auth/token`, () => problemResponse(403, 'auth.https-required')));

    expect(await api.revoke(origin, 'mgn_token')).toEqual({ ok: false, problem: 'https-required' });
  });
});
