import type {
  Connection,
  ConnectionStore,
  PendingRevocation,
  PendingSignIn,
  PendingSignInStore,
} from '@magnest-ext/core';

/** Keeps the connection and pending revocations in memory. */
export class FakeConnectionStore implements ConnectionStore {
  revocations: readonly PendingRevocation[] = [];

  constructor(public connection?: Connection) {}

  load(): Promise<Connection | undefined> {
    return Promise.resolve(this.connection);
  }

  save(connection: Connection): Promise<void> {
    this.connection = connection;
    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.connection = undefined;
    return Promise.resolve();
  }

  loadRevocations(): Promise<readonly PendingRevocation[]> {
    return Promise.resolve(this.revocations);
  }

  saveRevocations(revocations: readonly PendingRevocation[]): Promise<void> {
    this.revocations = revocations;
    return Promise.resolve();
  }
}

/** Keeps a started sign-in in memory. */
export class FakePendingSignInStore implements PendingSignInStore {
  constructor(public pending?: PendingSignIn) {}

  load(): Promise<PendingSignIn | undefined> {
    return Promise.resolve(this.pending);
  }

  save(pending: PendingSignIn): Promise<void> {
    this.pending = pending;
    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.pending = undefined;
    return Promise.resolve();
  }
}
