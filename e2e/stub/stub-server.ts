import type { Schemas } from '@magnest-ext/api-client';
import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * Small stand-ins for magnest-core, for E2E tests that must not depend on Docker. Answers are typed with the vendored
 * OpenAPI schemas, so a change in core's API breaks the type check here. See docs/stub-server.md.
 */
export interface StubServer {
  /** e.g. `localhost:51234` — what a user would type. */
  readonly address: string;
  readonly origin: string;
  readonly port: number;
  close(): Promise<void>;
}

/** A Magnest-like server: what it answers, and what it was asked. */
export interface MagnestStub extends StubServer {
  /** Tokens the server accepts. Clearing it is "Sign out" in the web app's Settings › Devices. */
  readonly validTokens: Set<string>;
  /** Tokens ended with `DELETE /api/v1/auth/token`. */
  readonly revokedTokens: string[];
  /** The identity key, base64url (as in `server/info`). */
  readonly publicKey: string;
  /** The user's collections, newest addition first (`collection-names`); `POST /collections` adds to the front. */
  readonly collections: Schemas['CollectionName'][];
  /** `GET /api/v1/images/limits` and the limits in the save options; change it to refuse images. */
  limits: Schemas['ImageLimits'];
  /** The user's size and quality in `GET /api/v1/images/save-options` (API 1.2.0). */
  compression: Schemas['CompressionSettings'];
  /** False: an admin turned originals off; `mode=original` is stored compressed (CORE-IMG-16). */
  originalsAllowed: boolean;
  /**
   * The sections of each collection, newest first (`GET /collections/{id}/sections`, API 1.5.0, pages of `limit`).
   * Removing one is deleting it in the web app: an upload into it then answers `content.section-not-found`.
   */
  readonly sections: Map<string, Schemas['Section'][]>;
  /** Gives a collection sections with these names (newest first); returns them. */
  addSections(collectionId: string, ...names: string[]): Schemas['Section'][];
  /** Every sections request, with its query. */
  readonly sectionRequests: { readonly collectionId: string; readonly query: Record<string, string> }[];
  /** While set, the sections answer only after this many milliseconds. */
  sectionsDelayMs: number;
  /** While true, the sections answer 500. */
  sectionsFail: boolean;
  /** The next upload is stored, but its answer never arrives (the connection is cut): a lost answer. */
  loseNextAnswer: boolean;
  /** While true, uploads answer 503 `updates.update-in-progress` (API 1.3.0). */
  updating: boolean;
  /** Every `POST /api/v1/images` request, also repeats. */
  readonly uploads: StubUpload[];
  /** The saved images. */
  readonly items: StubItem[];
}

export interface StubUpload {
  readonly query: Record<string, string>;
  readonly idempotencyKey: string | undefined;
  readonly contentType: string | undefined;
  readonly bytes: Buffer;
}

export interface StubItem {
  readonly id: string;
  readonly collectionId: string | undefined;
  readonly sectionId: string | undefined;
  readonly mode: string;
  /** How the stub "stored" it: `compressed` for `mode=original` while originals are off. */
  readonly storedAs: Schemas['StoredAs'];
  readonly fileName: string | undefined;
  readonly sourceUrl: string | undefined;
  readonly screenshot: boolean;
  readonly bytes: Buffer;
}

export interface StubOptions {
  /** Overrides of the server info, e.g. `{ setupOpen: true }` or `{ apiVersion: '1.0.0' }`. */
  readonly info?: Partial<Schemas['ServerInfo']>;
  /** A fixed port, e.g. to put another server at the address of a stopped one. */
  readonly port?: number;
  readonly user?: Schemas['AppTokenUser'];
}

interface IdentityKey {
  readonly privateKey: KeyObject;
  readonly publicKey: string;
}

interface IssuedCode {
  readonly redirectUri: string;
  readonly challenge: string;
}

const ALEX: Schemas['AppTokenUser'] = {
  userId: '00000000-0000-4000-8000-000000000002',
  username: 'alex',
  displayName: 'Alex',
};

/**
 * A Magnest server over plain HTTP on a port of localhost: server info, the identity proof (a real Ed25519 key), a
 * minimal connect page with "Connect" and "Cancel" (core's web app page without signing in), and the token endpoints
 * with PKCE S256. Each stub has its own identity, so two stubs are two different Magnest servers.
 */
