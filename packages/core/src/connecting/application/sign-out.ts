import { toConnectionState, type ConnectionState } from '../domain/connection';
import type { ConnectionStore } from '../ports/connection-store';
import type { QueueInfo } from '../ports/queue-info';
import type { TokenRevoker } from './token-revoker';

/**
 * EXT-CONN-5: signs out at once; the addresses (and later the queue) stay so the same user can sign in again. The
 * token is ended on the server now, or later if no address answers (`TokenRevoker`).
 */
export class SignOut {
  constructor(
    private readonly store: ConnectionStore,
    private readonly revoker: TokenRevoker,
  ) {}

  async run(): Promise<ConnectionState> {
    const connection = await this.store.load();
    if (!connection) return toConnectionState(undefined);
    const { token, ...rest } = connection;
    const signedOut = { ...rest, status: 'signed-out' as const };
    await this.store.save(signedOut);
    if (token) await this.revoker.revokeOrKeep({ token, addresses: rest.addresses, serverKey: rest.serverKey });
    return toConnectionState(signedOut);
  }
}

export type ChangeServerOutcome =
  { readonly kind: 'changed' } | { readonly kind: 'needs-confirmation'; readonly queued: number };

/**
 * EXT-CONN-5: removes the connection with all its addresses. The queue belongs to this server and user, so a queue
 * that is not empty is deleted only after the user confirmed (`confirmed: true`).
 */
export class ChangeServer {
  constructor(
    private readonly store: ConnectionStore,
    private readonly revoker: TokenRevoker,
    private readonly queue: QueueInfo,
  ) {}

  async run(options: { readonly confirmed: boolean }): Promise<ChangeServerOutcome> {
    const queued = await this.queue.count();
    if (queued > 0 && !options.confirmed) return { kind: 'needs-confirmation', queued };
    const connection = await this.store.load();
    await this.store.clear();
    if (connection?.token) {
      await this.revoker.revokeOrKeep({
        token: connection.token,
        addresses: connection.addresses,
        serverKey: connection.serverKey,
      });
    }
    return { kind: 'changed' };
  }
}
