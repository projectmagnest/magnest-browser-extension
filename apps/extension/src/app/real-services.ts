import { browser } from 'wxt/browser';
import { backgroundClient, SAVE_PORT_PREFIX } from '../messaging';
import type { ExtensionServices } from './services';

export const realServices: ExtensionServices = {
  background: backgroundClient,
  requestHostPermission: (origins) => browser.permissions.request({ origins: [...origins] }),
  launchSignInWindow: async (url) => {
    try {
      const redirect = await browser.identity.launchWebAuthFlow({ url, interactive: true });
      return redirect ? { kind: 'redirect', url: redirect } : { kind: 'closed' };
    } catch {
      // Chrome rejects when the user closes the window ("The user did not approve access") or the page fails to load.
      return { kind: 'closed' };
    }
  },
  openSettings: () => browser.runtime.openOptionsPage(),
  openTab: async (url) => {
    await browser.tabs.create({ url });
  },
  closePopup: () => {
    window.close();
  },
  connectSave: (id) => {
    let open = true;
    let port: ReturnType<typeof browser.runtime.connect> | undefined;
    const connect = () => {
      port = browser.runtime.connect({ name: `${SAVE_PORT_PREFIX}${id}` });
      // The service worker stopped: connect again, so a later page close still cancels the save.
      port.onDisconnect.addListener(() => {
        if (open) connect();
      });
    };
    connect();
    return () => {
      open = false;
      port?.disconnect();
    };
  },
};
