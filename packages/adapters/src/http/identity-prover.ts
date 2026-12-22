import type { IdentityProver, ProofAnswer } from '@magnest-ext/core';
import { trackedClient } from './requests';

/**
 * `POST /api/v1/server/identity-proof` (EXT-CONN-4). No response, `429` (too many proofs from this network address)
 * or a `5xx` (server or proxy restarting) counts as no answer: the address is skipped for now, not marked as another
 * server. Any other answer without a signature means that this is not the pinned server.
 */
export class HttpIdentityProver implements IdentityProver {
  constructor(private readonly fetchFn: typeof fetch = (...args) => fetch(...args)) {}

  async prove(origin: string, nonce: string, options: { readonly timeoutMs: number }): Promise<ProofAnswer> {
    const { client, answered } = trackedClient(this.fetchFn, origin);
    try {
      const { data, response } = await client.POST('/api/v1/server/identity-proof', {
        body: { nonce },
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (response.status === 429 || response.status >= 500) return { kind: 'no-answer' };
      if (data && typeof data.publicKey === 'string' && typeof data.signature === 'string') {
        return { kind: 'signature', publicKey: data.publicKey, signature: data.signature };
      }
      return { kind: 'refused' };
    } catch {
      return answered() ? { kind: 'refused' } : { kind: 'no-answer' };
    }
  }
}
