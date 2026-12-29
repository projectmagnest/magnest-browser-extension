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

  collectionNames: (names: Schemas['CollectionName'][] | { status: number; code: string }) =>
    http.get(`${origin}/api/v1/collection-names`, () =>
      Array.isArray(names) ? HttpResponse.json(names) : problem(names.status, names.code),
    ),

  /** Creates a collection with any name, or answers a problem code. Records the requests. */
  createCollection: (answer?: { status: number; code: string }, requests: unknown[] = []) =>
    http.post(`${origin}/api/v1/collections`, async ({ request }) => {
      const { name } = (await request.json()) as Schemas['CollectionDetails'];
      requests.push({ name, authorization: request.headers.get('authorization') });
      if (answer) return problem(answer.status, answer.code);
      const collection: Schemas['Collection'] = {
        id: '00000000-0000-4000-8000-0000000000c1',
        name,
        imageCount: 0,
        newestImages: [],
        createdAt: '2026-12-22T10:00:00Z',
        sectionCount: 0,
        imagesOutsideSections: 0,
        hidden: false,
      };
      return HttpResponse.json(collection, { status: 201 });
    }),

  imageLimits: (limits: Schemas['ImageLimits'] = { maxFileSize: 35_000_000, maxPixels: 100_000_000 }) =>
    http.get(`${origin}/api/v1/images/limits`, () => HttpResponse.json(limits)),

  /** `GET /api/v1/images/save-options` (API 1.2.0), or a problem code. */
  saveOptions: (options: Partial<Schemas['SaveOptions']> | { status: number; code: string } = {}) =>
    http.get(`${origin}/api/v1/images/save-options`, () =>
      'status' in options && 'code' in options
        ? problem(options.status, options.code)
        : HttpResponse.json(saveOptions(options)),
    ),

  /**
   * `GET /api/v1/collections/{id}/sections` (API 1.5.0): `sections` in pages of `limit` (numeric cursors), or a problem
   * code. Records each query.
   */
  sections: (
    collectionId: string,
    sections: Schemas['Section'][] | { status: number; code: string },
    queries: Record<string, string>[] = [],
  ) =>
    http.get(`${origin}/api/v1/collections/${collectionId}/sections`, ({ request }) => {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      queries.push(query);
      if (!Array.isArray(sections)) return problem(sections.status, sections.code);
      const start = Number(query['after'] ?? '0');
      const end = start + Number(query['limit'] ?? '50');
      const page: Schemas['SectionPage'] = {
        items: sections.slice(start, end),
        ...(end < sections.length ? { nextCursor: String(end) } : {}),
      };
      return HttpResponse.json(page);
    }),

  /**
   * `POST /api/v1/images`: saves (201, with `storedAs` when given), answers a duplicate (200) or a problem. Records
   * query, headers and body.
   */
  uploadImage: (
    answer:
      | { kind: 'saved'; storedAs?: Schemas['StoredAs'] }
      | { kind: 'duplicate'; itemId: string; collectionId?: string }
      | { status: number; code: string },
    uploads: UploadRecord[] = [],
  ) =>
    http.post(`${origin}/api/v1/images`, async ({ request }) => {
      const url = new URL(request.url);
      uploads.push({
        query: Object.fromEntries(url.searchParams),
        idempotencyKey: request.headers.get('idempotency-key'),
        contentType: request.headers.get('content-type'),
        authorization: request.headers.get('authorization'),
        body: new Uint8Array(await request.arrayBuffer()),
      });
      if ('status' in answer) return problem(answer.status, answer.code);
      if (answer.kind === 'duplicate') {
        const duplicateOf: Schemas['DuplicateOf'] = {
          itemId: answer.itemId,
          savedAt: '2026-01-02T10:00:00Z',
          ...(answer.collectionId === undefined ? {} : { collectionId: answer.collectionId }),
        };
        return HttpResponse.json({ duplicateOf });
      }
      const saved: Schemas['ImageUploadResult'] = {
        item: gridImage(),
        ...(answer.storedAs ? { storedAs: answer.storedAs } : {}),
      };
      return HttpResponse.json(saved, { status: 201 });
    }),
});

export interface UploadRecord {
  readonly query: Record<string, string>;
  readonly idempotencyKey: string | null;
  readonly contentType: string | null;
  readonly authorization: string | null;
  readonly body: Uint8Array;
}

/** What magnest-core answers by default: its limits, 1024 px and 95 %, originals allowed, room on the disk. */
export const saveOptions = (overrides: Partial<Schemas['SaveOptions']> = {}): Schemas['SaveOptions'] => ({
  limits: { maxFileSize: 35_000_000, maxPixels: 100_000_000 },
  compression: { maxSide: 1024, quality: 95 },
  originalsAllowed: true,
  lastSaveMode: 'compressed',
  diskSpace: { state: 'ok' },
  ...overrides,
});

/** A section as the server answers it (CORE-SEC-1). */
export const section = (collectionId: string, id: string, name: string): Schemas['Section'] => ({
  id,
  collectionId,
  name,
  imageCount: 0,
  createdAt: '2026-12-27T10:00:00Z',
});

export const gridImage = (overrides: Partial<Schemas['GridImage']> = {}): Schemas['GridImage'] => ({
  id: '00000000-0000-4000-8000-0000000000a1',
  width: 1600,
  height: 2160,
  format: 'jpeg',
  animated: false,
  animatedPreview: false,
  savedAt: '2026-12-22T10:00:00Z',
  ...overrides,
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
