import type {
  AppTokenApi,
  CodeExchange,
  ExchangeResult,
  RevokeResult,
  TokenProblem,
  WhoAmIResult,
} from '@magnest-ext/core';
import { bearer, problemCode, TOKEN_TIMEOUT_MS, trackedClient } from './requests';

/**
 * magnest-core's app token endpoints (CORE-AUTH-7): `POST /api/v1/auth/token` (code → token), `GET` (who the token
 * belongs to) and `DELETE` (sign the extension out). The token goes only in the `Authorization` header.
 */
export class HttpAppTokenApi implements AppTokenApi {
  constructor(private readonly fetchFn: typeof fetch = (...args) => fetch(...args)) {}

  async exchange(origin: string, request: CodeExchange): Promise<ExchangeResult> {
    return this.call(origin, async (client) => {
      const { data, error, response } = await client.POST('/api/v1/auth/token', {
        body: { grantType: 'authorization_code', ...request },
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      if (!data) return { ok: false, problem: toProblem(response.status, error) };
      if (!isGrant(data)) return { ok: false, problem: 'failed' };
      return {
        ok: true,
        grant: {
          accessToken: data.accessToken,
          user: { username: data.user.username, displayName: data.user.displayName },
          serverKey: data.serverIdentity.publicKey,
          apiVersion: data.apiVersion,
        },
      };
    });
  }

  async whoAmI(origin: string, token: string): Promise<WhoAmIResult> {
    return this.call(origin, async (client) => {
      const { data, error, response } = await client.GET('/api/v1/auth/token', {
        headers: bearer(token),
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      if (!data) return { ok: false, problem: toProblem(response.status, error) };
      if (!isUser(data.user)) return { ok: false, problem: 'failed' };
      return { ok: true, user: { username: data.user.username, displayName: data.user.displayName } };
    });
  }

  async revoke(origin: string, token: string): Promise<RevokeResult> {
    return this.call(origin, async (client) => {
      const { error, response } = await client.DELETE('/api/v1/auth/token', {
        headers: bearer(token),
        signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      });
      return response.ok ? { ok: true } : { ok: false, problem: toProblem(response.status, error) };
    });
  }

  private async call<T>(
    origin: string,
    run: (client: ReturnType<typeof trackedClient>['client']) => Promise<T | { ok: false; problem: TokenProblem }>,
  ): Promise<T | { ok: false; problem: TokenProblem }> {
    const { client, answered } = trackedClient(this.fetchFn, origin);
    try {
      return await run(client);
    } catch {
      return { ok: false, problem: answered() ? 'failed' : 'no-answer' };
    }
  }
}

function toProblem(status: number, error: unknown): TokenProblem {
  if (status === 401) return 'token-invalid';
  switch (problemCode(error)) {
    case 'auth.code-invalid':
      return 'code-invalid';
    case 'auth.too-many-attempts':
      return 'too-many-attempts';
    case 'auth.https-required':
      return 'https-required';
    default:
      return 'failed';
  }
}

/** Outside data: check the fields that are kept before trusting the generated type. */
function isGrant(data: unknown): data is {
  accessToken: string;
  user: { username: string; displayName: string };
  serverIdentity: { publicKey: string };
  apiVersion: string;
} {
  if (typeof data !== 'object' || data === null) return false;
  const grant = data as Record<string, unknown>;
  const identity = grant['serverIdentity'] as Record<string, unknown> | null | undefined;
  return (
    typeof grant['accessToken'] === 'string' &&
    grant['accessToken'] !== '' &&
    typeof grant['apiVersion'] === 'string' &&
    isUser(grant['user']) &&
    typeof identity === 'object' &&
    identity !== null &&
    typeof identity['publicKey'] === 'string'
  );
}

function isUser(user: unknown): user is { username: string; displayName: string } {
  if (typeof user !== 'object' || user === null) return false;
  const fields = user as Record<string, unknown>;
  return typeof fields['username'] === 'string' && typeof fields['displayName'] === 'string';
}
