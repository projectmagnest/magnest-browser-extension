import { toConnectionState, type ConnectionState } from '../domain/connection';
import type { ConnectionStore } from '../ports/connection-store';

/** What the pages show first, from storage only (EXT-QUEUE-1): not connected, connected or signed out. */
export class GetConnectionState {
  constructor(private readonly store: ConnectionStore) {}

  async run(): Promise<ConnectionState> {
    return toConnectionState(await this.store.load());
  }
}
