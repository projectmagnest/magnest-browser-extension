import { expect, test } from '../../fixtures/extension';

// Runs against magnest-core's Docker image (scripts/core-e2e.sh), or the server in MAGNEST_E2E_CORE_URL.
const coreUrl = new URL(process.env['MAGNEST_E2E_CORE_URL'] ?? 'http://localhost:18090');

test('EXT-CONN-1: finds the real Magnest server', async ({ openExtensionPage }) => {
  const page = await openExtensionPage('options.html');

  await page.getByRole('textbox', { name: 'Server address' }).fill(coreUrl.host);
  await page.getByRole('button', { name: 'Connect' }).click();

  await expect(page.getByText(new RegExp(`^Found Magnest .+ at http://${coreUrl.host}\\.$`))).toBeVisible();
});
