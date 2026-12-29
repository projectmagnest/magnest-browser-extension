import { connectedTab, expect, savePopup, saveFromMenu, test } from '../../fixtures/extension';
import { startMagnestStub, type MagnestStub } from '../../stub/stub-server';
import { startWebsite, type Website } from '../../stub/website';
import type { BrowserContext, Frame, Page } from '@playwright/test';

/** EXT-IMG-2, CORE-SEC-9 against the stub at API 1.5.0 (sections, `sectionId`, `content.section-not-found`). */
const MOUNTAINS = '00000000-0000-4000-8000-0000000000c2';
const AUTUMN = '00000000-0000-4000-8000-0000000000c1';

let server: MagnestStub;
let site: Website;

test.beforeEach(async () => {
  server = await startMagnestStub({ info: { apiVersion: '1.5.0' } });
  site = await startWebsite();
  server.collections.push({ id: MOUNTAINS, name: 'Mountains' }, { id: AUTUMN, name: 'Autumn palette' });
});
test.afterEach(async () => {
  await Promise.all([server.close(), site.close()]);
});

/** Connected, with a page of a freshly generated image open, and its save popup with Mountains chosen. */
async function popupOnMountains(context: BrowserContext, extensionId: string): Promise<{ page: Page; popup: Frame }> {
  const { pageUrl, imageUrl } = site.generated();
  const page = await connectedTab(context, extensionId, server.address, pageUrl);
  await saveFromMenu(page, imageUrl);
  const popup = await savePopup(page);
  await popup.getByRole('radio', { name: 'Mountains' }).check();
  return { page, popup };
}

const sectionSelect = (popup: Frame, collection = 'Mountains') =>
  popup.getByRole('combobox', { name: `Section in ${collection}` });

