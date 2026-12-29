import {
  connectedTab,
  connectToStub,
  expect,
  openedPage,
  pendingSaves,
  savePopup,
  saveFromMenu,
  setAllSites,
  test,
} from '../../fixtures/extension';
import { startMagnestStub, type MagnestStub } from '../../stub/stub-server';
import { IMAGES, startWebsite, type Website } from '../../stub/website';
import type { BrowserContext, Page } from '@playwright/test';

interface ChromeForTest {
  runtime: { getContexts(filter: { contextTypes: string[] }): Promise<unknown[]> };
  storage: { session: { get(key: string): Promise<Record<string, unknown>> } };
}

let server: MagnestStub;
let site: Website;

test.beforeEach(async () => {
  server = await startMagnestStub();
  site = await startWebsite();
  server.collections.push(
    { id: '00000000-0000-4000-8000-0000000000c2', name: 'Mountains' },
    { id: '00000000-0000-4000-8000-0000000000c1', name: 'Autumn palette' },
  );
});
test.afterEach(async () => {
  await Promise.all([server.close(), site.close()]);
});

/** Connected to the stub, with the article open in a tab. */
function connectedArticle(context: BrowserContext, extensionId: string): Promise<Page> {
  return connectedTab(context, extensionId, server.address, site.articleUrl);
}

test.describe('EXT-IMG-1: save an image with a right-click', () => {
  test('EXT-IMG-1: the popup opens over the page; "Save" sends the image itself with the page as source', async ({
    context,
    extensionId,
  }) => {
    const page = await connectedArticle(context, extensionId);

    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);

    await expect(popup.getByRole('heading', { name: 'Save image to Magnest' })).toBeVisible();
    await expect(popup.getByText(/^320 × 240 px · \d(\.\d)? KB$/)).toBeVisible();
    expect(server.uploads).toHaveLength(0);
    await popup.getByRole('radio', { name: 'Mountains' }).check();
    await popup.getByRole('button', { name: 'Save' }).click();

    await expect(popup.getByText('Saved to Mountains')).toBeVisible();
    expect(server.items).toHaveLength(1);
    expect(server.items[0]).toMatchObject({
      collectionId: '00000000-0000-4000-8000-0000000000c2',
      mode: 'compressed',
      fileName: 'lake.png',
      sourceUrl: site.articleUrl,
      screenshot: false,
    });
    expect(server.items[0]?.bytes.equals(IMAGES.lake)).toBe(true);
    expect(server.uploads[0]?.contentType).toBe('application/octet-stream');
    expect(server.uploads[0]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('EXT-IMG-1, 6: "Open" shows the image in the web app in a new tab', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);
    await popup.getByRole('button', { name: 'Save' }).click();

    const opened = context.waitForEvent('page');
    await popup.getByRole('button', { name: 'Open' }).click();

    expect((await opened).url()).toBe(`${server.origin}/items/${server.items[0]?.id ?? ''}`);
  });

  test('EXT-IMG-1: an image of another site is read from the background', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);

    await saveFromMenu(page, `${site.imageHost}/forest.png`);
    const popup = await savePopup(page);
    await expect(popup.getByText('300 × 200 px', { exact: false })).toBeVisible();
    await popup.getByRole('button', { name: 'Save' }).click();

    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
    expect(server.items[0]?.bytes.equals(IMAGES.forest)).toBe(true);
  });

  test('EXT-IMG-1: "Cancel" saves nothing and removes the popup; leaving the page cancels too', async ({
    context,
    extensionId,
  }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);

    expect(await pendingSaves(page)).toBe(1);
    await popup.getByRole('button', { name: 'Cancel' }).click();
    await expect.poll(() => page.frames().some((frame) => frame.url().includes('/save-popup.html'))).toBe(false);
    await expect.poll(() => pendingSaves(page)).toBe(0);

    await saveFromMenu(page, `${site.origin}/lake.png`);
    await savePopup(page, popup);
    expect(await pendingSaves(page)).toBe(1);
    await page.goto(`${site.origin}/article?again`);
    await expect.poll(() => pendingSaves(page)).toBe(0);
    expect(server.uploads).toHaveLength(0);
  });

  test('EXT-IMG-1: works on a page whose Content-Security-Policy forbids frames', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);
    await page.goto(`${site.origin}/strict`);

    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);
    await popup.getByRole('button', { name: 'Save' }).click();

    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
    expect(server.items[0]?.bytes.equals(IMAGES.lake)).toBe(true);
  });

  test('EXT-IMG-1: not connected, the settings page opens instead', async ({ context, extensionId }) => {
    // Without an open settings page, so that the browser opens a new one.
    await (await openedPage(context, `chrome-extension://${extensionId}/options.html`)).close();
    const page = await context.newPage();
    await page.goto(site.articleUrl);

    const settings = context.waitForEvent('page');
    await saveFromMenu(page, `${site.origin}/lake.png`);

    expect((await settings).url()).toBe(`chrome-extension://${extensionId}/options.html`);
  });
});

