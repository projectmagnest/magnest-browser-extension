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
  /**
   * A page with one image made for this call only (`generated/<n>.png`, 1600 × 1200, grainy, its own colours), so that tests
   * against a real server never meet a duplicate of an earlier image. Answers the page and the image addresses.
   * `blocked`: the image is on the image host and refused to anyone but the page (a screenshot, EXT-IMG-5).
   */
  generated(options?: { readonly blocked?: boolean }): { readonly pageUrl: string; readonly imageUrl: string };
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
    const blocked = /^\/protected\/(\d+)\.png$/.exec(path);
    if (blocked) {
      if ((request.headers.referer ?? '').startsWith(site.origin))
        send(response, 'image/png', generatedImage(Number(blocked[1])));
      else send(response, 'text/plain', Buffer.from('Hotlinking not allowed'), 403);
      return;
    }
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
      case '/generated': {
        const query = new URL(request.url ?? '/', 'http://x').searchParams;
        const n = Number(query.get('n') ?? '0');
        const src = query.has('blocked')
          ? `${images.origin}/protected/${String(n)}.png`
          : `/generated/${String(n)}.png`;
        send(
          response,
          'text/html',
          Buffer.from(
            `<!doctype html><title>Generated</title><body style="margin:0"><img id="generated" alt="Generated" src="${src}" width="400" height="300"></body>`,
          ),
        );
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
        const generated = /^\/generated\/(\d+)\.png$/.exec(path);
        if (generated) {
          send(response, 'image/png', generatedImage(Number(generated[1])));
          return;
        }
        send(response, 'text/plain', Buffer.from('not found'), 404);
        return;
      }
    }
  });
  let made = 0;
  // Unique across runs too, also against a server that is kept running (MAGNEST_E2E_CORE_URL).
  const run = Date.now();
  return {
    generated: (options = {}) => {
      made += 1;
      const n = String(run * 1000 + made);
      return options.blocked
        ? { pageUrl: `${site.origin}/generated?n=${n}&blocked`, imageUrl: `${images.origin}/protected/${n}.png` }
        : { pageUrl: `${site.origin}/generated?n=${n}`, imageUrl: `${site.origin}/generated/${n}.png` };
    },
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

/** A different picture for every number: grainy like a photo, so that compressing makes it smaller. */
function generatedImage(n: number): Buffer {
  return png(1600, 1200, [(n * 37) % 200, (n * 91) % 200, (Math.floor(n / 7) * 53) % 200], n);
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
