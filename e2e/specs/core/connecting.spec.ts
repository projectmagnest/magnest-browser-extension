import type { Schemas } from '@magnest-ext/api-client';
import { request, type APIRequestContext, type Page } from '@playwright/test';
import { expect, startConnecting, test } from '../../fixtures/extension';

// Runs against magnest-core's Docker image (scripts/core-e2e.sh), or the server in MAGNEST_E2E_CORE_URL.
const coreUrl = new URL(process.env['MAGNEST_E2E_CORE_URL'] ?? 'http://localhost:18090');
const ADMIN = { username: 'alex', displayName: 'Alex', password: 'magnest-e2e-password' };

// One server for the whole file: the tests run one after the other.
test.describe.configure({ mode: 'serial' });

/** A web session of Alex on the server, through its API (as the web app uses it, with the CSRF header). */
async function webSession(): Promise<{ api: APIRequestContext; csrf: () => Promise<Record<string, string>> }> {
  const api = await request.newContext({ baseURL: coreUrl.origin });
  const csrf = async () => {
    const token = (await api.storageState()).cookies.find((cookie) => cookie.name === 'XSRF-TOKEN')?.value ?? '';
    return { 'X-XSRF-TOKEN': token };
  };
  // Any answer sets the CSRF cookie.
  const setup = (await (await api.get('/api/v1/setup')).json()) as Schemas['SetupStatus'];
  if (setup.open) {
    const created = await api.post('/api/v1/setup', { data: ADMIN, headers: await csrf() });
    expect(created.status()).toBe(201);
  } else {
    const signedIn = await api.post('/api/v1/auth/sign-in', {
      data: { login: ADMIN.username, password: ADMIN.password },
      headers: await csrf(),
    });
    expect(signedIn.ok()).toBe(true);
  }
  return { api, csrf };
}

async function extensionDevices(api: APIRequestContext): Promise<Schemas['Device'][]> {
  const devices = (await (await api.get('/api/v1/auth/devices')).json()) as Schemas['Device'][];
  return devices.filter((device) => device.kind === 'extension');
}

/** EXT-CONN-1: connects through core's real sign-in and "Connect an app" pages (CORE-AUTH-7). */
async function connect(page: Page): Promise<void> {
  const window = await startConnecting(page, coreUrl.host);
  // The sign-in window has its own cookies only if the browser has none for the server yet: sign in when asked.
  const login = window.getByRole('textbox', { name: 'Username or email' });
  const consent = window.getByRole('heading', { name: 'Connect Magnest for Chrome?' });
  await expect(login.or(consent)).toBeVisible();
  if (await login.isVisible()) {
    await login.fill(ADMIN.username);
    await window.getByLabel('Password').fill(ADMIN.password);
    await window.getByRole('button', { name: 'Sign in' }).click();
  }
  await expect(consent).toBeVisible();
  await expect(window.getByText('Save images to your library and create collections')).toBeVisible();
  await window.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('heading', { name: 'You are connected' })).toBeVisible();
}

test('EXT-CONN-1, 4: connects to the real Magnest server through its sign-in page', async ({ openExtensionPage }) => {
  const { api } = await webSession();
  const page = await openExtensionPage('options.html');

  await connect(page);

  await expect(page.getByText(`Signed in as Alex on ${coreUrl.host}.`, { exact: false })).toBeVisible();
  // CORE-AUTH-8: the extension is a device of Alex.
  expect((await extensionDevices(api)).map((device) => device.appName)).toEqual(['Magnest for Chrome']);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('In use, works only at home')).toBeVisible();
  await api.dispose();
});

test('EXT-CONN-5: signing out ends the access on the server too', async ({ openExtensionPage }) => {
  const { api } = await webSession();
  const page = await openExtensionPage('options.html');
  await connect(page);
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
  await connect(page);
  const devices = await extensionDevices(api);

  for (const device of devices) {
    expect((await api.delete(`/api/v1/auth/devices/${device.id}`, { headers: await csrf() })).status()).toBe(204);
  }
  const popup = await openExtensionPage('popup.html');

  await expect(popup.getByText('You are signed out')).toBeVisible();
  await api.dispose();
});