export async function startMagnestStub(options: StubOptions = {}): Promise<MagnestStub> {
  const key = createIdentityKey();
  const user = options.user ?? ALEX;
  const codes = new Map<string, IssuedCode>();
  const validTokens = new Set<string>();
  const revokedTokens: string[] = [];
  const collections: Schemas['CollectionName'][] = [];
  const uploads: StubUpload[] = [];
  const items: StubItem[] = [];
  const sections = new Map<string, Schemas['Section'][]>();
  const sectionRequests: MagnestStub['sectionRequests'][number][] = [];
  /** Idempotency: the first answer per key is given again (API 1.1.0). */
  const answered = new Map<string, { status: number; value: Schemas['ImageUploadResult'] }>();
  const info: Schemas['ServerInfo'] = {
    apiVersion: '1.1.0',
    serverVersion: '0.2.0',
    installationType: 'home',
    setupOpen: false,
    httpsRequired: false,
    identity: { algorithm: 'ed25519', publicKey: key.publicKey },
    ...options.info,
  };

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? '/', 'http://stub');
    const route = `${request.method ?? 'GET'} ${url.pathname}`;
    const sectionsOf = /^GET \/api\/v1\/collections\/([^/]+)\/sections$/.exec(route)?.[1];
    if (sectionsOf !== undefined) {
      await listSections(request, response, url, decodeURIComponent(sectionsOf));
      return;
    }
    switch (route) {
      case 'GET /api/v1/server/info': {
        json(response, 200, info);
        return;
      }
      case 'POST /api/v1/server/identity-proof': {
        const { nonce } = (await body(request)) as Schemas['IdentityProofRequest'];
        const message = Buffer.from(`magnest-identity-v1\n${nonce}`, 'utf8');
        const proof: Schemas['IdentityProof'] = {
          publicKey: key.publicKey,
          signature: sign(null, message, key.privateKey).toString('base64url'),
        };
        json(response, 200, proof);
        return;
      }
      case 'GET /connect': {
        connectPage(response, url, codes);
        return;
      }
      case 'POST /api/v1/auth/token': {
        exchange(response, (await body(request)) as Schemas['AppTokenRequest']);
        return;
      }
      case 'GET /api/v1/auth/token': {
        if (!validTokens.has(tokenOf(request))) {
          problem(response, 401, 'auth.token-invalid');
          return;
        }
        const answer: Schemas['AppTokenInfo'] = {
          deviceId: '00000000-0000-4000-8000-000000000001',
          appName: 'Magnest for Chrome',
          scopes: ['collections:read', 'images:write'],
          user,
        };
        json(response, 200, answer);
        return;
      }
      case 'DELETE /api/v1/auth/token': {
        const token = tokenOf(request);
        if (!validTokens.delete(token)) {
          problem(response, 401, 'auth.token-invalid');
          return;
        }
        revokedTokens.push(token);
        response.writeHead(204).end();
        return;
      }
      case 'GET /api/v1/collection-names': {
        if (!authorized(request, response)) return;
        json(response, 200, collections);
        return;
      }
      case 'POST /api/v1/collections': {
        if (!authorized(request, response)) return;
        const { name } = (await body(request)) as Schemas['CollectionDetails'];
        const trimmed = name.trim();
        if (['unsorted', 'magpie'].includes(trimmed.toLowerCase())) {
          problem(response, 422, 'content.collection-name-reserved');
          return;
        }
        if (collections.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
          problem(response, 409, 'content.collection-name-taken');
          return;
        }
        const collection: Schemas['Collection'] = {
          id: uuid(),
          name: trimmed,
          imageCount: 0,
          newestImages: [],
          createdAt: new Date().toISOString(),
          sectionCount: 0,
          imagesOutsideSections: 0,
          hidden: false,
        };
        collections.unshift({ id: collection.id, name: collection.name });
        json(response, 201, collection);
        return;
      }
      case 'GET /api/v1/images/limits': {
        if (!authorized(request, response)) return;
        json(response, 200, stub.limits);
        return;
      }
      case 'GET /api/v1/images/save-options': {
        if (!authorized(request, response)) return;
        const options: Schemas['SaveOptions'] = {
          limits: stub.limits,
          compression: stub.compression,
          originalsAllowed: stub.originalsAllowed,
          lastSaveMode: 'original',
          diskSpace: { state: 'ok' },
        };
        json(response, 200, options);
        return;
      }
      case 'POST /api/v1/images': {
        if (!authorized(request, response)) return;
        await upload(request, response, url);
        return;
      }
      case 'GET /':
        response.writeHead(200, { 'content-type': 'text/html' });
        response.end('<!doctype html><title>Magnest</title><h1>Library</h1>');
        return;
      default: {
        problem(response, 404, 'not-found');
        return;
      }
    }
  };

  const authorized = (request: IncomingMessage, response: ServerResponse): boolean => {
    if (validTokens.has(tokenOf(request))) return true;
    problem(response, 401, 'auth.token-invalid');
    return false;
  };

  const listSections = async (request: IncomingMessage, response: ServerResponse, url: URL, collectionId: string) => {
    if (!authorized(request, response)) return;
    const query = Object.fromEntries(url.searchParams);
    sectionRequests.push({ collectionId, query });
    if (stub.sectionsDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, stub.sectionsDelayMs));
    if (stub.sectionsFail) {
      problem(response, 500, 'internal');
      return;
    }
    if (!collections.some((c) => c.id === collectionId)) {
      problem(response, 404, 'content.collection-not-found');
      return;
    }
    const limit = Number(query['limit'] ?? '50');
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      problem(response, 400, 'paging.limit-invalid');
      return;
    }
    const all = sections.get(collectionId) ?? [];
    const start = query['after'] === undefined ? 0 : Number(query['after']);
    const end = start + limit;
    const page: Schemas['SectionPage'] = {
      items: all.slice(start, end),
      ...(end < all.length ? { nextCursor: String(end) } : {}),
    };
    json(response, 200, page);
  };

  const upload = async (request: IncomingMessage, response: ServerResponse, url: URL) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const bytes = Buffer.concat(chunks);
    const query = Object.fromEntries(url.searchParams);
    const key = request.headers['idempotency-key'];
    const idempotencyKey = typeof key === 'string' ? key : undefined;
    const contentType = request.headers['content-type'];
    uploads.push({ query, idempotencyKey, contentType, bytes });
    const previous = idempotencyKey ? answered.get(idempotencyKey) : undefined;
    // "Save anyway" repeats the key with duplicates=save after a duplicate answer: that one is saved.
    if (previous && !(previous.value.duplicateOf && query['duplicates'] === 'save')) {
      response.setHeader('Idempotent-Replayed', 'true');
      json(response, previous.status, previous.value);
      return;
    }
    if (stub.updating) {
      problem(response, 503, 'updates.update-in-progress');
      return;
    }
    if (bytes.length > stub.limits.maxFileSize) {
      problem(response, 422, 'storage.image-too-large');
      return;
    }
    const collectionId = query['collectionId'];
    if (collectionId && !collections.some((c) => c.id === collectionId)) {
      problem(response, 404, 'content.collection-not-found');
      return;
    }
    const sectionId = query['sectionId'];
    if (sectionId && !(sections.get(collectionId ?? '') ?? []).some((s) => s.id === sectionId)) {
      // As core: checked after the collection; nothing is stored, so the key can be used again.
      problem(response, 404, 'content.section-not-found');
      return;
    }
    const same = items.find((item) => item.bytes.equals(bytes));
    let answer: { status: number; value: Schemas['ImageUploadResult'] };
    if (same && query['duplicates'] !== 'save') {
      // As core (API 1.5.0): an image only in a hidden collection names that collection.
      const hiddenIn = collections.find((c) => c.id === same.collectionId && c.hidden === true);
      const duplicateOf: Schemas['DuplicateOf'] = {
        itemId: same.id,
        savedAt: new Date().toISOString(),
        ...(hiddenIn ? { collectionId: hiddenIn.id } : {}),
      };
      answer = { status: 200, value: { duplicateOf } };
    } else {
      const item: StubItem = {
        id: uuid(),
        collectionId,
        sectionId,
        mode: query['mode'] ?? '',
        storedAs: query['mode'] === 'original' && stub.originalsAllowed ? 'original' : 'compressed',
        fileName: query['fileName'],
        sourceUrl: query['sourceUrl'],
        screenshot: query['screenshot'] === 'true',
        bytes,
      };
      items.push(item);
      const image: Schemas['GridImage'] = {
        id: item.id,
        width: 1,
        height: 1,
        format: 'png',
        animated: false,
        animatedPreview: false,
        savedAt: new Date().toISOString(),
      };
      answer = { status: 201, value: { item: image, storedAs: item.storedAs } };
    }
    if (idempotencyKey) answered.set(idempotencyKey, answer);
    if (stub.loseNextAnswer) {
      // Cut in the middle of the answer: the browser repeats a request whose connection closed before any byte of
      // the answer arrived, but not this one.
      stub.loseNextAnswer = false;
      response.writeHead(answer.status, { 'content-type': 'application/json', 'content-length': '4096' });
      response.write('{"item":');
      setTimeout(() => response.socket?.destroy(), 50);
      return;
    }
    json(response, answer.status, answer.value);
  };

  const exchange = (response: ServerResponse, request: Schemas['AppTokenRequest']) => {
    const issued = codes.get(request.code);
    codes.delete(request.code);
    const challenge = createHash('sha256').update(request.codeVerifier).digest('base64url');
    if (!issued || issued.redirectUri !== request.redirectUri || issued.challenge !== challenge) {
      problem(response, 400, 'auth.code-invalid');
      return;
    }
    const accessToken = `mgn_${randomBytes(32).toString('base64url')}`;
    validTokens.add(accessToken);
    const grant: Schemas['AppTokenGrant'] = {
      accessToken,
      tokenType: 'Bearer',
      scopes: ['collections:read', 'images:write'],
      deviceId: '00000000-0000-4000-8000-000000000001',
      user,
      serverIdentity: { algorithm: 'ed25519', publicKey: key.publicKey },
      apiVersion: info.apiVersion,
    };
    json(response, 201, grant);
  };

  const server = createServer((request, response) => {
    handle(request, response).catch(() => {
      problem(response, 500, 'internal');
    });
  });
  const listening = await listen(server, options.port);
  const stub: MagnestStub = {
    ...listening,
    validTokens,
    revokedTokens,
    publicKey: key.publicKey,
    collections,
    limits: { maxFileSize: 35_000_000, maxPixels: 100_000_000 },
    compression: { maxSide: 1024, quality: 95 },
    originalsAllowed: true,
    sections,
    addSections: (collectionId, ...names) => {
      const created = names.map((name, i) => ({
        id: uuid(),
        collectionId,
        name,
        imageCount: 0,
        createdAt: new Date(Date.now() - i * 1000).toISOString(),
      }));
      sections.set(collectionId, created);
      return created;
    },
    sectionRequests,
    sectionsDelayMs: 0,
    sectionsFail: false,
    loseNextAnswer: false,
    updating: false,
    uploads,
    items,
  };
  return stub;
}

