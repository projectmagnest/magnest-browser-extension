// Screenshots of extension pages, for checking a UI change by eye against the PRD mockups (ui-testing skill).
// Usage (from the repository root, after `pnpm --filter @magnest-ext/extension build:e2e`):
//   pnpm screenshot <page> <output folder> [--type <text>] [--wait <ms>] [--connected]
// <page>: popup.html or options.html. --type fills the first text field and presses Enter (e.g. a server address).
// --connected first connects to a stub Magnest server (stub/stub-server.ts) through its connect page.
// Prints the PNG paths. Popup at its real width; pages at desktop (1280x900) and narrow (420x900) sizes.
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { connectToStub, extensionPath } from '../fixtures/extension.ts';
import { startMagnestStub, type MagnestStub } from '../stub/stub-server.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    type: { type: 'string' },
    wait: { type: 'string', default: '2500' },
    connected: { type: 'boolean', default: false },
  },
});
const [pagePath, outArg] = positionals;
if (!pagePath || !outArg) {
  console.error('Usage: pnpm screenshot <popup.html|options.html> <output folder> [--type <text>] [--wait <ms>]');
  process.exit(1);
}
const out = resolve(process.env['INIT_CWD'] ?? process.cwd(), outArg);
mkdirSync(out, { recursive: true });

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'magnest-ext-shot-')), {
  channel: 'chromium',
  args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
});
let stub: MagnestStub | undefined;
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  if (values.connected) {
    stub = await startMagnestStub();
    const connecting = await context.newPage();
    await connecting.goto(`chrome-extension://${id}/options.html`);
    await connectToStub(connecting, stub.address);
    await connecting.close();
  }
  const sizes = pagePath.startsWith('popup')
    ? [{ name: 'popup', width: 380, height: 600 }]
    : [
        { name: 'desktop', width: 1280, height: 900 },
        { name: 'narrow', width: 420, height: 900 },
      ];
  for (const size of sizes) {
    const page = await context.newPage();
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`chrome-extension://${id}/${pagePath}`);
    await page.waitForLoadState('networkidle');
    if (values.type !== undefined) {
      const field = page.getByRole('textbox').first();
      await field.fill(values.type);
      await field.press('Enter');
      await page.waitForTimeout(Number(values.wait));
    }
    const state = `${values.connected ? '-connected' : ''}${values.type ? '-typed' : ''}`;
    const file = join(out, `${pagePath.replace(/\W+/g, '-')}${state}-${size.name}.png`);
    // The popup is as tall as its content.
    await page.screenshot({ path: file, fullPage: !pagePath.startsWith('popup') });
    if (pagePath.startsWith('popup')) {
      const box = await page.locator('#root').boundingBox();
      if (box) await page.screenshot({ path: file, clip: box });
    }
    console.log(file);
    await page.close();
  }
} finally {
  await context.close();
  await stub?.close();
}
