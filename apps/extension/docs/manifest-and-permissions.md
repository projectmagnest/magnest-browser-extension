# Manifest and permissions

[Back to extension](index.md)

The manifest is written in `wxt.config.ts`. The PRD asks for as few permissions as possible
([permissions](https://github.com/projectmagnest/magnest-prd/blob/main/concept/browser-extension.md#permissions)): it protects users and keeps the store review fast.
`pnpm check:extension` ([quality gates](../../../tooling/docs/quality-gates.md#extension-check)) fails the build when a
permission is not in its allow-list.

## Now

| Key                         | Value                                                                    | Why                                                                                                                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `permissions`               | `storage`, `identity`                                                    | `storage`: keep the connection (and later the queue). `identity`: the sign-in window (`launchWebAuthFlow`) for connecting (EXT-CONN-1); shows no prompt at install                                                                                  |
| `permissions`               | `contextMenus`                                                           | "Save to Magnest" on images (EXT-IMG-1). No prompt at install                                                                                                                                                                                       |
| `permissions`               | `activeTab`, `scripting`                                                 | After a click on the menu, for that tab only: take the screenshot (`captureVisibleTab`), find the image and read it in the page, place the popup's frame ([in-page UI](in-page-ui.md)). No prompt at install                                        |
| `optional_host_permissions` | `http://*/*`, `https://*/*`                                              | Asked at runtime, from the user's click: the host of each server address (EXT-CONN-1, 2: `http://<host>/*` and `https://<host>/*` in one prompt, all ports, `src/app/host-permissions.ts`), and once all of them for "Get the original" (EXT-IMG-5) |
| `web_accessible_resources`  | `save-popup.html`, for `http://*/*` and `https://*/*`, `use_dynamic_url` | The popup on the page is this page in a frame ([in-page UI](in-page-ui.md)). The dynamic URL changes per session, so pages cannot detect the extension                                                                                              |
| `options_ui.open_in_tab`    | `true`                                                                   | The settings page is the full-page connect page of the mockups                                                                                                                                                                                      |
| `default_locale`            | `en`                                                                     | Name and description come from `public/_locales`                                                                                                                                                                                                    |

## Planned, already in the allow-list

| Permission | For                                                    |
| ---------- | ------------------------------------------------------ |
| `alarms`   | Retry the queue at least every 5 minutes (EXT-QUEUE-3) |

Add a permission to the allow-list in `tooling/scripts/check-extension.mjs` and to this page in the same change.

## Never in production

- `host_permissions`, declared `content_scripts` (both mean access to sites up front), a relaxed
  `content_security_policy`, `externally_connectable`, code loaded from the network.

## Reading images (EXT-IMG-1, 5)

The background reads the image with `fetch(..., {credentials: 'include'})`, like the page did, so images behind a
sign-in or on another site work; if that fails, once more without cookies (public images that allow every site
refuse requests with cookies). Without access to the image's site, a cross-site image fails (CORS) and the
popup offers a screenshot. "Get the original" asks once for `http://*/*` and `https://*/*` (the browser shows "Read
and change all your data on all websites"); with it, the background reads images from every site, as the page could.
The permission can be taken back in the extension's details at any time; the extension then falls back to
screenshots. Nothing is read without the user's click on "Save to Magnest".

## E2E build

`wxt build --mode e2e` (output `.output/chrome-mv3-e2e`) adds `host_permissions: ['<all_urls>']`: Playwright cannot click the browser's permission prompt or the right-click
menu, so `activeTab` is never granted; with the permissions already there, `permissions.request` resolves at once
and `captureVisibleTab` works. The E2E build also exposes `magnestE2E` in the service worker (the menu's handler, and
whether "all websites" counts as allowed). Only E2E tests and screenshots use this build; `check-extension.mjs`
fails a production build that contains `magnestE2E`.
