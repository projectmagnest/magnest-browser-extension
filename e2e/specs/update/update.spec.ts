import { chromium, type BrowserContext, type Worker } from '@playwright/test';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  connectToStub,
  expect,
  extensionPath,
  openedPage,
  pendingSaves,
  savePopup,
  saveFromMenu,
  test,
} from '../../fixtures/extension';
import { startMagnestStub, type MagnestStub } from '../../stub/stub-server';
import { startWebsite, type Website } from '../../stub/website';

/**
 * Updating the extension keeps the connection, the server addresses, the last choices and a save still waiting
 * (docs/update-test.md). The old build comes from `MAGNEST_E2E_OLD_BUILD` (`pnpm e2e:update` builds `master`).
 * The extension is loaded from one folder; the update puts the new build into it and starts the browser again with
 * the same profile (same id, same stored data). `chrome.runtime.reload()` cannot be used: Playwright's Chromium
 * blocks an extension loaded from the command line once it reloads.
 */
const oldBuild = process.env['MAGNEST_E2E_OLD_BUILD'];
const MOUNTAINS = '00000000-0000-4000-8000-0000000000c2';

let server: MagnestStub;
let site: Website;
let folder: string;
let context: BrowserContext;

test.beforeEach(async () => {
  test.skip(oldBuild === undefined, 'needs the old build: pnpm e2e:update');
  server = await startMagnestStub({ info: { apiVersion: '1.5.0' } });
  site = await startWebsite();
  server.collections.push(
    { id: MOUNTAINS, name: 'Mountains' },
    { id: '00000000-0000-4000-8000-0000000000c1', name: 'Autumn palette' },
  );
  folder = mkdtempSync(join(tmpdir(), 'magnest-ext-update-'));
  cpSync(oldBuild ?? '', join(folder, 'extension'), { recursive: true });
  context = await launch();
});

/** The browser with the profile and the extension folder of this test. */
function launch(): Promise<BrowserContext> {
  const extension = join(folder, 'extension');
  return chromium.launchPersistentContext(join(folder, 'profile'), {
    channel: 'chromium',
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
}
test.afterEach(async () => {
  await context.close();
  await Promise.all([server.close(), site.close()]);
  rmSync(folder, { recursive: true, force: true });
});

/** The running service worker: the newest one, so after the update it is the new version's. */
const worker = async (): Promise<Worker> =>
  context.serviceWorkers().at(-1) ?? (await context.waitForEvent('serviceworker'));

/** The ids of the saves waiting in the extension's IndexedDB. */
async function pendingIds(): Promise<string[]> {
  return (await worker()).evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const opening = indexedDB.open('magnest');
        opening.onerror = () => {
          reject(new Error('IndexedDB'));
        };
        opening.onsuccess = () => {
          const keys = opening.result.transaction('pendingSaves').objectStore('pendingSaves').getAllKeys();
          keys.onsuccess = () => {
            resolve(keys.result.map(String));
          };
        };
      }),
  );
}

interface CopiedRecord {
  readonly fields: Record<string, unknown>;
  readonly bytes: number[] | undefined;
}

/** A waiting save exactly as the running version stored it (bytes as numbers, to pass out of the worker). */
async function copyRecord(id: string): Promise<CopiedRecord> {
  return (await worker()).evaluate(
    (key) =>
      new Promise<CopiedRecord>((resolve, reject) => {
        const opening = indexedDB.open('magnest');
        opening.onerror = () => {
          reject(new Error('IndexedDB'));
        };
        opening.onsuccess = () => {
          const reading = opening.result.transaction('pendingSaves').objectStore('pendingSaves').get(key);
          reading.onsuccess = () => {
            const { bytes, ...fields } = reading.result as Record<string, unknown>;
            resolve({ fields, bytes: bytes instanceof Uint8Array ? [...bytes] : undefined });
          };
        };
      }),
    id,
  );
}

/** Puts a copied record back as it was. */
async function restoreRecord(record: CopiedRecord): Promise<void> {
  await (
    await worker()
  ).evaluate(
    ({ fields, bytes }) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('magnest');
        opening.onerror = () => {
          reject(new Error('IndexedDB'));
        };
        opening.onsuccess = () => {
          const writing = opening.result.transaction('pendingSaves', 'readwrite').objectStore('pendingSaves');
          writing.put(bytes ? { ...fields, bytes: new Uint8Array(bytes) } : fields).onsuccess = () => {
            resolve();
          };
        };
      }),
    record,
  );
}

