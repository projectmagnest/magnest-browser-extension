import type { ConnectionState, ProbeOutcome } from '@magnest-ext/core';

/**
 * Everything UI code may ask the background service worker. The background owns all state and is the only part
 * that talks to the server (docs/messaging.md). Arguments and results must be plain JSON data.
 */
export interface BackgroundApi {
  readonly getConnectionState: () => Promise<ConnectionState>;
  /** EXT-CONN-1: is there a Magnest server at this address? Host permission must be granted before. */
  readonly probeServer: (address: string) => Promise<ProbeOutcome>;
}

/** The same operations as @webext-core/messaging protocol: one message per operation, one argument at most. */
export interface ProtocolMap {
  getConnectionState(): ConnectionState;
  probeServer(address: string): ProbeOutcome;
}