function uuid(): string {
  return crypto.randomUUID();
}

/**
 * Stands in for core's web app page `/connect` (CORE-AUTH-7): the user is already signed in; "Connect" sends the
 * browser back to the extension with a one-time code, "Cancel" with `error=access_denied`.
 */
function connectPage(response: ServerResponse, url: URL, codes: Map<string, IssuedCode>) {
  const redirectUri = url.searchParams.get('redirect_uri') ?? '';
  const state = url.searchParams.get('state') ?? '';
  const code = randomBytes(16).toString('base64url');
  codes.set(code, { redirectUri, challenge: url.searchParams.get('code_challenge') ?? '' });
  const back = (query: Record<string, string>) => {
    const target = new URL(redirectUri);
    for (const [name, value] of Object.entries(query)) target.searchParams.set(name, value);
    return escapeHtml(target.toString());
  };
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end(
    `<!doctype html><title>Connect</title><h1>Connect Magnest for Chrome?</h1>` +
      `<p>Scope: ${escapeHtml(url.searchParams.get('scope') ?? '')}. Platform: ${escapeHtml(url.searchParams.get('platform') ?? '')}.</p>` +
      `<a href="${back({ code, state })}">Connect</a> <a href="${back({ error: 'access_denied', state })}">Cancel</a>`,
  );
}

