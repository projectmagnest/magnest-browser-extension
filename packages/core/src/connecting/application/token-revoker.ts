import type { PendingRevocation } from '../domain/connection';
import type { AppTokenApi } from '../ports/app-token-api';
import type { ConnectionStore } from '../ports/connection-store';
import type { ResolveServer } from './resolve-server';

/**
 * Ends a token on the server (EXT-CONN-5). If no address of the server answers, the token is kept as a pending
 * revocation and tried again later (`RetryRevocations`); the token is sent only to an origin that proved the key.
 */
export class TokenRevoker {
  constructor(
    private readonly resolver: ResolveServer,
    private readonly api: AppTokenApi,
    private readonly store: ConnectionStore,
  ) {}

  /** Tries now; keeps it for later if the server cannot be reached. */
  async revokeOrKeep(revocation: PendingRevocation): Promise<void> {
    if (await this.attempt(revocation)) return;
    await this.store.saveRevocations([...(await this.store.loadRevocations()), revocation]);
  }

  /** True when the token is gone (ended now, or already ended); false to try again later. */
  async attempt(revocation: PendingRevocation): Promise<boolean> {
    const inUse = await this.resolver.first(revocation.addresses, revocation.serverKey);
    if (!inUse) return false;
    const result = await this.api.revoke(inUse.origin, revocation.token);
    return result.ok || result.problem === 'token-invalid';
  }
}

/** Retries pending revocations, e.g. whenever the service worker wakes up. */
export class RetryRevocations {
  constructor(
    private readonly revoker: TokenRevoker,
    private readonly store: ConnectionStore,
  ) {}

  async run(): Promise<void> {
    const pending = await this.store.loadRevocations();
    if (pending.length === 0) return;
    const kept: PendingRevocation[] = [];
    for (const revocation of pending) if (!(await this.revoker.attempt(revocation))) kept.push(revocation);
    // Revocations added while this ran are kept too.
    const added = (await this.store.loadRevocations()).filter(
      (item) => !pending.some((old) => old.token === item.token),
    );
    await this.store.saveRevocations([...kept, ...added]);
  }
}
