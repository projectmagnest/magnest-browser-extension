import { OffscreenImageTools } from '@magnest-ext/adapters';
import { browser } from 'wxt/browser';
import { SAVE_PORT_PREFIX, serveBackgroundApi } from '../messaging';
import { createBackground } from './container';
import { createSaveMenu, SAVE_MENU_ID } from './saving/menu';
import { realSavingBrowser } from './saving/real-saving-browser';

/**
 * Starts the service worker. Chrome stops it when idle and starts it again for each event, so everything here must
 * be registered synchronously and all state must live in storage, never only in memory.
 */
export function startBackground(): void {
  // E2E builds only: the build has every site (to capture tabs without a menu click), so tests say whether the user
  // "allowed all websites" (EXT-IMG-5, "Get the original").
  const e2e: { allSites?: boolean } = {};
  const savingBrowser =
    import.meta.env.MODE === 'e2e'
      ? { ...realSavingBrowser, hasAllSites: () => Promise.resolve(e2e.allSites ?? true) }
      : realSavingBrowser;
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
    indexedDB,
    savingBrowser,
    images: new OffscreenImageTools(),
  });
  serveBackgroundApi(background.api);

  // EXT-CONN-5: every wake-up tries again to end tokens the server could not be told about.
  void background.retryRevocations();
  void background.cleanUpSaves();

  // EXT-CONN-1: after the installation, a page opens that asks for the server's address.
  browser.runtime.onInstalled.addListener(({ reason }) => {
    void createSaveMenu(browser.contextMenus, browser.i18n.getMessage('menuSaveImage'));
    if (reason === 'install') void browser.runtime.openOptionsPage();
  });

  // EXT-IMG-1: "Save to Magnest" on an image.
  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== SAVE_MENU_ID) return;
    void background.onSaveClick({
      ...(info.srcUrl ? { srcUrl: info.srcUrl } : {}),
      ...(info.pageUrl ? { pageUrl: info.pageUrl } : {}),
      ...(info.frameId === undefined ? {} : { frameId: info.frameId }),
      ...(info.frameUrl ? { frameUrl: info.frameUrl } : {}),
      ...(tab?.id === undefined ? {} : { tabId: tab.id }),
      ...(tab?.windowId === undefined ? {} : { windowId: tab.windowId }),
    });
  });

  // EXT-IMG-1: the popup keeps a port open while it shows a save; it closes with the page.
  browser.runtime.onConnect.addListener((port) => {
    if (!port.name.startsWith(SAVE_PORT_PREFIX) || port.sender?.id !== browser.runtime.id) return;
    const id = port.name.slice(SAVE_PORT_PREFIX.length);
    // Chrome stops an idle worker even with the port open; the popup then connects again (real-services.ts).
    void background.onPopupOpened(id);
    port.onDisconnect.addListener(() => {
      void background.onPopupClosed(id);
    });
  });

  // E2E builds only: Playwright cannot click the right-click menu, so tests call the same handler (ui-testing skill).
  if (import.meta.env.MODE === 'e2e') {
    (globalThis as { magnestE2E?: unknown }).magnestE2E = {
      saveImage: background.onSaveClick,
      setAllSites: (allowed: boolean) => {
        e2e.allSites = allowed;
      },
    };
  }
}
