import type { Connection, PendingRevocation } from '../domain/connection';

/** Keeps the connection between browser sessions (the service worker can stop at any time). */
export interface ConnectionStore {
  load(): Promise<Connection | undefined>;
  save(connection: Connection): Promise<void>;
  clear(): Promise<void>;
  loadRevocations(): Promise<readonly PendingRevocation[]>;
  saveRevocations(revocations: readonly PendingRevocation[]): Promise<void>;
}
