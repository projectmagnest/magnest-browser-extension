import {
  connectToCore,
  coreApiVersion,
  coreUrl,
  createCollection,
  deleteSection,
  hideCollection,
  imagesIn,
  webSession,
} from '../../fixtures/core';
import { expect, savePopup, saveFromMenu, test } from '../../fixtures/extension';
import { startWebsite, type Website } from '../../stub/website';
import type { BrowserContext, Frame, Page } from '@playwright/test';

// EXT-IMG-2, 6, CORE-SEC-9, CORE-HID-5 against the real server. Generated images only; one test at a time.
test.describe.configure({ mode: 'serial' });

let site: Website;
let sections: boolean;
test.beforeAll(async () => {
  await webSession();
  site = await startWebsite();
  const [major = 0, minor = 0] = (await coreApiVersion()).split('.').map(Number);
  sections = major > 1 || (major === 1 && minor >= 5);
});
test.afterAll(async () => {
  await site.close();
});

async function popupForNewImage(context: BrowserContext): Promise<{ page: Page; popup: Frame; imageUrl: string }> {
  const { pageUrl, imageUrl } = site.generated();
  const page = await context.newPage();
  await page.goto(pageUrl);
  await saveFromMenu(page, imageUrl);
  return { page, popup: await savePopup(page), imageUrl };
}

/** The id of the image "Open" shows (`/items/<id>`). */
async function openedItemId(context: BrowserContext, popup: Frame, button = 'Open'): Promise<string> {
  const opened = context.waitForEvent('page');
  await popup.getByRole('button', { name: button }).click();
  const page = await opened;
  const id = new URL(page.url()).pathname.split('/').at(-1) ?? '';
  await page.close();
  return id;
}

test.describe('API 1.5.0 and later', () => {
  test.beforeEach(() => {
    test.skip(!sections, 'the server is older than API 1.5.0');
  });

  test('EXT-IMG-2, 6: 3 sections: saved into the chosen one, and the message names both', async ({
    context,
    openExtensionPage,
  }) => {
    const mountains = await createCollection('Mountains', ['Forests', 'Lakes', 'Peaks']);
    await connectToCore(await openExtensionPage('options.html'));
    const { page, popup } = await popupForNewImage(context);

    await popup.getByRole('radio', { name: mountains.name, exact: true }).check();
    const select = popup.getByRole('combobox', { name: `Section in ${mountains.name}` });
    await expect(select.getByRole('option')).toHaveText(['No section', 'Peaks', 'Lakes', 'Forests']);
    await select.selectOption({ label: 'Lakes' });
    await page.keyboard.press('Enter');

    await expect(popup.getByText(`Saved to ${mountains.name} › Lakes`, { exact: true })).toBeVisible();
    const id = await openedItemId(context, popup);
    const lakes = mountains.sections.find((s) => s.name === 'Lakes')?.id ?? '';
    expect(await imagesIn(mountains.id, lakes)).toEqual([id]);
  });

  test('EXT-IMG-2: a collection without sections offers none; 200 sections are all offered and searchable', async ({
    context,
    openExtensionPage,
  }) => {
    const plain = await createCollection('Patterns');
    const big = await createCollection(
      'Archive',
      Array.from({ length: 200 }, (_, i) => `Section ${String(i + 1)}`),
    );
    await connectToCore(await openExtensionPage('options.html'));
    const { page, popup } = await popupForNewImage(context);

    await popup.getByRole('radio', { name: plain.name, exact: true }).check();
    await page.waitForTimeout(800);
    await expect(popup.getByRole('combobox')).toHaveCount(0);
    await popup.getByRole('radio', { name: big.name, exact: true }).check();
    const select = popup.getByRole('combobox', { name: `Section in ${big.name}` });
    await expect(select.getByRole('option')).toHaveCount(201);
    await popup.getByRole('searchbox', { name: 'Search sections' }).fill('Section 177');
    await page.keyboard.press('Enter');

    await expect(popup.getByText(`Saved to ${big.name} › Section 177`, { exact: true })).toBeVisible();
    const id = await openedItemId(context, popup);
    const chosen = big.sections.find((s) => s.name === 'Section 177')?.id ?? '';
    expect(await imagesIn(big.id, chosen)).toEqual([id]);
  });

  test('EXT-IMG-2: a section deleted while the popup is open: saved into the collection, and it says so', async ({
    context,
    openExtensionPage,
  }) => {
    const trip = await createCollection('Trip', ['Day 1', 'Day 2']);
    await connectToCore(await openExtensionPage('options.html'));
    const { page, popup } = await popupForNewImage(context);

    await popup.getByRole('radio', { name: trip.name, exact: true }).check();
    await popup.getByRole('combobox', { name: `Section in ${trip.name}` }).selectOption({ label: 'Day 2' });
    const day2 = trip.sections.find((s) => s.name === 'Day 2')?.id ?? '';
    await deleteSection(trip.id, day2);
    await page.keyboard.press('Enter');

    await expect(
      popup.getByText(
        `Saved to ${trip.name}. The section “Day 2” was deleted in the meantime, so the image is in no section.`,
      ),
    ).toBeVisible();
    const id = await openedItemId(context, popup);
    expect(await imagesIn(trip.id)).toEqual([id]);
  });

  test('EXT-IMG-2, 6, CORE-HID-5: a hidden collection: marked, "hidden from the library", its duplicate', async ({
    context,
    openExtensionPage,
  }) => {
    const memes = await createCollection('Memes');
    await hideCollection(memes.id);
    await connectToCore(await openExtensionPage('options.html'));
    const { page, popup, imageUrl } = await popupForNewImage(context);

    const radio = popup.getByRole('radio', { name: `${memes.name} Hidden` });
    await radio.check();
    await page.keyboard.press('Enter');
    await expect(popup.getByText(`Saved to ${memes.name}, hidden from the library`, { exact: true })).toBeVisible();
    const opened = context.waitForEvent('page');
    await popup.getByRole('button', { name: `Open ${memes.name}` }).click();
    expect((await opened).url()).toBe(`${coreUrl.origin}/collections/${memes.id}`);
    const [itemId] = await imagesIn(memes.id);

    // The same image again, into Unsorted: already saved, in a hidden collection; "Open" shows it there.
    await saveFromMenu(page, imageUrl);
    const again = await savePopup(page, popup);
    await again.getByRole('radio', { name: 'Unsorted' }).check();
    await page.keyboard.press('Enter');
    await expect(again.getByText('Already saved, in a hidden collection')).toBeVisible();
    const duplicate = context.waitForEvent('page');
    await again.getByRole('button', { name: 'Open' }).click();
    const url = new URL((await duplicate).url());
    expect(url.pathname).toBe(`/items/${itemId ?? ''}`);
    expect(Object.fromEntries(url.searchParams)).toEqual({ in: 'collection', collectionId: memes.id });
  });
});

test.describe('older than API 1.5.0', () => {
  test('EXT-IMG-2: no section choice and no "Hidden" label; saving works as before', async ({
    context,
    openExtensionPage,
  }) => {
    test.skip(sections, 'the server has sections');
    await connectToCore(await openExtensionPage('options.html'));
    const { page, popup } = await popupForNewImage(context);

    await page.waitForTimeout(800);
    await expect(popup.getByRole('combobox')).toHaveCount(0);
    await expect(popup.getByText('Hidden', { exact: true })).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(popup.getByText(/^Saved to /)).toBeVisible();
  });
});
