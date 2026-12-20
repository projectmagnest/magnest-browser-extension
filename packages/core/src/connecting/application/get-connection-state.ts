import type { ConnectionState } from '../domain/connection';
import type { ConnectionStore } from '../ports/connection-store';

/** What the toolbar popup shows first (EXT-QUEUE-1): whether the extension is connected. */
export class GetConnectionState {
  constructor(private readonly store: ConnectionStore) {}

  run(): Promise<ConnectionState> {
    return this.store.load();
  }
}