test.describe('EXT-IMG-2, 3, 4: collection, keyboard, quality', () => {
  test('EXT-IMG-2: a new collection by name; next time it is selected', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    let popup = await savePopup(page);

    await popup.getByRole('button', { name: 'New collection' }).click();
    await popup.getByRole('textbox', { name: 'Name of the new collection' }).fill('Lakes');
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup.getByText('Saved to Lakes')).toBeVisible();
    expect(server.collections[0]?.name).toBe('Lakes');
    expect(server.items[0]?.collectionId).toBe(server.collections[0]?.id);

    await saveFromMenu(page, `${site.imageHost}/forest.png`);
    popup = await savePopup(page, popup);
    const radios = popup.getByRole('radiogroup', { name: 'Collection' }).getByRole('radio');
    await expect(radios).toHaveCount(4);
    await expect(popup.getByRole('radio', { name: 'Lakes' })).toBeChecked();
  });

  test('EXT-IMG-3: arrow keys and Enter save without the mouse; Escape cancels', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    let popup = await savePopup(page);
    await expect(popup.getByRole('radio', { name: 'Unsorted' })).toBeFocused();

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Saved to Mountains')).toBeVisible();

    await saveFromMenu(page, `${site.imageHost}/forest.png`);
    popup = await savePopup(page, popup);
    await expect(popup.getByRole('radio', { name: 'Mountains' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect.poll(() => page.frames().some((frame) => frame.url().includes('/save-popup.html'))).toBe(false);
    expect(server.items).toHaveLength(1);
  });

  test('EXT-IMG-4: the switch starts compressed, then with the last choice', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    let popup = await savePopup(page);
    await expect(popup.getByRole('radio', { name: 'Compressed' })).toBeChecked();
    await popup.getByText('Original', { exact: true }).click();
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
    expect(server.items[0]?.mode).toBe('original');

    await saveFromMenu(page, `${site.imageHost}/forest.png`);
    popup = await savePopup(page, popup);
    await expect(popup.getByRole('radio', { name: 'Original' })).toBeChecked();
  });
});

