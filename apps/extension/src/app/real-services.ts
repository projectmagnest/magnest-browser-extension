import { browser } from 'wxt/browser';
import { backgroundClient } from '../messaging';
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
};