test.describe('EXT-IMG-2: choose a section (API 1.5.0)', () => {
  test('EXT-IMG-2: a collection without sections shows no choice; Enter saves, no extra step', async ({
    context,
    extensionId,
  }) => {
    const { page, popup } = await popupOnMountains(context, extensionId);

    await expect.poll(() => server.sectionRequests.length).toBe(1);
    await expect(popup.getByRole('combobox')).toHaveCount(0);
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Saved to Mountains', { exact: true })).toBeVisible();
    expect(server.items[0]).toMatchObject({ collectionId: MOUNTAINS, sectionId: undefined });
  });

  test('EXT-IMG-2: 3 sections, newest first, "No section" first; the chosen one is sent', async ({
    context,
    extensionId,
  }) => {
    const [, lakes] = server.addSections(MOUNTAINS, 'Peaks', 'Lakes', 'Forests');
    const { page, popup } = await popupOnMountains(context, extensionId);

    const select = sectionSelect(popup);
    await expect(select).toHaveValue('');
    await expect(select.getByRole('option')).toHaveText(['No section', 'Peaks', 'Lakes', 'Forests']);
    await select.selectOption({ label: 'Lakes' });
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Saved to Mountains › Lakes', { exact: true })).toBeVisible();
    expect(server.items[0]).toMatchObject({ collectionId: MOUNTAINS, sectionId: lakes?.id });
  });

  test('EXT-IMG-2, 3: 200 sections load in pages of 100; the search finds one, Enter saves into it', async ({
    context,
    extensionId,
  }) => {
    const all = server.addSections(MOUNTAINS, ...Array.from({ length: 200 }, (_, i) => `Section ${String(i + 1)}`));
    const { page, popup } = await popupOnMountains(context, extensionId);

    await expect(sectionSelect(popup).getByRole('option')).toHaveCount(201);
    expect(server.sectionRequests.map((r) => r.query)).toEqual([{ limit: '100' }, { limit: '100', after: '100' }]);
    await popup.getByRole('searchbox', { name: 'Search sections' }).fill('Section 177');
    await expect(sectionSelect(popup)).toHaveValue(all[176]?.id ?? '');
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Saved to Mountains › Section 177', { exact: true })).toBeVisible();
    expect(server.items[0]?.sectionId).toBe(all[176]?.id);
  });

  test('EXT-IMG-2: after changing the collection, no section of the previous one is sent', async ({
    context,
    extensionId,
  }) => {
    server.addSections(MOUNTAINS, 'Peaks', 'Lakes');
    server.addSections(AUTUMN, 'Leaves');
    const { page, popup } = await popupOnMountains(context, extensionId);

    await sectionSelect(popup).selectOption({ label: 'Peaks' });
    await popup.getByRole('radio', { name: 'Autumn palette' }).check();
    await expect(sectionSelect(popup, 'Autumn palette')).toHaveValue('');
    await popup.getByRole('radio', { name: 'Mountains' }).check();
    await expect(sectionSelect(popup)).toHaveValue('');
    await popup.getByRole('radio', { name: 'Autumn palette' }).check();
    await page.keyboard.press('Enter');

    await expect(popup.getByText(/^Saved to Autumn palette/)).toBeVisible();
    expect(server.items[0]).toMatchObject({ collectionId: AUTUMN, sectionId: undefined });
  });

  test('EXT-IMG-2: a section deleted while the popup is open: saved into the collection once, same key', async ({
    context,
    extensionId,
  }) => {
    server.addSections(MOUNTAINS, 'Peaks', 'Lakes');
    const { page, popup } = await popupOnMountains(context, extensionId);

    await sectionSelect(popup).selectOption({ label: 'Peaks' });
    server.sections.set(
      MOUNTAINS,
      (server.sections.get(MOUNTAINS) ?? []).filter((s) => s.name !== 'Peaks'),
    );
    await page.keyboard.press('Enter');

    await expect(
      popup.getByText(
        'Saved to Mountains. The section “Peaks” was deleted in the meantime, so the image is in no section.',
      ),
    ).toBeVisible();
    expect(server.items).toHaveLength(1);
    expect(server.items[0]).toMatchObject({ collectionId: MOUNTAINS, sectionId: undefined });
    expect(server.uploads).toHaveLength(2);
    expect(server.uploads[1]?.idempotencyKey).toBe(server.uploads[0]?.idempotencyKey);
  });

  test('EXT-IMG-2: saving does not wait for slow sections', async ({ context, extensionId }) => {
    server.addSections(MOUNTAINS, 'Peaks');
    server.sectionsDelayMs = 5000;
    const { page, popup } = await popupOnMountains(context, extensionId);

    await expect.poll(() => server.sectionRequests.length).toBe(1);
    await page.keyboard.press('Enter');

    await expect(popup.getByText('Saved to Mountains', { exact: true })).toBeVisible({ timeout: 2000 });
    expect(server.items[0]?.sectionId).toBeUndefined();
  });

  test('EXT-IMG-2: says plainly when the sections cannot be loaded, and saving still works', async ({
    context,
    extensionId,
  }) => {
    server.addSections(MOUNTAINS, 'Peaks');
    server.sectionsFail = true;
    const { page, popup } = await popupOnMountains(context, extensionId);

    await expect(
      popup.getByText('The sections of Mountains could not be loaded. The image goes into no section.'),
    ).toBeVisible();
    server.sectionsFail = false;
    await popup.getByRole('button', { name: 'Try again' }).click();
    await expect(sectionSelect(popup).getByRole('option')).toHaveText(['No section', 'Peaks']);
    server.sectionsFail = true;
    await popup.getByRole('radio', { name: 'Mountains' }).focus();
    await page.keyboard.press('Enter');

    await expect(popup.getByText(/^Saved to Mountains/)).toBeVisible();
  });

  test('EXT-IMG-2, 7: a lost answer: "Try again" sends the same key and section; saved once', async ({
    context,
    extensionId,
  }) => {
    const [peaks] = server.addSections(MOUNTAINS, 'Peaks');
    const { page, popup } = await popupOnMountains(context, extensionId);

    await sectionSelect(popup).selectOption({ label: 'Peaks' });
    server.loseNextAnswer = true;
    await page.keyboard.press('Enter');
    await expect(popup.getByText(/^Not saved/)).toBeVisible();
    await popup.getByRole('button', { name: 'Try again' }).click();

    await expect(popup.getByText('Saved to Mountains › Peaks', { exact: true })).toBeVisible();
    expect(server.items).toHaveLength(1);
    expect(server.items[0]?.sectionId).toBe(peaks?.id);
    expect(server.uploads).toHaveLength(2);
    expect(server.uploads[1]?.idempotencyKey).toBe(server.uploads[0]?.idempotencyKey);
    expect(server.uploads[1]?.query).toEqual(server.uploads[0]?.query);
  });

  test('EXT-IMG-2: a server older than API 1.5.0 is never asked for sections', async ({ context, extensionId }) => {
    await server.close();
    server = await startMagnestStub({ info: { apiVersion: '1.4.0' } });
    server.collections.push({ id: MOUNTAINS, name: 'Mountains' });
    server.addSections(MOUNTAINS, 'Peaks');
    const { page, popup } = await popupOnMountains(context, extensionId);

    await page.waitForTimeout(500);
    await expect(popup.getByRole('combobox')).toHaveCount(0);
    expect(server.sectionRequests).toEqual([]);
    await page.keyboard.press('Enter');
    await expect(popup.getByText(/^Saved to Mountains/)).toBeVisible();
  });
});
