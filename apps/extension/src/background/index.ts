import { browser } from 'wxt/browser';
import { serveBackgroundApi } from '../messaging';
import { createBackgroundApi } from './container';

/**
 * Starts the service worker. Chrome stops it when idle and starts it again for each event, so everything here must
 * be registered synchronously and all state must live in storage, never only in memory.
 */
export function startBackground(): void {
  serveBackgroundApi(createBackgroundApi({ storage: browser.storage.local, fetch: (...args) => fetch(...args) }));

  // EXT-CONN-1: after the installation, a page opens that asks for the server's address.
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') void browser.runtime.openOptionsPage();
  });
}