test('update from the previous version keeps the connection, addresses, last choices and stored saves', async () => {
  const id = new URL((await worker()).url()).host;
  const options = `chrome-extension://${id}/options.html`;
  const second = `127.0.0.1:${String(server.port)}`;

  // The previous version: connected, a second address, one image saved into Mountains as the original.
  const settings = await openedPage(context, options);
  await connectToStub(settings, server.address);
  await settings.getByRole('button', { name: 'Done' }).click();
  await settings.getByRole('textbox', { name: 'Add an address' }).fill(second);
  await settings.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(settings.getByText(second)).toBeVisible();
  const article = await context.newPage();
  await article.goto(site.articleUrl);
  await saveFromMenu(article, `${site.origin}/lake.png`);
  let popup = await savePopup(article);
  await popup.getByRole('radio', { name: 'Mountains' }).check();
  await popup.getByText('Original', { exact: true }).click();
  await popup.getByRole('button', { name: 'Save' }).click();
  await expect(popup.getByText('Saved to Mountains')).toBeVisible();
  // A second image waits in its popup while the update comes.
  const waiting = site.generated();
  const other = await context.newPage();
  await other.goto(waiting.pageUrl);
  await saveFromMenu(other, waiting.imageUrl);
  await savePopup(other);
  const [waitingId] = await pendingIds();
  expect(waitingId).toBeDefined();
  // Closing the browser closes its page, which cancels that save (EXT-IMG-1); there is no queue yet that keeps saves
  // across a restart. To prove the new version reads what the old one stored, the record is put back afterwards.
  const stored = await copyRecord(waitingId ?? '');
  expect(stored.fields['save']).toBeDefined();

  // The update. Chrome applies it once the extension is idle; with a save popup open (an extension page) that is
  // the next start of the browser. The new build goes into the same folder (same id, same profile).
  await context.close();
  rmSync(join(folder, 'extension'), { recursive: true, force: true });
  cpSync(extensionPath, join(folder, 'extension'), { recursive: true });
  context = await launch();
  expect(new URL((await worker()).url()).host).toBe(id);
  const after = await context.newPage();
  await after.goto(options);

  // The connection and both addresses are kept; nothing asks to connect again.
  await expect(after.getByText('Alex', { exact: false }).first()).toBeVisible();
  await expect(after.getByText(server.address)).toBeVisible();
  await expect(after.getByText(second)).toBeVisible();
  expect(server.revokedTokens).toEqual([]);

  // The save the old version stored is read and finished by the new one, saved once.
  await restoreRecord(stored);
  expect(await pendingIds()).toContain(waitingId);
  const resumed = await context.newPage();
  await resumed.goto(`chrome-extension://${id}/save-popup.html?save=${waitingId ?? ''}`);
  await expect(resumed.getByRole('heading', { name: 'Save image to Magnest' })).toBeVisible();
  await resumed.getByRole('button', { name: 'Save' }).click();
  await expect(resumed.getByText(/^Saved to Mountains/)).toBeVisible();
  expect(server.items).toHaveLength(2);
  expect(await pendingSaves(resumed)).toBe(0);

  // The last choices are kept: Mountains first and chosen, the original.
  // A new image on a page of its own (the browser may restore the old tabs, with the same addresses).
  const next = site.generated();
  const article2 = await context.newPage();
  await article2.goto(next.pageUrl);
  await saveFromMenu(article2, next.imageUrl);
  popup = await savePopup(article2);
  await expect(popup.getByRole('radio', { name: 'Mountains' })).toBeChecked();
  await expect(popup.getByRole('radio', { name: 'Original' })).toBeChecked();
  await popup.getByRole('button', { name: 'Save' }).click();
  await expect(popup.getByText('Saved to Mountains', { exact: true })).toBeVisible();
  expect(server.items.at(-1)).toMatchObject({ collectionId: MOUNTAINS, mode: 'original' });
});
