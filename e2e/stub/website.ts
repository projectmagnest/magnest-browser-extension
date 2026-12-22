import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { png } from './png';

/** Test images: each a real PNG with its own colour, so the stub server can tell them apart. */
export const IMAGES = {
  lake: png(320, 240, [93, 124, 153]),
  forest: png(300, 200, [60, 120, 70]),
  protectedPhoto: png(280, 210, [150, 90, 60]),
} as const;

export interface Website {
  /** The page with the images, e.g. `http://localhost:5555/article`. */
  readonly articleUrl: string;
  readonly origin: string;
  /** Another site that holds images (a different port is a different origin). */
  readonly imageHost: string;
  /** While true, the image host hands out `protected.png` only to pages that show it (Referer), as hotlink guards do. */
  protect: boolean;
  /** Requests to the image host: path and whether cookies came along. */
  readonly imageRequests: { readonly path: string; readonly cookie: string | undefined }[];
  close(): Promise<void>;
}

/**
 * A website for the saving tests: an article on one origin with a same-site image, an image of another site without
 * CORS (readable only from the background), a hotlink-protected image (a screenshot), an SVG (a screenshot).
 */
export async function startWebsite(): Promise<Website> {
  const imageRequests: { path: string; cookie: string | undefined }[] = [];
  const state = { protect: true };
  const images = await listen((request, response) => {
    const path = new URL(request.url ?? '/', 'http://x').pathname;
    imageRequests.push({ path, cookie: request.headers.cookie });
    if (path === '/forest.png') {
      send(response, 'image/png', IMAGES.forest);
      return;
    }
    if (path === '/protected.png') {
      const fromPage = (request.headers.referer ?? '').startsWith(site.origin);
      if (state.protect && !fromPage) {
        send(response, 'text/plain', Buffer.from('Hotlinking not allowed'), 403);
        return;
      }
      send(response, 'image/png', IMAGES.protectedPhoto);
      return;
    }
    send(response, 'text/plain', Buffer.from('not found'), 404);
  });
  const site = await listen((request, response) => {
    const path = new URL(request.url ?? '/', 'http://x').pathname;
    switch (path) {
      case '/article': {
        send(response, 'text/html', Buffer.from(article(images.origin)));
        return;
      }
      case '/strict':
        // A strict Content-Security-Policy: no frames, scripts or connections of others.
        response.setHeader('content-security-policy', "default-src 'self'; frame-src 'none'; img-src 'self'");
        {
          send(response, 'text/html', Buffer.from(article('')));
          return;
        }
      case '/lake.png': {
        send(response, 'image/png', IMAGES.lake);
        return;
      }
      case '/logo.svg': {
        send(
          response,
          'image/svg+xml',
          Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#2BC4D4"/></svg>',
          ),
        );
        return;
      }
      default: {
        send(response, 'text/plain', Buffer.from('not found'), 404);
        return;
      }
    }
  });
  return {
    articleUrl: `${site.origin}/article`,
    origin: site.origin,
    imageHost: images.origin,
    get protect() {
      return state.protect;
    },
    set protect(value: boolean) {
      state.protect = value;
    },
    imageRequests,
    close: async () => {
      await Promise.all([site.close(), images.close()]);
    },
  };
}

/** The article; without an image host (`''`), only its own images. */
function article(imageHost: string): string {
  return `<!doctype html><html><head><title>Three quiet days in the Alps</title>
<style>body{margin:0;padding:40px 48px;font-family:Georgia,serif;background:#F6F4EF;color:#27303C}
img{display:block;margin:16px 0}</style></head><body>
<h1>Three quiet days in the Alps</h1>
<p>We left before sunrise and had the lake to ourselves until noon.</p>
<img id="lake" alt="Lake" src="/lake.png" width="320" height="240">
${
  imageHost
    ? `<img id="forest" alt="Forest" src="${imageHost}/forest.png" width="300" height="200">
<img id="protected" alt="Protected" src="${imageHost}/protected.png" width="280" height="210">`
    : ''
}
<img id="logo" alt="Logo" src="/logo.svg" width="200" height="100">
</body></html>`;
}

function send(response: ServerResponse, type: string, body: Buffer, status = 200): void {
  response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  response.end(body);
}

async function listen(
  handler: (request: IncomingMessage, response: ServerResponse) => void,
): Promise<{ origin: string; close: () => Promise<void> }> {
  const server = createServer(handler);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = (server.address() as AddressInfo).port;
  return {
    origin: `http://localhost:${String(port)}`,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}