/** Something else on the network, such as a router's page: answers every request with HTML. */
export function startOtherServer(): Promise<StubServer> {
  return listen(
    createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<!doctype html><title>Router</title><h1>Router login</h1>');
    }),
  );
}

/** A port on localhost where nothing listens. */
export async function freePort(): Promise<number> {
  const stub = await startOtherServer();
  await stub.close();
  return stub.port;
}

function createIdentityKey(): IdentityKey {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const jwk = publicKey.export({ format: 'jwk' });
  return { privateKey, publicKey: jwk.x ?? '' };
}

function json(response: ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

function problem(response: ServerResponse, status: number, code: string) {
  response.writeHead(status, { 'content-type': 'application/problem+json' });
  response.end(JSON.stringify({ type: 'about:blank', title: code, status, code }));
}

async function body(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

function tokenOf(request: IncomingMessage): string {
  return (request.headers.authorization ?? '').replace(/^Bearer /, '');
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function listen(server: Server, port = 0): Promise<StubServer> {
  return new Promise((resolvePromise) => {
    server.listen(port, '127.0.0.1', () => {
      const actual = (server.address() as AddressInfo).port;
      resolvePromise({
        address: `localhost:${String(actual)}`,
        origin: `http://localhost:${String(actual)}`,
        port: actual,
        close: () =>
          new Promise((resolveClose) => {
            server.closeAllConnections();
            server.close(() => {
              resolveClose();
            });
          }),
      });
    });
  });
}
