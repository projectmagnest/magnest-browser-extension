import type { Schemas } from '@magnest-ext/api-client';
import { http, HttpResponse } from 'msw';
import { serverInfo } from '../fixtures';

/**
 * MSW handlers for magnest-core's API, typed with the vendored OpenAPI schemas. `origin` is the server's origin,
 * such as `https://nas:8080`; handlers for other origins do not match, so those requests fail as unreachable.
 */
export const coreApi = (origin: string) => ({
  serverInfo: (info: Schemas['ServerInfo'] = serverInfo()) =>
    http.get(`${origin}/api/v1/server/info`, () => HttpResponse.json(info)),
});

/** Something that answers, but is not Magnest (a router page, another web app). */
export const notMagnest = (origin: string) => http.get(`${origin}/*`, () => HttpResponse.text('<html>Router</html>'));
