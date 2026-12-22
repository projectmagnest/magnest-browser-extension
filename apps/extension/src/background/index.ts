import { browser } from 'wxt/browser';
import { serveBackgroundApi } from '../messaging';
import { createBackground } from './container';

/**
 * Starts the service worker. Chrome stops it when idle and starts it again for each event, so everything here must
 * be registered synchronously and all state must live in storage, never only in memory.
 */
export function startBackground(): void {
  const background = createBackground({
    storage: browser.storage.local,
    sessionStorage: browser.storage.session,
    fetch: (...args) => fetch(...args),
    crypto: globalThis.crypto,
    config: {
      platform: import.meta.env.BROWSER === 'edge' ? 'edge' : 'chrome',
      redirectUri: browser.identity.getRedirectURL(),
    },
    now: () => Date.now(),
  });
  serveBackgroundApi(background.api);

  // EXT-CONN-5: every wake-up tries again to end tokens the server could not be told about.
  void background.retryRevocations();

  // EXT-CONN-1: after the installation, a page opens that asks for the server's address.
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') void browser.runtime.openOptionsPage();
  });
}
