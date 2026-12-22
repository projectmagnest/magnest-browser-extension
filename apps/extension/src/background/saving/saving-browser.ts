import type { ImageInFrame, TopFrame } from './page-scripts';

/**
 * Tells the content script in the top frame to show the save popup (`tabs.sendMessage`): the frame
 * `save-popup.html?save=<id>`, or without a save when the image cannot be saved from there (EXT-IMG-1).
 */
export interface ShowSaveMessage {
  readonly type: 'magnest:show-save';
  readonly save?: string;
}

export const PERMISSION_WINDOW = { width: 440, height: 320 } as const;

/**
 * The browser calls of saving, behind one interface so the integration tests of the background can fake them
 * (Playwright tests the real ones). Every method answers `undefined` / `false` instead of throwing.
 */
export interface SavingBrowser {
  /** The visible part of the tab as PNG (activeTab from the menu click), taken before anything is drawn. */
  capture(windowId: number): Promise<Uint8Array | undefined>;
  /** `undefined` when the extension may not run in that frame (browser pages, frames of other sites). */
  inspect(tabId: number, frameId: number, srcUrl: string): Promise<ImageInFrame | undefined>;
  locateFrame(tabId: number, frameUrl: string | undefined): Promise<TopFrame | undefined>;
  /** Reads the image from the background, with the site's cookies (works with CORS or with access to the site). */
  fetchImage(url: string): Promise<Uint8Array | undefined>;
  /** Whether the user allowed reading images from every website (EXT-IMG-5). */
  hasAllSites(): Promise<boolean>;
  /** Injects the content script into the tab's page (once) and tells it to show the popup's frame. */
  showPopup(tabId: number, message: ShowSaveMessage): Promise<boolean>;
  openSettings(): Promise<void>;
  /** The toolbar popup, for pages where the extension cannot run (EXT-IMG-1). */
  openToolbarPopup(): Promise<void>;
  openPermissionWindow(saveId: string): Promise<void>;
}
