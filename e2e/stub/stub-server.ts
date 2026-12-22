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
  const stub = await listen(server, options.port);
  return { ...stub, validTokens, revokedTokens, publicKey: key.publicKey };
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
