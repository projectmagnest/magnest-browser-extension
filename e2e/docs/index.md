# E2E tests (`e2e`)

[Back to documentation](../../docs/index.md)

Playwright loads the E2E build of the extension (`apps/extension/.output/chrome-mv3-e2e`, see
[manifest](../../apps/extension/docs/manifest-and-permissions.md#e2e-build)) into Chromium and drives its pages.

| Suite    | Command                 | Server                                                             | Page                                    |
| -------- | ----------------------- | ------------------------------------------------------------------ | --------------------------------------- |
| `stub`   | `pnpm e2e`              | Stub servers started by the tests                                  | [stub server](stub-server.md)           |
| `core`   | `pnpm e2e:core`         | magnest-core's Docker image                                        | [against magnest-core](against-core.md) |
| `update` | `pnpm e2e:update [ref]` | Stub server; an older build (default `master`) updated to this one | [update test](update-test.md)           |

The commands build the E2E package first. First time: `pnpm --filter @magnest-ext/e2e e2e:install` (Chromium).

## Fixtures (`fixtures/extension.ts`)

- `context`: a fresh persistent Chromium profile with the extension, per test, so tests never share storage.
- `extensionId`, `openExtensionPage('options.html' | 'popup.html')`.
- `openedPage(context, url)`: waits for a page the extension opens by itself (after install, from the popup).
- `saveFromMenu(page, imageUrl)`: what a click on "Save to Magnest" does: calls the menu's handler in the service
  worker (`magnestE2E.saveImage`, E2E build only) for the page's tab.
- `savePopup(page, before?)`: the frame `save-popup.html` on the page (a new one after `before`), to use like a page.
- `setAllSites(page, allowed)`: whether "all websites" counts as allowed, to test "Get the original" (the E2E build
  has every site).
- `pendingSaves(page)`: how many saves wait in the extension's IndexedDB.
- `connectedTab(context, extensionId, address, url)`: connected to a stub server, with `url` open in a new tab.
- `fixtures/core.ts`: the web session of the admin and `connectToCore(page)` for the `core` suite; collections,
  sections, hiding, and the images in them through the web API (`createCollection`, `hideCollection`, …).

## Rules

- Titles start with the story id: `test('EXT-CONN-1: ...')`.
- Role-based locators and web-first assertions; never fixed waits.
- The popup is tested as a page (`popup.html` in a tab): Playwright cannot click the toolbar button or the
  browser's own menus and prompts, and does not see the popup that `action.openPopup` opens (check it through
  `runtime.getContexts` in the worker). The context menu itself and the toolbar badge need other checks (component
  and integration tests of the code; manual check before a release). The menu's handler is tested through
  `saveFromMenu`.
- The install page (`options.html`) opens in every new profile; close it first when a test expects a new page.

Failure artefacts: `e2e/test-results/` (trace, screenshot), `pnpm --filter @magnest-ext/e2e exec playwright
show-trace <trace.zip>`, report in `e2e/playwright-report/`.

## Screenshots for checking UI by eye

```bash
pnpm --filter @magnest-ext/extension build:e2e
pnpm screenshot options.html <folder>                     # desktop and narrow
pnpm screenshot options.html <folder> --type localhost:1  # fill the first field, press Enter, wait
pnpm screenshot popup.html <folder>
pnpm screenshot options.html <folder> --connected     # connected to a stub server first (settings page)
```

The popup on web pages has no page of its own to open: take screenshots in a throwaway spec with
`saveFromMenu`, `savePopup` and `page.screenshot` (the `ui-testing` skill has an example), and delete it after.

`scripts/screenshot.ts` prints the PNG paths. Compare with the PRD mockups in
`magnest-docs/design/screens/browser-extension/` (`ui-testing` skill).
