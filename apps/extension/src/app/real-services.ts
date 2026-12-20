import { browser } from 'wxt/browser';
import { backgroundClient } from '../messaging';
import type { ExtensionServices } from './services';

export const realServices: ExtensionServices = {
  background: backgroundClient,
  requestHostPermission: (pattern) => browser.permissions.request({ origins: [pattern] }),
  openSettings: () => browser.runtime.openOptionsPage(),
  closePopup: () => {
    window.close();
  },
};
