import type { Schemas } from '@magnest-ext/api-client';
import { connectToCore, webSession } from '../../fixtures/core';
import { expect, savePopup, saveFromMenu, setAllSites, test } from '../../fixtures/extension';
import { IMAGES, startWebsite, type Website } from '../../stub/website';

// One server for the whole file: the tests run one after the other.
test.describe.configure({ mode: 'serial' });

let site: Website;
test.beforeAll(async () => {
  // Creates Alex on a fresh server.
  await webSession();
  site = await startWebsite();
});
test.afterAll(async () => {
  await site.close();
});

async function itemOf(url: string): Promise<Schemas['ItemDetail']> {
  const { api } = await webSession();
  const id = new URL(url).pathname.split('/').at(-1) ?? '';
  const answer = await api.get(`/api/v1/items/${id}`);
  expect(answer.status()).toBe(200);
  return (await answer.json()) as Schemas['ItemDetail'];
}

test('EXT-IMG-1, 2, 4, 6: saves an image into a new collection on the real server; "Open" shows it', async ({
  context,
  openExtensionPage,
}) => {
  await connectToCore(await openExtensionPage('options.html'));
  const page = await context.newPage();
  await page.goto(site.articleUrl);

  await saveFromMenu(page, `${site.imageHost}/forest.png`);
  const popup = await savePopup(page);
  const name = `Forests ${String(Date.now())}`;
  await popup.getByRole('button', { name: 'New collection' }).click();
  await popup.getByRole('textbox', { name: 'Name of the new collection' }).fill(name);
  await popup.getByText('Original', { exact: true }).click();
  await popup.getByRole('button', { name: 'Save' }).click();
  await expect(popup.getByText(`Saved to ${name}`)).toBeVisible();

  const opened = context.waitForEvent('page');
  await popup.getByRole('button', { name: 'Open' }).click();
  const item = await itemOf((await opened).url());
  expect(item).toMatchObject({ screenshot: false, fileName: 'forest.png', sourceUrl: site.articleUrl });
  expect(item.size).toBe(IMAGES.forest.length);
  expect(item.collections.map((collection) => collection.name)).toEqual([name]);
});

test('EXT-IMG-6: the same image again is noticed by the server; "Save anyway" keeps a second copy', async ({
  context,
  openExtensionPage,
}) => {
  await connectToCore(await openExtensionPage('options.html'));
  const page = await context.newPage();
  await page.goto(site.articleUrl);

  await saveFromMenu(page, `${site.imageHost}/forest.png`);
  const popup = await savePopup(page);
  await popup.getByText('Original', { exact: true }).click();
  await popup.getByRole('button', { name: 'Save' }).click();

  await expect(popup.getByText('This image is already in your library.')).toBeVisible();
  await popup.getByRole('button', { name: 'Save anyway' }).click();
  await expect(popup.getByText('Saved to Unsorted')).toBeVisible();
});

test('EXT-IMG-5: a blocked image is saved as a screenshot, marked as such on the server', async ({
  context,
  openExtensionPage,
}) => {
  await connectToCore(await openExtensionPage('options.html'));
  const page = await context.newPage();
  await page.goto(site.articleUrl);
  await setAllSites(page, false);

  await saveFromMenu(page, `${site.imageHost}/protected.png`);
  const popup = await savePopup(page);
  await expect(
    popup.getByText('This website does not hand out the image, so a screenshot will be saved.'),
  ).toBeVisible();
  await popup.getByRole('button', { name: 'Save' }).click();
  await expect(popup.getByText('Saved to Unsorted')).toBeVisible();

  const opened = context.waitForEvent('page');
  await popup.getByRole('button', { name: 'Open' }).click();
  const item = await itemOf((await opened).url());
  expect(item).toMatchObject({ screenshot: true, sourceUrl: site.articleUrl });
  expect(item.image.format).toBe('png');
});
