import { connectToStub, expect, openedPage, startConnecting, test } from '../../fixtures/extension';
import { freePort, startMagnestStub, startOtherServer } from '../../stub/stub-server';

const settingsUrl = (extensionId: string) => `chrome-extension://${extensionId}/options.html`;

test.describe('EXT-CONN-1: connect to my server', () => {
  test('EXT-CONN-1: opens the connect page after the installation', async ({ context, extensionId }) => {
    const page = await openedPage(context, settingsUrl(extensionId));

    await expect(page.getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
  });

  test('EXT-CONN-1: signs in on the server page and says which server and user', async ({ openExtensionPage }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');

    const window = await startConnecting(page, server.address);
    expect(new URL(window.url()).searchParams.get('scope')).toBe('collections:read images:write');
    expect(new URL(window.url()).searchParams.get('code_challenge_method')).toBe('S256');
    await window.getByRole('link', { name: 'Connect' }).click();

    await expect(page.getByRole('heading', { name: 'You are connected' })).toBeVisible();
    await expect(page.getByText(`Signed in as Alex on ${server.address}.`, { exact: false })).toBeVisible();
    expect(server.validTokens.size).toBe(1);
    await server.close();
  });

  test('EXT-CONN-1: cancelling on the server page connects nothing', async ({ openExtensionPage }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');

    const window = await startConnecting(page, server.address);
    await window.getByRole('link', { name: 'Cancel' }).click();

    await expect(page.getByText('Connecting was cancelled. Press Connect to try again.')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Server address' })).toHaveValue(server.address);
    expect(server.validTokens.size).toBe(0);
    await server.close();
  });

  for (const [name, info, message] of [
    [
      'setup is not finished',
      { setupOpen: true },
      'Finish setting up your server first. Open this address in your browser to create the first admin.',
    ],
    [
      'a public server is reached over plain HTTP',
      { installationType: 'public', httpsRequired: true },
      'This server can be reached from the internet. Use https://localhost instead',
    ],
    [
      'the server is too old',
      { apiVersion: '1.0.0' },
      'This Magnest server is too old for the extension. Please update your server, then try again.',
    ],
  ] as const) {
    test(`EXT-CONN-1: says so before any sign-in page when ${name}`, async ({ context, openExtensionPage }) => {
      const server = await startMagnestStub({ info });
      const page = await openExtensionPage('options.html');
      const pagesBefore = context.pages().length;

      await page.getByRole('textbox', { name: 'Server address' }).fill(server.address);
      await page.getByRole('button', { name: 'Connect' }).click();

      await expect(page.getByText(message, { exact: false })).toBeVisible();
      expect(context.pages()).toHaveLength(pagesBefore);
      await server.close();
    });
  }

  test('EXT-CONN-1: says when nothing answers and keeps the address', async ({ openExtensionPage }) => {
    const address = `localhost:${String(await freePort())}`;
    const page = await openExtensionPage('options.html');
    const field = page.getByRole('textbox', { name: 'Server address' });

    await field.fill(address);
    await field.press('Enter');

    await expect(page.getByText('Nothing answers at this address.', { exact: false })).toBeVisible();
    await expect(field).toHaveValue(address);
  });

  test('EXT-CONN-1: says when the address is not a Magnest server', async ({ openExtensionPage }) => {
    const other = await startOtherServer();
    const page = await openExtensionPage('options.html');

    await page.getByRole('textbox', { name: 'Server address' }).fill(other.address);
    await page.getByRole('button', { name: 'Connect' }).click();

    await expect(page.getByText('Something answers at this address, but it is not a Magnest server.')).toBeVisible();
    await other.close();
  });
});

test.describe('EXT-CONN-2, 3: several addresses and the local-address hint', () => {
  test('EXT-CONN-2: adds addresses without signing in again, and tries them in order', async ({
    openExtensionPage,
  }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);
    await expect(page.getByText('This address works only in your home network.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    const add = page.getByRole('textbox', { name: 'Add an address' });

    // The same server under another name.
    await add.fill(`127.0.0.1:${String(server.port)}`);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText(`127.0.0.1:${String(server.port)}`)).toBeVisible();
    // An address that does not answer now is kept.
    const down = `127.0.0.1:${String(await freePort())}`;
    await add.fill(down);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const downRow = page.getByRole('listitem').filter({ hasText: down });
    await expect(downRow.getByText('Does not answer, works only at home')).toBeVisible();

    // First in the list but not answering: the next one is used.
    await downRow.getByRole('button', { name: 'Move up' }).click();
    await page.getByRole('listitem').filter({ hasText: down }).getByRole('button', { name: 'Move up' }).click();
    await expect(page.getByRole('listitem').first()).toContainText(down);
    await expect(page.getByRole('listitem').nth(1)).toContainText('In use, works only at home');
    await expect(page.getByRole('listitem').nth(2)).toContainText('Answers, works only at home');
    expect(server.validTokens.size).toBe(1);

    await page.getByRole('listitem').filter({ hasText: down }).getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('listitem')).toHaveCount(2);
    await server.close();
  });

  test('EXT-CONN-3: the hint can be dismissed', async ({ openExtensionPage }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);
    await page.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByText('This address works only in your home network.', { exact: false })).toBeHidden();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByText('This address works only in your home network.', { exact: false })).toBeHidden();
    await server.close();
  });
});

