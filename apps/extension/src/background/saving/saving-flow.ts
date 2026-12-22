import {
  isSavableFormat,
  screenshotArea,
  sniffImageFormat,
  type CancelSave,
  type GetConnectionState,
  type ImageTools,
  type PrepareSave,
  type Rect,
} from '@magnest-ext/core';
import type { Browser } from 'wxt/browser';
import { dataUrlBytes } from './data-url';
import type { SavingBrowser } from './saving-browser';
import type { OriginalResult, ToolbarNotice } from '../../messaging';

/** What the right-click menu reports (`contextMenus.OnClickData` and the tab), or the E2E hook in its place. */
export interface MenuClick {
  readonly srcUrl?: string;
  readonly pageUrl?: string;
  readonly frameId?: number;
  readonly frameUrl?: string;
  readonly tabId?: number;
  readonly windowId?: number;
}

/** Which tab and image a pending save belongs to, for "Get the original" (`storage.session`, key below). */
interface SaveContext {
  readonly tabId: number;
  readonly srcUrl: string;
  readonly pageUrl: string;
}

/** One key per save (`saveContext:<id>`), so saves in two tabs never overwrite each other's context. */
const CONTEXT_PREFIX = 'saveContext:';
const TOOLBAR_NOTICE = 'toolbarNotice';

export interface SavingFlowDeps {
  readonly browser: SavingBrowser;
  /** `browser.storage.session`. */
  readonly session: Browser.storage.StorageArea;
  readonly images: ImageTools;
  readonly connectionState: GetConnectionState;
  readonly prepare: PrepareSave;
  readonly cancel: CancelSave;
}

/**
 * From the click in the right-click menu to the popup on the page (EXT-IMG-1, 5): capture the tab first, find the
 * image and read it in its frame, else from the background, else cut the screenshot; then prepare the save and show
 * the popup. Pages where the extension cannot run get a notice in the toolbar popup instead (EXT-IMG-1).
 */
export class SavingFlow {
  /** The latest click per tab: a slower, earlier click must not replace the popup of a later one. */
  private readonly latestClick = new Map<number, number>();
  private clicks = 0;

  constructor(private readonly deps: SavingFlowDeps) {}

  async onMenuClick(click: MenuClick): Promise<void> {
    const { browser } = this.deps;
    const { srcUrl, tabId, windowId } = click;
    if (!srcUrl || tabId === undefined || windowId === undefined) return;
    const clickNumber = ++this.clicks;
    this.latestClick.set(tabId, clickNumber);
    const superseded = () => this.latestClick.get(tabId) !== clickNumber;

    if ((await this.deps.connectionState.run()).kind === 'not-connected') {
      await browser.openSettings();
      return;
    }

    // Before anything is drawn on the page (EXT-IMG-5).
    const capture = await browser.capture(windowId);
    const found = await this.findImage(tabId, click.frameId ?? 0, srcUrl, click.frameUrl);
    if (!found) {
      if (superseded()) return;
      await this.deps.session.set({ [TOOLBAR_NOTICE]: 'cannot-save-here' satisfies ToolbarNotice });
      await browser.openToolbarPopup();
      return;
    }

    const file = found.file ?? (await browser.fetchImage(srcUrl));
    const screenshot = file && savable(file) ? undefined : await this.screenshot(capture, found);
    const pageUrl = click.pageUrl ?? '';
    const prepared = await this.deps.prepare.run({
      pageUrl,
      imageUrl: srcUrl,
      ...(file ? { file } : {}),
      ...(screenshot ? { screenshot } : {}),
      originalAllowed: await browser.hasAllSites(),
    });
    if (prepared.kind === 'not-connected') {
      await browser.openSettings();
      return;
    }
    if (superseded()) {
      if (prepared.id) await this.deps.cancel.run(prepared.id);
      return;
    }
    if (prepared.id) await this.remember(prepared.id, { tabId, srcUrl, pageUrl });
    const shown = await browser.showPopup(tabId, {
      type: 'magnest:show-save',
      ...(prepared.id ? { save: prepared.id } : {}),
    });
    if (!shown && prepared.id) await this.cancel(prepared.id);
  }

  /** "Get the original": the window that asks the browser for access to all websites (EXT-IMG-5). */
  async getOriginal(id: string): Promise<void> {
    if (await this.context(id)) await this.deps.browser.openPermissionWindow(id);
  }