test.describe('EXT-IMG-4: size, quality and originals from the server (API 1.2.0 and later)', () => {
  test.beforeEach(async () => {
    await server.close();
    server = await startMagnestStub({ info: { apiVersion: '1.5.0' } });
    server.collections.push({ id: '00000000-0000-4000-8000-0000000000c2', name: 'Mountains' });
  });

  test("EXT-IMG-4: the popup names the size and quality from the user's settings", async ({ context, extensionId }) => {
    server.compression = { maxSide: 1280, quality: 90 };
    const page = await connectedArticle(context, extensionId);

    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);

    await expect(
      popup.getByText('Up to 1280 px on the longest side, 90% quality. The original is not kept.'),
    ).toBeVisible();
  });

  test('EXT-IMG-4: no switch while the admin turned originals off; saved compressed, the last choice kept', async ({
    context,
    extensionId,
  }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    let popup = await savePopup(page);
    await popup.getByText('Original', { exact: true }).click();
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();

    server.originalsAllowed = false;
    await saveFromMenu(page, `${site.imageHost}/forest.png`);
    popup = await savePopup(page, popup);
    await expect(
      popup.getByText(
        'This server compresses images: up to 1024 px on the longest side, 95% quality. The original is not kept.',
      ),
    ).toBeVisible();
    await expect(popup.getByRole('radiogroup', { name: 'Image quality' })).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
    expect(server.items[1]).toMatchObject({ mode: 'compressed', storedAs: 'compressed' });

    server.originalsAllowed = true;
    await saveFromMenu(page, `${site.origin}/lake.png`);
    popup = await savePopup(page, popup);
    await expect(popup.getByRole('radio', { name: 'Original' })).toBeChecked();
  });

  test('EXT-IMG-4: originals turned off after the popup opened: the message says the server compressed it', async ({
    context,
    extensionId,
  }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);
    await popup.getByText('Original', { exact: true }).click();

    server.originalsAllowed = false;
    await popup.getByRole('button', { name: 'Save' }).click();

    await expect(popup.getByText('Saved to Unsorted, compressed by the server')).toBeVisible();
    expect(server.items[0]).toMatchObject({ mode: 'original', storedAs: 'compressed' });
  });

  for (const mode of ['Original', 'Compressed'] as const) {
    test(`EXT-IMG-4, 5: a screenshot saved ${mode.toLowerCase()}`, async ({ context, extensionId }) => {
      const page = await connectedArticle(context, extensionId);
      await saveFromMenu(page, `${site.imageHost}/protected.png`);
      const popup = await savePopup(page);
      await expect(popup.getByText(/^Screenshot · \d+ × \d+ px$/)).toBeVisible();

      await popup.getByText(mode, { exact: true }).click();
      await popup.getByRole('button', { name: 'Save' }).click();

      await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
      expect(server.items[0]).toMatchObject({ screenshot: true, mode: mode.toLowerCase() });
    });
  }
});

