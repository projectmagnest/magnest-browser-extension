---
name: ui-testing
description: How to test the extension's UI end to end and how Claude verifies a UI change itself - Playwright with the built extension in Chromium (stub-server suite and the suite against magnest-core's Docker image), fixtures, story-id titles, limits (no toolbar or context-menu clicks), and the screenshot workflow compared with the PRD mockups. Use when writing or fixing E2E tests, and before reporting any visible change as done.
---

# UI testing

Reference: `e2e/docs/index.md`, `e2e/docs/stub-server.md`, `e2e/docs/against-core.md`. Component tests: `testing`
skill.

## E2E tests (Playwright)

- Specs: `e2e/specs/stub/<feature>.spec.ts` (always) and `e2e/specs/core/<feature>.spec.ts` (when magnest-core has
  what the story needs). Titles start with the story id: `test('EXT-CONN-1: ...')`.
- Import `test`, `expect`, `openedPage` from `e2e/fixtures/extension.ts`. Each test has a fresh profile with the
  E2E build (host access to localhost already granted, so no permission prompt appears).
- `openExtensionPage('options.html' | 'popup.html')`; pages the extension opens itself: `openedPage(context, url)`
  or `context.waitForEvent('page', ...)`. The settings page opens after every install: close it first when a test
  expects a new one.
- Servers: `startMagnestStub()`, `startOtherServer()`, `freePort()` from `e2e/stub/stub-server.ts`; extend the stub
  with typed answers (`Schemas[...]`) as stories need, and close servers at the end of the test.
- Role-based locators, web-first assertions (`await expect(locator).toBeVisible()`), `expect.poll` for state
  outside the page. Never `waitForTimeout` in tests.
- Connecting: the sign-in window of `launchWebAuthFlow` is a normal page in Playwright. Use `startConnecting` /
  `connectToStub` from `fixtures/extension.ts`; wait for a non-extension page, then `waitForURL` on the server's
  host (core's `/connect` first goes to its sign-in page). The core suite signs in on core's own pages.
- Playwright cannot click the toolbar button, the context menu or browser prompts: test the popup as a page, and
  the code behind menus and badges with component or integration tests. Name such gaps in the report.
- Saving images: `saveFromMenu(page, imageUrl)` calls the menu's handler in the service worker (E2E build only),
  `savePopup(page, before?)` returns the popup's frame on the page (pass the previous one after a second click),
  `setAllSites(page, false)` makes "Get the original" appear, `pendingSaves(page)` counts stored saves. Test pages
  and images: `startWebsite()` (`e2e/stub/website.ts`); the stub server records `uploads` and `items`. The toolbar
  popup opened by `action.openPopup` is not a Playwright page: check it with `runtime.getContexts` in the worker.
- The `core` suite runs with one worker on one server: create the admin (`webSession()` from `fixtures/core.ts`)
  in `beforeAll` of every core spec.

Run:

```bash
pnpm e2e                                   # build:e2e + stub suite
pnpm e2e:core                              # build:e2e + magnest-core image (Docker), cleaned up afterwards
MAGNEST_E2E_CORE_URL=http://localhost:8080 pnpm e2e:core   # against a running core
pnpm e2e:update [ref]                      # older build (default master) → this one, same profile (update-test.md)
pnpm --filter @magnest-ext/e2e exec playwright test --project stub -g "EXT-CONN-1"   # after build:e2e
```

Failure artefacts: `e2e/test-results/` (trace, screenshot); `pnpm --filter @magnest-ext/e2e exec playwright
show-trace <trace.zip>`. Core suite left containers? `docker ps --filter name=magnest-ext-e2e`, then
`docker compose -f e2e/core/compose.yaml down -v`.

## Verifying a UI change yourself (before saying "done")

Tests do not show whether a page looks right. For any visible change:

1. Build: `pnpm --filter @magnest-ext/extension build:e2e`.
2. Screenshots into the scratchpad:
   ```bash
   pnpm screenshot options.html <scratchpad>/shots                 # desktop 1280 and narrow 420
   pnpm screenshot options.html <scratchpad>/shots --type localhost:1   # a state after typing + Enter
   pnpm screenshot popup.html <scratchpad>/shots
   pnpm screenshot options.html <scratchpad>/shots --connected     # connected to a stub first (settings, popup)
   ```
   For flows the script cannot reach (an error after connecting, "You are connected", the save popup on a web
   page: `saveFromMenu` + `savePopup` + `page.screenshot`), write a throwaway spec
   `e2e/specs/stub/zz-shot.spec.ts` that calls `page.screenshot({ path: '<scratchpad>/...' })`, run it by path
   (`pnpm --filter @magnest-ext/e2e exec playwright test specs/stub/zz-shot.spec.ts`) and delete it. Scripts in
   the scratchpad itself cannot import `@playwright/test`. Mockups: screenshot them with `chromium.launch()` from a
   temporary `.mjs` inside `e2e/` (deleted afterwards).
3. Open the PNGs with the Read tool and compare with the PRD mockup of that screen
   (`../magnest-docs/design/screens/browser-extension/<screen>.html`; screenshot it with Playwright if needed):
   layout, spacing, colours, texts, states, focus.
4. Report what was checked, the screenshot paths, and every difference from the mockup (fixed, or documented as a
   deliberate deviation in the module docs).

## Keep in sync

When E2E tooling or conventions change, update this skill and `e2e/docs/` together.
