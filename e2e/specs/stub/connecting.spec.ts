import { expect, openedPage, test } from '../../fixtures/extension';
import { freePort, startMagnestStub, startOtherServer } from '../../stub/stub-server';

test.describe('EXT-CONN-1: connect to my server', () => {
  test('EXT-CONN-1: opens the connect page after the installation', async ({ context, extensionId }) => {
    const optionsUrl = `chrome-extension://${extensionId}/options.html`;
    const page = await openedPage(context, optionsUrl);

    await expect(page.getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
  });

  test('EXT-CONN-1: finds a Magnest server, trying HTTPS first and then HTTP', async ({ openExtensionPage }) => {
    const server = await startMagnestStub();
    const page = await openExtensionPage('options.html');

    await page.getByRole('textbox', { name: 'Server address' }).fill(server.address);
    await page.getByRole('button', { name: 'Connect' }).click();

    await expect(page.getByText(`Found Magnest 0.1.0 at ${server.origin}.`)).toBeVisible();
    await server.close();
  });

  test('EXT-CONN-1: says when nothing answers and keeps the address', async ({ openExtensionPage }) => {
    const address = `localhost:${await freePort()}`;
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

test('EXT-QUEUE-1: the toolbar popup leads to the connect page while not connected', async ({
  context,
  extensionId,
  openExtensionPage,
}) => {
  const optionsUrl = `chrome-extension://${extensionId}/options.html`;
  // The browser would only focus the page opened after the installation: close it first.
  await expect.poll(() => context.pages().some((page) => page.url() === optionsUrl)).toBe(true);
  await Promise.all(
    context
      .pages()
      .filter((page) => page.url() === optionsUrl)
      .map((page) => page.close()),
  );

  const popup = await openExtensionPage('popup.html');
  await expect(popup.getByText('Not connected')).toBeVisible();
  const settings = context.waitForEvent('page', (page) => page.url() === optionsUrl);
  await popup.getByRole('button', { name: 'Connect to a server' }).click();

  await expect((await settings).getByRole('heading', { name: 'Connect to your server' })).toBeVisible();
  await expect.poll(() => popup.isClosed()).toBe(true);
});
