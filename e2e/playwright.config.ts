import { defineConfig } from '@playwright/test';

// Two suites (docs/index.md):
// - stub: against small stub servers started by the tests (fast, no Docker). `pnpm e2e`.
// - core: against magnest-core's Docker image. `pnpm e2e:core`.
// - update: an older build updated to this one (docs/update-test.md). `pnpm e2e:update`.
// Both load the E2E build of the extension (apps/extension/.output/chrome-mv3-e2e) into Chromium.
export default defineConfig({
  testDir: './specs',
  outputDir: './test-results',
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'stub', testDir: './specs/stub' },
    { name: 'core', testDir: './specs/core' },
    { name: 'update', testDir: './specs/update' },
  ],
});
