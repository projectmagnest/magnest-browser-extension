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
    // contextMenus, activeTab, scripting: "Save to Magnest" on images, access to that tab after the click, and the
    // popup put on the page then (EXT-IMG-1, 5). None of them shows an install warning.
    permissions: ['storage', 'identity', 'contextMenus', 'activeTab', 'scripting'],
    // Asked at runtime, from a click, for the addresses of the user's server only (EXT-CONN-1, 2).
    optional_host_permissions: [...OPTIONAL_HOST_PERMISSIONS],
    // EXT-IMG-1 (in-page UI, apps/extension/docs/in-page-ui.md): the save popup is this page in a frame on web pages. Pages can load it only through the URL the
    // extension hands out (use_dynamic_url changes it per session), so they cannot probe for the extension.
    web_accessible_resources: [
      { resources: ['save-popup.html'], matches: ['http://*/*', 'https://*/*'], use_dynamic_url: true },
    ],
    // E2E builds (`wxt build --mode e2e`) are granted every site up front, because Playwright can neither click the
    // browser's permission prompt nor the right-click menu (which grants activeTab, needed for the tab capture).
    // Production builds never contain host_permissions (tooling/scripts/check-extension.mjs).
    ...(mode === 'e2e' ? { host_permissions: ['<all_urls>'] } : {}),
  }),
});
