import { defineConfig } from 'wxt';
import { OPTIONAL_HOST_PERMISSIONS } from './src/app/host-permissions';

// Manifest and permissions: docs/manifest-and-permissions.md. Every permission must be in the allow-list of
// tooling/scripts/check-extension.mjs, which checks the built packages.
export default defineConfig({
  srcDir: 'src',
  // No auto-imports: every file imports what it uses, so packages and tests behave the same as the app.
  imports: false,
  modules: ['@wxt-dev/module-react'],
  manifest: ({ mode }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // identity: the server's sign-in page in a browser window (launchWebAuthFlow, EXT-CONN-1); no install warning.
    permissions: ['storage', 'identity'],
    // Asked at runtime, from a click, for the addresses of the user's server only (EXT-CONN-1, 2).
    optional_host_permissions: [...OPTIONAL_HOST_PERMISSIONS],
    // E2E builds (`wxt build --mode e2e`) are granted the test servers on localhost up front, because Playwright
    // cannot click the browser's permission prompt. Production builds never contain host_permissions.
    ...(mode === 'e2e' ? { host_permissions: ['*://localhost/*', '*://127.0.0.1/*'] } : {}),
  }),
});
