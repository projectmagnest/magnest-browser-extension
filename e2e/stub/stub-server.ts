import type { Schemas } from '@magnest-ext/api-client';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * A tiny stand-in for magnest-core, for E2E tests that must not depend on Docker. Answers are typed with the
 * vendored OpenAPI schemas, so a change in core's API breaks the type check here. See docs/stub-server.md.
 */
export interface StubServer {
  /** e.g. `localhost:51234` — what a user would type. */
  readonly address: string;
  readonly origin: string;
  close(): Promise<void>;
}

export interface StubOptions {
  serverInfo?: Schemas['ServerInfo'];
}

const defaultInfo: Schemas['ServerInfo'] = { apiVersion: '1.0.0', serverVersion: '0.1.0', installationType: 'home' };

/** A Magnest server over plain HTTP on a free port of localhost. */
export function startMagnestStub(options: StubOptions = {}): Promise<StubServer> {
  return listen(
    createServer((request, response) => {
      if (request.method === 'GET' && request.url === '/api/v1/server/info') {
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify(options.serverInfo ?? defaultInfo));
        return;
      }
      response.writeHead(404, { 'content-type': 'application/problem+json' });
      response.end(JSON.stringify({ status: 404, code: 'not-found' }));
    }),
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
  const port = Number(stub.address.split(':')[1]);
  await stub.close();
  return port;
}

function listen(server: Server): Promise<StubServer> {
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolvePromise({
        address: `localhost:${port}`,
        origin: `http://localhost:${port}`,
        close: () =>
          new Promise((resolveClose) => {
            server.close(() => {
              resolveClose();
            });
          }),
      });
    });
  });
}
