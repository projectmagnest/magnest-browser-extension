import { chromium, expect, test as base, type BrowserContext, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The E2E build: `pnpm --filter @magnest-ext/extension build:e2e` (the e2e scripts run it first). */
export const extensionPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../apps/extension/.output/chrome-mv3-e2e',
);

interface ExtensionFixtures {
  context: BrowserContext;
  extensionId: string;
  /** Opens a page of the extension, e.g. `popup.html` or `options.html`. */
  openExtensionPage: (path: string) => Promise<Page>;
}

/**
 * Each test gets a fresh browser profile with the extension installed, so tests never share stored state.
 * Extensions need a persistent context; Chromium's new headless mode runs them.
 */
export const test = base.extend<ExtensionFixtures>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires the destructuring pattern.
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'magnest-ext-e2e-')), {
      channel: 'chromium',
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
    });
    await use(context);
    await context.close();
  },
  extensionId: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const id = new URL(worker.url()).host;
    await use(id);
  },
  openExtensionPage: async ({ context, extensionId }, use) => {
    // The extension opens its settings page after the installation (`runtime.openOptionsPage`). If a test opens
    // options.html before that, the browser reuses the test's tab and interrupts its navigation: wait for it first.
    await openedPage(context, `chrome-extension://${extensionId}/options.html`);
    await use(async (path) => {
      const page = await context.newPage();
      await page.goto(`chrome-extension://${extensionId}/${path}`);
      return page;
    });
  },
});

/** The open page with this URL; waits for it, because the browser may open it at any moment. */
export async function openedPage(context: BrowserContext, url: string): Promise<Page> {
  const find = () => context.pages().find((page) => page.url() === url);
  await expect.poll(() => find() !== undefined, { message: `a page with ${url} opens` }).toBe(true);
  const page = find();
  if (!page) throw new Error(`${url} is not open`);
  return page;
}

export { expect } from '@playwright/test';

/**
 * EXT-CONN-1: types the address on the connect page and presses Connect; returns the server's sign-in window
 * (opened by `chrome.identity.launchWebAuthFlow`) once it appears.
 */
export async function startConnecting(page: Page, address: string): Promise<Page> {
  const context = page.context();
  // The first page the window shows may be the server's sign-in page, and it may still be blank when it opens.
  const signInWindow = context.waitForEvent('page', (opened) => !opened.url().startsWith('chrome-extension://'));
  await page.getByRole('textbox', { name: 'Server address' }).fill(address);
  await page.getByRole('button', { name: 'Connect' }).click();
  const window = await signInWindow;
  await window.waitForURL((url) => url.host === address);
  return window;
}

/** EXT-CONN-1: connects through a stub server's connect page and waits for "You are connected". */
export async function connectToStub(page: Page, address: string): Promise<void> {
  const window = await startConnecting(page, address);
  await window.getByRole('link', { name: 'Connect' }).click();
  await expect(page.getByRole('heading', { name: 'You are connected' })).toBeVisible();
}
