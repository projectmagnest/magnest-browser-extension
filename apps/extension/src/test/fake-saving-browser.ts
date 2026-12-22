import { testImage } from '@magnest-ext/testing';
import type { ImageInFrame, TopFrame } from '../background/saving/page-scripts';
import type { SavingBrowser, ShowSaveMessage } from '../background/saving/saving-browser';

/** A data URL of bytes, as `FileReader.readAsDataURL` gives the page script's file. */
export function dataUrl(bytes: Uint8Array): string {
  return `data:application/octet-stream;base64,${btoa(String.fromCharCode(...bytes))}`;
}

/**
 * The browser side of saving for integration tests of the background: what the page scripts find, what the
 * background can fetch, and a record of popups, windows and notices. Playwright tests the real one.
 */
export class FakeSavingBrowser implements SavingBrowser {
  /** The tab's capture (a "PNG" of `testImage`), or none. */
  captureImage: Uint8Array | undefined = testImage('png', 2000, 1600);
  /** Per frame id: what the page script finds, or `undefined` when the extension may not run there. */
  frames = new Map<number, ImageInFrame | undefined>([
    [
      0,
      {
        rect: { x: 100, y: 50, width: 200, height: 100 },
        viewport: { width: 1000, height: 800 },
        offset: { x: 0, y: 0 },
      },
    ],
  ]);
  top: TopFrame | undefined = { viewport: { width: 1000, height: 800 } };
  /** What the background's own request for an image address gets. */
  readonly fetchable = new Map<string, Uint8Array>();
  /** Image addresses whose request waits until the promise resolves (a slow website). */
  readonly slow = new Map<string, Promise<void>>();
  allSites = false;
  showWorks = true;
  readonly shown: { tabId: number; message: ShowSaveMessage }[] = [];
  readonly calls: string[] = [];

  capture(): Promise<Uint8Array | undefined> {
    return Promise.resolve(this.captureImage);
  }

  inspect(_tabId: number, frameId: number): Promise<ImageInFrame | undefined> {
    return Promise.resolve(this.frames.get(frameId));
  }

  locateFrame(): Promise<TopFrame | undefined> {
    return Promise.resolve(this.top);
  }

  async fetchImage(url: string): Promise<Uint8Array | undefined> {
    this.calls.push(`fetchImage ${url}`);
    await this.slow.get(url);
    return this.fetchable.get(url);
  }

  hasAllSites(): Promise<boolean> {
    return Promise.resolve(this.allSites);
  }

  showPopup(tabId: number, message: ShowSaveMessage): Promise<boolean> {
    this.shown.push({ tabId, message });
    return Promise.resolve(this.showWorks);
  }

  openSettings(): Promise<void> {
    this.calls.push('openSettings');
    return Promise.resolve();
  }

  openToolbarPopup(): Promise<void> {
    this.calls.push('openToolbarPopup');
    return Promise.resolve();
  }

  openPermissionWindow(saveId: string): Promise<void> {
    this.calls.push(`openPermissionWindow ${saveId}`);
    return Promise.resolve();
  }
}
