import { toConnectionState, type AddressCheck, type Connection, type ConnectionState } from '../domain/connection';
import type { AppTokenApi } from '../ports/app-token-api';
import type { ConnectionStore } from '../ports/connection-store';
import type { ResolveServer } from './resolve-server';

export interface ConnectionCheck {
  readonly state: ConnectionState;
  readonly checks: readonly AddressCheck[];
  /** The address in use, or `undefined` when no address of the server answers (unreachable). */
  readonly inUse?: string;
  /** The web app at the address in use ("Open library", EXT-QUEUE-1). */
  readonly libraryUrl?: string;
}

/**
 * What the settings and the toolbar popup show (EXT-CONN-2, 4, QUEUE-1): every address with its status, the one in
 * use, and whether the server still accepts the token (`401` → signed out, EXT-QUEUE-5). When another server answers
 * at every address, the server's identity is gone (EXT-CONN-4): the extension is signed out and must be connected
 * again; the token is dropped without sending it anywhere.
 */
export class CheckConnection {
  constructor(
    private readonly store: ConnectionStore,
    private readonly resolver: ResolveServer,
    private readonly api: AppTokenApi,
  ) {}

  async run(): Promise<ConnectionCheck> {
    const connection = await this.store.load();
    if (!connection) return { state: toConnectionState(undefined), checks: [] };
    const { checks, inUse } = await this.resolver.all(connection.addresses, connection.serverKey);
    if (connection.status === 'connected' && connection.token) {
      if (checks.every((check) => check.status === 'other-server')) {
        await this.signOutLocally(connection.token);
      } else if (inUse) {
        await this.refreshUser(connection, inUse.origin, connection.token);
      }
    }
    // The user may have signed out or changed the server meanwhile: answer what is stored now.
    const latest = await this.store.load();
    if (!latest) return { state: toConnectionState(undefined), checks: [] };
    const state = toConnectionState(latest);
    return inUse ? { state, checks, inUse: inUse.address, libraryUrl: `${inUse.origin}/` } : { state, checks };
  }

  private async refreshUser(connection: Connection, origin: string, token: string): Promise<void> {
    const answer = await this.api.whoAmI(origin, token);
    if (answer.ok) {
      const same =
        answer.user.username === connection.user.username && answer.user.displayName === connection.user.displayName;
      if (!same) await this.update(token, (current) => ({ ...current, user: answer.user }));
    } else if (answer.problem === 'token-invalid') {
      await this.signOutLocally(token);
    }
  }

  private signOutLocally(token: string): Promise<void> {
    return this.update(token, ({ token: ended, ...rest }) => ({ ...rest, status: 'signed-out' }));
  }

  /**
   * Changes the stored connection as it is now (the checks take seconds; the user may have changed something
   * meanwhile), and only while it still has the token the check was about.
   */
  private async update(token: string, change: (current: Connection) => Connection): Promise<void> {
    const current = await this.store.load();
    if (current?.token === token) await this.store.save(change(current));
  }
}
