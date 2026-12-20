import type { OriginAnswer, ServerInfo, ServerInfoReader } from '@magnest-ext/core';
import { createApiClient } from '@magnest-ext/api-client';

/**
 * Reads `GET /api/v1/server/info` (public in magnest-core) to tell a Magnest server from anything else.
 * - no response (network error, refused, TLS error, timeout) → `no-answer`
 * - any response that is not a valid ServerInfo (other status, HTML, other JSON) → `not-magnest`
 * Rules: packages/adapters/docs/http.md.
 */
export class HttpServerInfoReader implements ServerInfoReader {
  constructor(private readonly fetchFn: typeof fetch = (...args) => fetch(...args)) {}

  async read(origin: string, options: { readonly timeoutMs: number }): Promise<OriginAnswer> {
    // An object, not a `let`: the flag is set inside the fetch callback.
    const progress = { answered: false };
    const client = createApiClient(origin, {
      fetch: async (request) => {
        const response = await this.fetchFn(request);
        progress.answered = true;
        return response;
      },
    });
    try {
      const { data } = await client.GET('/api/v1/server/info', {
        signal: AbortSignal.timeout(options.timeoutMs),
        // Never send cookies of a web session to an address the user has not confirmed yet.
        credentials: 'omit',
      });
      return isServerInfo(data) ? { kind: 'magnest', info: toServerInfo(data) } : { kind: 'not-magnest' };
    } catch {
      // A body that is not JSON throws after the response arrived.
      return progress.answered ? { kind: 'not-magnest' } : { kind: 'no-answer' };
    }
  }
}

function isServerInfo(data: unknown): data is ServerInfo {
  if (typeof data !== 'object' || data === null) return false;
  const value = data as Record<string, unknown>;
  return (
    typeof value['apiVersion'] === 'string' &&
    typeof value['serverVersion'] === 'string' &&
    (value['installationType'] === 'home' || value['installationType'] === 'public')
  );
}

const toServerInfo = ({ apiVersion, serverVersion, installationType }: ServerInfo): ServerInfo => ({
  apiVersion,
  serverVersion,
  installationType,
});
