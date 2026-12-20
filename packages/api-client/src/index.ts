// @magnest-ext/api-client: typed client for magnest-core's HTTP API, generated from the vendored OpenAPI
// description in spec/ (see docs/syncing-core-api.md). Only adapters call the server; types are used by tests too.
import createClient, { type ClientOptions } from 'openapi-fetch';
import type { components, paths } from './generated/schema';

export type { components, paths } from './generated/schema';

/** Schemas of the API by name, e.g. `Schemas['ServerInfo']`. Never write DTO types by hand. */
export type Schemas = components['schemas'];

/** The API version this extension is built against (`info.version` of the vendored spec). */
export { API_VERSION } from './generated/version';

export type ApiClient = ReturnType<typeof createClient<paths>>;

/** A client for one origin of a server, e.g. `https://nas:8080`. Paths start with `/api/v1/...`. */
export function createApiClient(origin: string, options: Omit<ClientOptions, 'baseUrl'> = {}): ApiClient {
  return createClient<paths>({ ...options, baseUrl: origin });
}
