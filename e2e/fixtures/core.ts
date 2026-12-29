import type { Schemas } from '@magnest-ext/api-client';
import { request, type APIRequestContext, type Page } from '@playwright/test';
import { expect, startConnecting } from './extension';

// Runs against magnest-core's Docker image (scripts/core-e2e.sh), or the server in MAGNEST_E2E_CORE_URL.
export const coreUrl = new URL(process.env['MAGNEST_E2E_CORE_URL'] ?? 'http://localhost:18090');
export const ADMIN = { username: 'alex', displayName: 'Alex', password: 'magnest-e2e-password' };

/** A web session of Alex on the server, through its API (as the web app uses it, with the CSRF header). */
export async function webSession(): Promise<{ api: APIRequestContext; csrf: () => Promise<Record<string, string>> }> {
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

export async function extensionDevices(api: APIRequestContext): Promise<Schemas['Device'][]> {
  const devices = (await (await api.get('/api/v1/auth/devices')).json()) as Schemas['Device'][];
  return devices.filter((device) => device.kind === 'extension');
}

/** EXT-CONN-1: connects through core's real sign-in and "Connect an app" pages (CORE-AUTH-7). */
export async function connectToCore(page: Page): Promise<void> {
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

/** CORE-IMG-14: the user's own size and quality for compressed images. */
export async function setImageSettings(settings: Schemas['ImageSettingsChange']): Promise<void> {
  const { api, csrf } = await webSession();
  const answer = await api.put('/api/v1/users/me/image-settings', { data: settings, headers: await csrf() });
  expect(answer.ok()).toBe(true);
}

/** CORE-IMG-16: Admin › Images › "Always compress images" (Alex is the admin). */
export async function setAlwaysCompress(alwaysCompress: boolean): Promise<void> {
  const { api, csrf } = await webSession();
  const current = (await (await api.get('/api/v1/admin/image-settings')).json()) as Schemas['ServerImageSettings'];
  const answer = await api.put('/api/v1/admin/image-settings', {
    data: { ...current, alwaysCompress },
    headers: await csrf(),
  });
  expect(answer.ok()).toBe(true);
}

/** The item behind an "Open" address of the web app (`/items/<id>…`). */
export async function itemOf(url: string): Promise<Schemas['ItemDetail']> {
  const { api } = await webSession();
  const id = new URL(url).pathname.split('/').at(-1) ?? '';
  const answer = await api.get(`/api/v1/items/${id}`);
  expect(answer.status()).toBe(200);
  return (await answer.json()) as Schemas['ItemDetail'];
}