  /** After the user allowed every website: read the original again; it replaces the screenshot in the popup. */
  async allowOriginal(id: string): Promise<OriginalResult> {
    const context = await this.context(id);
    if (!context) return 'gone';
    const file = await this.deps.browser.fetchImage(context.srcUrl);
    if (!file || !savable(file)) return 'still-blocked';
    const prepared = await this.deps.prepare.run({
      pageUrl: context.pageUrl,
      imageUrl: context.srcUrl,
      file,
      originalAllowed: true,
    });
    if (prepared.kind !== 'view' || !prepared.id) return 'gone';
    await this.remember(prepared.id, context);
    const shown = await this.deps.browser.showPopup(context.tabId, { type: 'magnest:show-save', save: prepared.id });
    if (!shown) {
      await this.cancel(prepared.id);
      return 'gone';
    }
    await this.cancel(id);
    return 'replaced';
  }

  /** EXT-IMG-1: the page was closed or left, or the popup closed, before the save finished. */
  async cancel(id: string): Promise<void> {
    await this.deps.cancel.run(id);
    await this.deps.session.remove(CONTEXT_PREFIX + id);
  }

  /** The toolbar popup shows a waiting notice once (EXT-IMG-1). */
  async takeToolbarNotice(): Promise<ToolbarNotice | undefined> {
    const notice: unknown = (await this.deps.session.get(TOOLBAR_NOTICE))[TOOLBAR_NOTICE];
    if (notice === undefined) return undefined;
    await this.deps.session.remove(TOOLBAR_NOTICE);
    return notice === 'cannot-save-here' ? notice : undefined;
  }

  private async findImage(
    tabId: number,
    frameId: number,
    srcUrl: string,
    frameUrl: string | undefined,
  ): Promise<{ readonly file?: Uint8Array; readonly area?: ScreenshotSource } | undefined> {
    const { browser } = this.deps;
    if (frameId === 0) {
      const page = await browser.inspect(tabId, 0, srcUrl);
      if (!page) return undefined;
      return withFile(page.file, page.rect && { image: page.rect, offset: { x: 0, y: 0 }, viewport: page.viewport });
    }
    const top = await browser.locateFrame(tabId, frameUrl);
    if (!top) return undefined;
    const inFrame = await browser.inspect(tabId, frameId, srcUrl);
    if (!inFrame) {
      // EXT-IMG-1: a frame the extension may not read: the screenshot shows the frame, if its place in the page is known.
      return withFile(undefined, top.frame && { image: top.frame, offset: { x: 0, y: 0 }, viewport: top.viewport });
    }
    const offset = inFrame.offset ?? (top.frame ? { x: top.frame.x, y: top.frame.y } : undefined);
    return withFile(inFrame.file, inFrame.rect && offset && { image: inFrame.rect, offset, viewport: top.viewport });
  }

  private async screenshot(
    capture: Uint8Array | undefined,
    found: { readonly area?: ScreenshotSource },
  ): Promise<Uint8Array | undefined> {
    if (!capture || !found.area) return undefined;
    const size = await this.deps.images.dimensions(capture);
    if (!size) return undefined;
    const area = screenshotArea({
      image: found.area.image,
      frameOffset: found.area.offset,
      viewport: found.area.viewport,
      capture: size,
    });
    return area ? this.deps.images.crop(capture, area) : undefined;
  }

  private async remember(id: string, context: SaveContext): Promise<void> {
    await this.deps.session.set({ [CONTEXT_PREFIX + id]: context });
  }

  private async context(id: string): Promise<SaveContext | undefined> {
    const stored: unknown = (await this.deps.session.get(CONTEXT_PREFIX + id))[CONTEXT_PREFIX + id];
    return isSaveContext(stored) ? stored : undefined;
  }
}

interface ScreenshotSource {
  readonly image: Rect;
  readonly offset: { readonly x: number; readonly y: number };
  readonly viewport: { readonly width: number; readonly height: number };
}

function withFile(
  dataUrl: string | undefined,
  area: ScreenshotSource | undefined,
): { readonly file?: Uint8Array; readonly area?: ScreenshotSource } {
  const file = dataUrl ? dataUrlBytes(dataUrl) : undefined;
  return { ...(file ? { file } : {}), ...(area ? { area } : {}) };
}

function savable(file: Uint8Array): boolean {
  return isSavableFormat(sniffImageFormat(file));
}

function isSaveContext(value: unknown): value is SaveContext {
  if (typeof value !== 'object' || value === null) return false;
  const fields = value as Record<string, unknown>;
  return (
    typeof fields['tabId'] === 'number' && typeof fields['srcUrl'] === 'string' && typeof fields['pageUrl'] === 'string'
  );
}
