import type { ConnectionState, ConnectionStore } from '@magnest-ext/core';

/** Keeps the connection in memory. */
export class FakeConnectionStore implements ConnectionStore {
  constructor(private state: ConnectionState = { kind: 'not-connected' }) {}

  load(): Promise<ConnectionState> {
    return Promise.resolve(this.state);
  }

  set(state: ConnectionState): void {
    this.state = state;
  }
}