test.describe('EXT-IMG-2: hidden collections (API 1.5.0)', () => {
  const MEMES = { id: '00000000-0000-4000-8000-0000000000c9', name: 'Memes', hidden: true } as const;

  test('EXT-IMG-2: a hidden collection keeps its place, with "Hidden"; also in the search', async ({
    context,
    extensionId,
  }) => {
    await server.close();
    server = await startMagnestStub({ info: { apiVersion: '1.5.0' } });
    server.collections.push(
      { id: '00000000-0000-4000-8000-0000000000c2', name: 'Mountains' },
      MEMES,
      ...Array.from({ length: 300 }, (_, i) => ({
        id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
        name: `Board ${String(i)}`,
      })),
    );
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);

    const list = popup.getByRole('radiogroup', { name: 'Collection' });
    await expect(list.getByRole('radio').nth(2)).toHaveAccessibleName('Memes Hidden');
    await popup.getByRole('searchbox', { name: 'Search collections' }).fill('mem');
    await expect(list.getByRole('radio', { name: 'Memes Hidden' })).toBeChecked();
    await page.keyboard.press('Enter');

    await expect(popup.getByText(/^Saved to Memes/)).toBeVisible();
    expect(server.items[0]?.collectionId).toBe(MEMES.id);
  });

  test('EXT-IMG-6: saved into a hidden collection: "hidden from the library"; "Open Memes" opens the collection', async ({
    context,
    extensionId,
  }) => {
    await server.close();
    server = await startMagnestStub({ info: { apiVersion: '1.5.0' } });
    server.collections.push(MEMES);
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);
    await popup.getByRole('radio', { name: 'Memes Hidden' }).check();
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Saved to Memes, hidden from the library', { exact: true })).toBeVisible();
    const opened = context.waitForEvent('page');
    await popup.getByRole('button', { name: 'Open Memes' }).click();
    expect((await opened).url()).toBe(`${server.origin}/collections/${MEMES.id}`);
  });

  test('EXT-IMG-6: a duplicate in a hidden collection says so and opens there; "Save anyway" saves once', async ({
    context,
    extensionId,
  }) => {
    await server.close();
    server = await startMagnestStub({ info: { apiVersion: '1.5.0' } });
    server.collections.push(MEMES, { id: '00000000-0000-4000-8000-0000000000c2', name: 'Mountains' });
    const page = await connectedArticle(context, extensionId);

    // First saved into the hidden collection, then the same image again.
    await saveFromMenu(page, `${site.origin}/lake.png`);
    let popup = await savePopup(page);
    await popup.getByRole('radio', { name: 'Memes Hidden' }).check();
    await page.keyboard.press('Enter');
    await expect(popup.getByText(/^Saved to Memes/)).toBeVisible();
    await saveFromMenu(page, `${site.origin}/lake.png`);
    popup = await savePopup(page, popup);
    await popup.getByRole('radio', { name: 'Mountains' }).check();
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Already saved, in a hidden collection')).toBeVisible();
    const hiddenItem = server.items[0]?.id ?? '';
    const opened = context.waitForEvent('page');
    await popup.getByRole('button', { name: 'Open' }).click();
    expect((await opened).url()).toBe(`${server.origin}/items/${hiddenItem}?in=collection&collectionId=${MEMES.id}`);
    await popup.getByRole('button', { name: 'Save anyway' }).click();
    await expect(popup.getByText('Saved to Mountains', { exact: true })).toBeVisible();
    expect(server.items).toHaveLength(2);
    const keys = server.uploads.slice(1).map((upload) => upload.idempotencyKey);
    expect(new Set(keys).size).toBe(1);
  });

  test('EXT-IMG-7: the server being updated: says so; "Try again" saves once it is back', async ({
    context,
    extensionId,
  }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);
    server.updating = true;
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Not saved: the server is being updated. Try again in a few minutes.')).toBeVisible();
    server.updating = false;
    await popup.getByRole('button', { name: 'Try again' }).click();
    await expect(popup.getByText(/^Saved to/)).toBeVisible();
    expect(server.items).toHaveLength(1);
  });

  test('EXT-IMG-2: no "Hidden" label on a server older than API 1.5.0', async ({ context, extensionId }) => {
    server.collections.push(MEMES);
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);

    await expect(popup.getByRole('radio', { name: 'Memes', exact: true })).toBeVisible();
    await expect(popup.getByText('Hidden')).toHaveCount(0);
  });
});

test.describe('EXT-IMG-5: a screenshot when the image is blocked', () => {
  test('EXT-IMG-5: a blocked image is saved as a screenshot of the visible image, marked as such', async ({
    context,
    extensionId,
  }) => {
    const page = await connectedArticle(context, extensionId);

    await saveFromMenu(page, `${site.imageHost}/protected.png`);
    const popup = await savePopup(page);

    await expect(
      popup.getByText('This website does not hand out the image, so a screenshot will be saved.'),
    ).toBeVisible();
    await expect(popup.getByText(/^Screenshot · \d+ × \d+ px$/)).toBeVisible();
    // EXT-IMG-4: the screenshot follows the switch (first time: compressed).
    await expect(popup.getByRole('radio', { name: 'Compressed' })).toBeChecked();
    await popup.getByRole('button', { name: 'Save' }).click();

    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
    expect(server.items[0]).toMatchObject({ screenshot: true, mode: 'compressed', fileName: 'screenshot.png' });
    expect(server.items[0]?.bytes.subarray(1, 4).toString('ascii')).toBe('PNG');
  });

  test('EXT-IMG-5: "Get the original" asks once for all websites; the original replaces the screenshot', async ({
    context,
    extensionId,
  }) => {
    const page = await connectedArticle(context, extensionId);
    await setAllSites(page, false);
    await saveFromMenu(page, `${site.imageHost}/protected.png`);
    const screenshotPopup = await savePopup(page);
    await expect(screenshotPopup.getByText('Your browser will ask once for access to all websites.')).toBeVisible();

    const window = context.waitForEvent('page');
    await screenshotPopup.getByRole('button', { name: 'Get the original' }).click();
    const permission = await window;
    await expect(permission.getByRole('heading', { name: 'Get original images' })).toBeVisible();

    // The image host lets the extension through now (in real life: the access just granted).
    site.protect = false;
    await permission.getByRole('button', { name: 'Allow' }).click();
    await permission.waitForEvent('close');

    await expect
      .poll(async () => (await savePopup(page)).getByText('280 × 210 px', { exact: false }).isVisible())
      .toBe(true);
    const popup = await savePopup(page);
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
    expect(server.items).toHaveLength(1);
    expect(server.items[0]?.bytes.equals(IMAGES.protectedPhoto)).toBe(true);
    expect(server.items[0]?.screenshot).toBe(false);
  });

  test('EXT-IMG-5: an SVG becomes a screenshot without the offer', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);
    await setAllSites(page, false);
    // Only the visible part is saved: the logo must be on the screen.
    await page.locator('#logo').scrollIntoViewIfNeeded();

    await saveFromMenu(page, `${site.origin}/logo.svg`);
    const popup = await savePopup(page);

    await expect(
      popup.getByText("Magnest cannot read this image's format, so a screenshot will be saved."),
    ).toBeVisible();
    await expect(popup.getByRole('button', { name: 'Get the original' })).toHaveCount(0);
  });
});

