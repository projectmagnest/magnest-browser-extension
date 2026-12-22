import { createApiClient, type ApiClient } from '@magnest-ext/api-client';

/** Token calls wait longer than address checks (2 s): the server may be slow, the user is not waiting on a list. */
export const TOKEN_TIMEOUT_MS = 10_000;

/**
 * A client for one origin that records whether any response arrived, so a failure can be told apart: no response
 * (unreachable) or a response that could not be read. Requests never carry cookies (`credentials: 'omit'`): the
 * extension authenticates with its token only, and never sends a web session's cookies to an unconfirmed address.
 */
export function trackedClient(fetchFn: typeof fetch, origin: string): { client: ApiClient; answered: () => boolean } {
  const progress = { answered: false };
  const client = createApiClient(origin, {
    credentials: 'omit',
    fetch: async (request) => {
      const response = await fetchFn(request);
      progress.answered = true;
      return response;
    },
  });
  return { client, answered: () => progress.answered };
}

/** The stable `code` of a problem answer (RFC 9457 + magnest-core's codes), if there is one. */
export function problemCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
