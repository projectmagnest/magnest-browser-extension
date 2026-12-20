import type { ConnectionState, ConnectionStore } from '@magnest-ext/core';
import type { Browser } from '@wxt-dev/browser';

const KEY = 'connection';

/**
 * Keeps the connection in `storage.local` (pass `browser.storage.local`), which survives browser restarts and
 * service worker stops. Tests pass `fakeBrowser.storage.local`. Storage keys: packages/adapters/docs/browser.md.
 */
export class BrowserConnectionStore implements ConnectionStore {
  constructor(private readonly area: Browser.storage.StorageArea) {}

  async load(): Promise<ConnectionState> {
    const stored = (await this.area.get(KEY))[KEY];
    return isConnectionState(stored) ? stored : { kind: 'not-connected' };
  }
}

function isConnectionState(value: unknown): value is ConnectionState {
  return typeof value === 'object' && value !== null && (value as { kind?: unknown }).kind === 'not-connected';
}
