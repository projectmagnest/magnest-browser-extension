import { CLIENT_ID, parseRedirect, SIGN_IN_TIMEOUT_MS } from '../domain/connect-request';
import { toConnectionState, type Connection, type ConnectionState } from '../domain/connection';
import type { AppTokenApi } from '../ports/app-token-api';
import type { ConnectionStore } from '../ports/connection-store';
import type { PendingSignInStore } from '../ports/pending-sign-in-store';
import type { ResolveServer } from './resolve-server';

/** How the sign-in window ended: with a redirect to the extension, or closed by the user. */
export type SignInWindowResult = { readonly kind: 'redirect'; readonly url: string } | { readonly kind: 'closed' };

export type FinishOutcome =
  | { readonly kind: 'connected'; readonly state: ConnectionState }
  | { readonly kind: 'cancelled' | 'failed' | 'expired' | 'other-server' | 'https-required' };

/**
 * EXT-CONN-1, 4: exchanges the one-time code for the token, then lets the server prove the identity key that came
 * with the token before anything is stored. Signing in again (`mode: again`) must reach the pinned server.
 */
export class FinishConnecting {
  constructor(
    private readonly deps: {
      readonly pending: PendingSignInStore;
      readonly store: ConnectionStore;
      readonly api: AppTokenApi;
      readonly resolver: ResolveServer;
      readonly now: () => number;
    },
  ) {}

  async run(result: SignInWindowResult): Promise<FinishOutcome> {
    const { pending: pendingStore, store, api, resolver, now } = this.deps;
    const pending = await pendingStore.load();
    await pendingStore.clear();
    if (!pending || now() - pending.startedAt > SIGN_IN_TIMEOUT_MS) return { kind: 'expired' };
    if (result.kind === 'closed') return { kind: 'cancelled' };

    const redirect = parseRedirect(result.url, pending.redirectUri, pending.state);
    if (redirect.kind === 'denied') return { kind: 'cancelled' };
    if (redirect.kind === 'invalid') return { kind: 'failed' };

    const exchange = await api.exchange(pending.origin, {
      code: redirect.code,
      redirectUri: pending.redirectUri,
      clientId: CLIENT_ID,
      codeVerifier: pending.codeVerifier,
    });
    if (!exchange.ok) return { kind: exchange.problem === 'https-required' ? 'https-required' : 'failed' };
    const { grant } = exchange;

    const existing = pending.mode === 'again' ? await store.load() : undefined;
    if (pending.mode === 'again' && existing?.serverKey !== grant.serverKey) {
      await api.revoke(pending.origin, grant.accessToken);
      return { kind: 'other-server' };
    }
    if ((await resolver.prove(pending.origin, grant.serverKey)) !== 'proven') {
      await api.revoke(pending.origin, grant.accessToken);
      return { kind: 'failed' };
    }

    const connection: Connection = existing
      ? { ...existing, status: 'connected', user: grant.user, token: grant.accessToken }
      : {
          status: 'connected',
          addresses: [pending.address],
          serverKey: grant.serverKey,
          user: grant.user,
          serverVersion: pending.serverVersion,
          localHintDismissed: false,
          token: grant.accessToken,
        };
    await store.save(connection);
    return { kind: 'connected', state: toConnectionState(connection) };
  }
}
