import { connectToCore, coreUrl, extensionDevices, webSession } from '../../fixtures/core';
import { expect, test } from '../../fixtures/extension';

// One server for the whole file: the tests run one after the other.
test.describe.configure({ mode: 'serial' });

test('EXT-CONN-1, 4: connects to the real Magnest server through its sign-in page', async ({ openExtensionPage }) => {
  const { api } = await webSession();
  const page = await openExtensionPage('options.html');
  // Other spec files connected their own extensions before.
  const before = (await extensionDevices(api)).map((device) => device.id);

  await connectToCore(page);

  await expect(page.getByText(`Signed in as Alex on ${coreUrl.host}.`, { exact: false })).toBeVisible();
  // CORE-AUTH-8: the extension is a device of Alex.
  const added = (await extensionDevices(api)).filter((device) => !before.includes(device.id));
  expect(added.map((device) => device.appName)).toEqual(['Magnest for Chrome']);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('In use, works only at home')).toBeVisible();
  await api.dispose();
});

test('EXT-CONN-5: signing out ends the access on the server too', async ({ openExtensionPage }) => {
  const { api } = await webSession();
  const page = await openExtensionPage('options.html');
  await connectToCore(page);
  const before = (await extensionDevices(api)).length;
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(page.getByText('You are signed out. Sign in again to save to your library.')).toBeVisible();
  await expect.poll(async () => (await extensionDevices(api)).length).toBe(before - 1);
  await api.dispose();
});

test('EXT-CONN-5, QUEUE-5: signing the extension out in Settings › Devices is noticed', async ({
  openExtensionPage,
}) => {
  const { api, csrf } = await webSession();
  const page = await openExtensionPage('options.html');
  await connectToCore(page);
  const devices = await extensionDevices(api);

  for (const device of devices) {
    expect((await api.delete(`/api/v1/auth/devices/${device.id}`, { headers: await csrf() })).status()).toBe(204);
  }
  const popup = await openExtensionPage('popup.html');

  await expect(popup.getByText('You are signed out')).toBeVisible();
  await api.dispose();
});
