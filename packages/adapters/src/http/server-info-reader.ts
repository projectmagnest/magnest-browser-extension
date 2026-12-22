import type { OriginAnswer, ServerIdentityKey, ServerInfo, ServerInfoReader } from '@magnest-ext/core';
import { trackedClient } from './requests';

/**
 * Reads `GET /api/v1/server/info` (public in magnest-core) to tell a Magnest server from anything else.
 * - no response (network error, refused, TLS error, timeout) → `no-answer`
 * - any response that is not a valid ServerInfo (other status, HTML, other JSON) → `not-magnest`
 * Fields added in API 1.1.0 (`setupOpen`, `httpsRequired`, `identity`) are optional: older servers lack them.
 * Rules: packages/adapters/docs/http.md.
 */
export class HttpServerInfoReader implements ServerInfoReader {
  constructor(private readonly fetchFn: typeof fetch = (...args) => fetch(...args)) {}

  async read(origin: string, options: { readonly timeoutMs: number }): Promise<OriginAnswer> {
    const { client, answered } = trackedClient(this.fetchFn, origin);
    try {
      const { data } = await client.GET('/api/v1/server/info', { signal: AbortSignal.timeout(options.timeoutMs) });
      const info = toServerInfo(data);
      return info ? { kind: 'magnest', info } : { kind: 'not-magnest' };
    } catch {
      // A body that is not JSON throws after the response arrived.
      return answered() ? { kind: 'not-magnest' } : { kind: 'no-answer' };
    }
  }
}

function toServerInfo(data: unknown): ServerInfo | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const value = data as Record<string, unknown>;
  const { apiVersion, serverVersion, installationType } = value;
  if (typeof apiVersion !== 'string' || typeof serverVersion !== 'string') return undefined;
  if (installationType !== 'home' && installationType !== 'public') return undefined;
  const identity = toIdentity(value['identity']);
  return {
    apiVersion,
    serverVersion,
    installationType,
    setupOpen: value['setupOpen'] === true,
    httpsRequired: value['httpsRequired'] === true,
    ...(identity ? { identity } : {}),
  };
}

function toIdentity(value: unknown): ServerIdentityKey | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { algorithm, publicKey } = value as Record<string, unknown>;
  return algorithm === 'ed25519' && typeof publicKey === 'string' ? { algorithm, publicKey } : undefined;
}
