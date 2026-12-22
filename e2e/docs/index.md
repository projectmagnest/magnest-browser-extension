# E2E tests (`e2e`)

[Back to documentation](../../docs/index.md)

Playwright loads the E2E build of the extension (`apps/extension/.output/chrome-mv3-e2e`, see
[manifest](../../apps/extension/docs/manifest-and-permissions.md#e2e-build)) into Chromium and drives its pages.

| Suite  | Command         | Server                            | Page                                    |
| ------ | --------------- | --------------------------------- | --------------------------------------- |
| `stub` | `pnpm e2e`      | Stub servers started by the tests | [stub server](stub-server.md)           |
| `core` | `pnpm e2e:core` | magnest-core's Docker image       | [against magnest-core](against-core.md) |

Both commands build the E2E package first. First time: `pnpm --filter @magnest-ext/e2e e2e:install` (Chromium).

## Fixtures (`fixtures/extension.ts`)

- `context`: a fresh persistent Chromium profile with the extension, per test, so tests never share storage.
- `extensionId`, `openExtensionPage('options.html' | 'popup.html')`.
- `openedPage(context, url)`: waits for a page the extension opens by itself (after install, from the popup).

## Rules

- Titles start with the story id: `test('EXT-CONN-1: ...')`.
- Role-based locators and web-first assertions; never fixed waits.
- The popup is tested as a page (`popup.html` in a tab): Playwright cannot click the toolbar button or the
  browser's own menus and prompts. The context menu and toolbar badge need other checks (component tests of the
  code that sets them; manual check before a release).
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

`scripts/screenshot.ts` prints the PNG paths. Compare with the PRD mockups in
`magnest-docs/design/screens/browser-extension/` (`ui-testing` skill).
