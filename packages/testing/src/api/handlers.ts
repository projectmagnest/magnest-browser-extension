import type { Schemas } from '@magnest-ext/api-client';
import { http, HttpResponse } from 'msw';
import { serverInfo } from '../fixtures';
import type { ServerKeyPair } from './server-key';

const problem = (status: number, code: string) =>
  HttpResponse.json(
    { type: 'about:blank', title: code, status, code },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );

/**
 * MSW handlers for magnest-core's API, typed with the vendored OpenAPI schemas. `origin` is the server's origin,
 * such as `https://nas:8080`; handlers for other origins do not match, so those requests fail as unreachable.
 */
export const coreApi = (origin: string) => ({
  serverInfo: (info: Schemas['ServerInfo'] = serverInfo()) =>
    http.get(`${origin}/api/v1/server/info`, () => HttpResponse.json(info)),

  /** Signs every nonce with `key` (EXT-CONN-4). */
  identityProof: (key: ServerKeyPair) =>
    http.post(`${origin}/api/v1/server/identity-proof`, async ({ request }) => {
      const { nonce } = (await request.json()) as Schemas['IdentityProofRequest'];
      return HttpResponse.json(await key.prove(nonce));
    }),

  /** Exchanges any code for `grant`, or answers a problem code. Records the requests. */
  tokenExchange: (grant: Schemas['AppTokenGrant'] | { status: number; code: string }, requests: unknown[] = []) =>
    http.post(`${origin}/api/v1/auth/token`, async ({ request }) => {
      requests.push(await request.json());
      return 'accessToken' in grant ? HttpResponse.json(grant, { status: 201 }) : problem(grant.status, grant.code);
    }),

  /** `GET` / `DELETE /api/v1/auth/token` for the tokens in `valid`; others answer `401 auth.token-invalid`. */
  token: (valid: Set<string>, info: Schemas['AppTokenInfo']) => [
    http.get(`${origin}/api/v1/auth/token`, ({ request }) =>
      valid.has(tokenOf(request)) ? HttpResponse.json(info) : problem(401, 'auth.token-invalid'),
    ),
    http.delete(`${origin}/api/v1/auth/token`, ({ request }) => {
      if (!valid.delete(tokenOf(request))) return problem(401, 'auth.token-invalid');
      return new HttpResponse(null, { status: 204 });
    }),
  ],
});

/** A token grant as magnest-core answers it, for `key`. */
export const tokenGrant = (key: ServerKeyPair, accessToken = 'mgn_token'): Schemas['AppTokenGrant'] => ({
  accessToken,
  tokenType: 'Bearer',
  scopes: ['collections:read', 'images:write'],
  deviceId: '00000000-0000-4000-8000-000000000001',
  user: { userId: '00000000-0000-4000-8000-000000000002', username: 'alex', displayName: 'Alex' },
  serverIdentity: { algorithm: 'ed25519', publicKey: key.publicKey },
  apiVersion: '1.1.0',
});

export const tokenInfo = (): Schemas['AppTokenInfo'] => ({
  deviceId: '00000000-0000-4000-8000-000000000001',
  appName: 'Magnest for Chrome',
  scopes: ['collections:read', 'images:write'],
  user: { userId: '00000000-0000-4000-8000-000000000002', username: 'alex', displayName: 'Alex' },
});

/** Something that answers, but is not Magnest (a router page, another web app). */
export const notMagnest = (origin: string) => http.all(`${origin}/*`, () => HttpResponse.text('<html>Router</html>'));

export { problem as problemResponse };

function tokenOf(request: Request): string {
  return (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
}
