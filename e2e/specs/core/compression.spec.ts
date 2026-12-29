import { connectToCore, itemOf, setAlwaysCompress, setImageSettings, webSession } from '../../fixtures/core';
import { expect, savePopup, saveFromMenu, setAllSites, test } from '../../fixtures/extension';
import { startWebsite, type Website } from '../../stub/website';
import type { BrowserContext, Frame, Page } from '@playwright/test';

// EXT-IMG-4 against the real server (API 1.2.0 and later). Generated images only; one server, one test at a time.
test.describe.configure({ mode: 'serial' });

let site: Website;
test.beforeAll(async () => {
  await webSession();
  site = await startWebsite();
});
test.afterEach(async () => {
  await setAlwaysCompress(false);
  await setImageSettings({ maxSide: 1024, quality: 95 });
});
test.afterAll(async () => {
  await site.close();
});

async function popupForNewImage(
  context: BrowserContext,
  options: { readonly blocked?: boolean } = {},
): Promise<{ page: Page; popup: Frame }> {
  const { pageUrl, imageUrl } = site.generated(options);
  const page = await context.newPage();
  await page.goto(pageUrl);
  if (options.blocked) await setAllSites(page, false);
  await saveFromMenu(page, imageUrl);
  return { page, popup: await savePopup(page) };
}

async function openedItem(context: BrowserContext, popup: Frame) {
  const opened = context.waitForEvent('page');
  await popup.getByRole('button', { name: 'Open' }).click();
  return itemOf((await opened).url());
}

test("EXT-IMG-4: the popup names the user's size and quality, and the server uses them", async ({
  context,
  openExtensionPage,
}) => {
  await setImageSettings({ maxSide: 1280, quality: 90 });
  await connectToCore(await openExtensionPage('options.html'));
  const { popup } = await popupForNewImage(context);

  await expect(
    popup.getByText('Up to 1280 px on the longest side, 90% quality. The original is not kept.'),
  ).toBeVisible();
  await popup.getByText('Compressed', { exact: true }).click();
  await popup.getByRole('button', { name: 'Save' }).click();
  await expect(popup.getByText('Saved to Unsorted')).toBeVisible();

  const item = await openedItem(context, popup);
  expect(item.storage).toMatchObject({ storedAs: 'compressed', maxSide: 1280, quality: 90 });
});

test('EXT-IMG-4: originals turned off by the admin: no switch, saved compressed', async ({
  context,
  openExtensionPage,
}) => {
  await setAlwaysCompress(true);
  await connectToCore(await openExtensionPage('options.html'));
  const { popup } = await popupForNewImage(context);

  await expect(
    popup.getByText(
      'This server compresses images: up to 1024 px on the longest side, 95% quality. The original is not kept.',
    ),
  ).toBeVisible();
  await expect(popup.getByRole('radiogroup', { name: 'Image quality' })).toHaveCount(0);
  await popup.getByRole('button', { name: 'Save' }).click();
  await expect(popup.getByText('Saved to Unsorted')).toBeVisible();

  expect((await openedItem(context, popup)).storage).toMatchObject({ storedAs: 'compressed' });
});

test('EXT-IMG-4: originals turned off while the popup is open: the message says the server compressed it', async ({
  context,
  openExtensionPage,
}) => {
  await connectToCore(await openExtensionPage('options.html'));
  const { popup } = await popupForNewImage(context);
  await popup.getByText('Original', { exact: true }).click();

  await setAlwaysCompress(true);
  await popup.getByRole('button', { name: 'Save' }).click();

  await expect(popup.getByText('Saved to Unsorted, compressed by the server')).toBeVisible();
  expect((await openedItem(context, popup)).storage).toMatchObject({ storedAs: 'compressed' });
});

for (const mode of ['Original', 'Compressed'] as const) {
  test(`EXT-IMG-4, 5: a screenshot saved ${mode.toLowerCase()}`, async ({ context, openExtensionPage }) => {
    await connectToCore(await openExtensionPage('options.html'));
    const { popup } = await popupForNewImage(context, { blocked: true });
    await expect(popup.getByText(/^Screenshot · \d+ × \d+ px$/)).toBeVisible();

    await popup.getByText(mode, { exact: true }).click();
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup.getByText('Saved to Unsorted')).toBeVisible();

    const item = await openedItem(context, popup);
    expect(item).toMatchObject({ screenshot: true, storage: { storedAs: mode.toLowerCase() } });
  });
}
