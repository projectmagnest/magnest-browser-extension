import { browser } from 'wxt/browser';
import { OPTIONAL_HOST_PERMISSIONS } from '../../app/host-permissions';
import { dataUrlBytes } from './data-url';
import { inspectImage, locateFrame } from './page-scripts';
import { PERMISSION_WINDOW, type SavingBrowser } from './saving-browser';

/** The content script built from entrypoints/save-frame.content.ts. */
const POPUP_SCRIPT = '/content-scripts/save-frame.js';

export const realSavingBrowser: SavingBrowser = {
  async capture(windowId) {
    try {
      return dataUrlBytes(await browser.tabs.captureVisibleTab(windowId, { format: 'png' }));
    } catch {
      return undefined;
    }
  },

  async inspect(tabId, frameId, srcUrl) {
    try {
      const [result] = await browser.scripting.executeScript({
        target: { tabId, frameIds: [frameId] },
        func: inspectImage,
        args: [srcUrl],
      });
      return result?.result;
    } catch {
      return undefined;
    }
  },

  async locateFrame(tabId, frameUrl) {
    try {
      const [result] = await browser.scripting.executeScript({
        target: { tabId, frameIds: [0] },
        func: locateFrame,
        args: [frameUrl ?? null],
      });
      return result?.result;
    } catch {
      return undefined;
    }
  },

  async fetchImage(url) {
    if (!/^https?:/i.test(url)) return undefined;
    // The site's own cookies first, as the page itself would send them: images behind a login work (EXT-IMG-1).
    // Without access to the site, a public image (`Access-Control-Allow-Origin: *`) is refused to a request with
    // cookies, so a second try goes without them.
    return (await readImage(url, 'include')) ?? readImage(url, 'omit');
  },

  async hasAllSites() {
    try {
      return await browser.permissions.contains({ origins: [...OPTIONAL_HOST_PERMISSIONS] });
    } catch {
      return false;
    }
  },

  async showPopup(tabId, message) {
    try {
      await browser.scripting.executeScript({ target: { tabId, frameIds: [0] }, files: [POPUP_SCRIPT] });
      await browser.tabs.sendMessage(tabId, message, { frameId: 0 });
      return true;
    } catch {
      return false;
    }
  },

  openSettings: () => browser.runtime.openOptionsPage(),

  async openToolbarPopup() {
    try {
      await browser.action.openPopup();
    } catch {
      // Not every browser version allows it; the notice waits in the toolbar popup until it is opened.
    }
  },

  async openPermissionWindow(saveId) {
    await browser.windows.create({
      url: browser.runtime.getURL(`/permission.html?save=${encodeURIComponent(saveId)}`),
      type: 'popup',
      ...PERMISSION_WINDOW,
    });
  },
};

async function readImage(url: string, credentials: RequestCredentials): Promise<Uint8Array | undefined> {
  try {
    const response = await fetch(url, { credentials, referrerPolicy: 'no-referrer' });
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
  } catch {
    return undefined;
  }
}