test.describe('EXT-CONN-4: be sure it is my server', () => {
  test('EXT-CONN-4: refuses the address of a different Magnest server', async ({ openExtensionPage }) => {
    const server = await startMagnestStub();
    const other = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);
    await page.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('textbox', { name: 'Add an address' }).fill(other.address);
    await page.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(
      page.getByText('This is a different Magnest server. To use it, choose “Change server”.'),
    ).toBeVisible();
    await expect(page.getByRole('listitem')).toHaveCount(1);
    await Promise.all([server.close(), other.close()]);
  });

  test('EXT-CONN-4: an address where another server answers is skipped; at every address, signs out', async ({
    openExtensionPage,
  }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('In use, works only at home')).toBeVisible();

    // Another Magnest takes over the address (another network, a new server under the old name).
    await server.close();
    const impostor = await startMagnestStub({ port: server.port });
    await page.reload();

    await expect(page.getByText('Another server answers here, works only at home')).toBeVisible();
    // The only address now has another server: the identity is lost, the extension is signed out.
    await expect(page.getByText('You are signed out. Sign in again to save to your library.')).toBeVisible();
    expect(impostor.validTokens.size).toBe(0);
    await impostor.close();
  });
});

test.describe('EXT-CONN-5: disconnect or change the server', () => {
  test('EXT-CONN-5: signs out on the server too, keeps the addresses, and signs in again', async ({
    openExtensionPage,
  }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);
    await page.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByText('You are signed out. Sign in again to save to your library.')).toBeVisible();
    expect(server.revokedTokens).toHaveLength(1);
    await expect(page.getByText(server.address)).toBeVisible();

    const signInWindow = page
      .context()
      .waitForEvent('page', (opened) => !opened.url().startsWith('chrome-extension://'));
    await page.getByRole('button', { name: 'Sign in again' }).click();
    const window = await signInWindow;
    await window.waitForURL((url) => url.host === server.address);
    await window.getByRole('link', { name: 'Connect' }).click();
    await expect(page.getByText('Signed in as Alex')).toBeVisible();
    await server.close();
  });

  test('EXT-CONN-5: change server removes the connection and starts from the beginning', async ({
    openExtensionPage,
  }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);
    await page.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: 'Change server' }).click();

    await expect(page.getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
    expect(server.revokedTokens).toHaveLength(1);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
    await server.close();
  });

  test('EXT-CONN-5, QUEUE-5: notices a sign-out in the web app', async ({ openExtensionPage }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);

    server.validTokens.clear();
    const popup = await openExtensionPage('popup.html');

    await expect(popup.getByText('You are signed out')).toBeVisible();
    await expect(popup.getByRole('button', { name: 'Sign in again' })).toBeVisible();
    await server.close();
  });
});

test.describe('EXT-QUEUE-1: toolbar popup', () => {
  test('EXT-QUEUE-1: leads to the connect page while not connected', async ({
    context,
    extensionId,
    openExtensionPage,
  }) => {
    // The browser would only focus the page opened after the installation: close it first.
    await expect.poll(() => context.pages().some((page) => page.url() === settingsUrl(extensionId))).toBe(true);
    await Promise.all(
      context
        .pages()
        .filter((page) => page.url() === settingsUrl(extensionId))
        .map((page) => page.close()),
    );

    const popup = await openExtensionPage('popup.html');
    await expect(popup.getByText('Not connected')).toBeVisible();
    const settings = context.waitForEvent('page', (page) => page.url() === settingsUrl(extensionId));
    await popup.getByRole('button', { name: 'Connect to a server' }).click();

    await expect((await settings).getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
    await expect.poll(() => popup.isClosed()).toBe(true);
  });

  test('EXT-QUEUE-1: shows the user and the address in use, and opens the library', async ({
    context,
    openExtensionPage,
  }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');
    await connectToStub(page, server.address);

    const popup = await openExtensionPage('popup.html');
    await expect(popup.getByText('Connected as Alex')).toBeVisible();
    await expect(popup.getByText(server.address)).toBeVisible();
    const library = context.waitForEvent('page', (opened) => opened.url() === `${server.origin}/`);
    await popup.getByRole('button', { name: 'Open library' }).click();

    await expect((await library).getByRole('heading', { name: 'Library' })).toBeVisible();
    await server.close();
  });
});