test.describe('EXT-IMG-6, 7: the message, and why not', () => {
  test('EXT-IMG-6: an image already in the library; "Save anyway" saves it again', async ({ context, extensionId }) => {
    const page = await connectedArticle(context, extensionId);
    await saveFromMenu(page, `${site.origin}/lake.png`);
    let popup = await savePopup(page);
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();

    await saveFromMenu(page, `${site.origin}/lake.png`);
    popup = await savePopup(page, popup);
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup.getByText('This image is already in your library.')).toBeVisible();
    expect(server.items).toHaveLength(1);
    await popup.getByRole('button', { name: 'Save anyway' }).click();

    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
    expect(server.items).toHaveLength(2);
    const [, second, third] = server.uploads;
    expect(third?.idempotencyKey).toBe(second?.idempotencyKey);
    expect(third?.query['duplicates']).toBe('save');
  });

  test('EXT-IMG-7: an image above the server limits is refused in the popup with the reason', async ({
    context,
    extensionId,
  }) => {
    server.limits = { maxFileSize: 1000, maxPixels: 100_000_000 };
    const page = await connectedArticle(context, extensionId);

    await saveFromMenu(page, `${site.origin}/lake.png`);
    const popup = await savePopup(page);

    await expect(popup.getByText('This image cannot be saved')).toBeVisible();
    await expect(popup.getByText('This server accepts images up to 1 KB.', { exact: false })).toBeVisible();
    await expect(popup.getByRole('button', { name: 'Save' })).toHaveCount(0);
  });
});

test.describe('EXT-IMG-1: pages where extensions cannot run', () => {
  test('EXT-IMG-1: the toolbar popup says Magnest cannot save images from this page', async ({
    context,
    extensionId,
  }) => {
    const settings = await openedPage(context, `chrome-extension://${extensionId}/options.html`);
    await connectToStub(settings, server.address);
    const page = await context.newPage();
    await page.goto('chrome://version');

    await saveFromMenu(page, 'https://example.com/image.png');

    // Playwright does not see the toolbar popup as a page: the worker sees it open and take the notice (its text:
    // ToolbarPopup.test.tsx).
    const worker = context.serviceWorkers()[0];
    const state = () =>
      worker?.evaluate(async () => {
        const chrome = (globalThis as unknown as { chrome: ChromeForTest }).chrome;
        const popups = await chrome.runtime.getContexts({ contextTypes: ['POPUP'] });
        const stored = await chrome.storage.session.get('toolbarNotice');
        return { popup: popups.length > 0, noticeWaiting: 'toolbarNotice' in stored };
      });
    await expect.poll(state).toEqual({ popup: true, noticeWaiting: false });
  });
});
