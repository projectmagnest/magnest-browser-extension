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

## Icons

The browser's icon for the extension (toolbar button, right-click menu entry, extensions page and menu) is the
Magnest mark in its own violet `#5234C4`, on a transparent background, without a tile
([ui-kit.md, Logo](https://github.com/projectmagnest/magnest-prd/blob/main/design/ui-kit.md#logo)).

- Source: `assets/icon.svg`, the path copied unchanged from the PRD's `design/logo/magnest-logo.svg` (the page logo
  in `packages/ui` holds the same path; `src/app/icons.test.ts` checks both are equal). The PRD's viewBox already
  fits the mark (it covers 276 × 286 of 290 × 290), so the mark fills the icon at every size, also 16 and 32 px.
- **The bird is white, not see-through.** In the PRD file the magpie is cut out of the hexagon, so a dark toolbar
  or menu (dark mode, dark themes) shows through it: the bird disappears and the violet has only about 1.4–1.9:1
  contrast there. `icon.svg` fills the cut-out white (a white layer clipped to the mark's outer outline, under the
  violet path). On a light toolbar this looks exactly like the PRD file; on a dark one the white bird keeps the icon
  recognisable even at 16 px. It needs no code and no permission and works in every place the browser shows the
  icon, also with custom colour themes. Chosen over switching icons by theme (`action.setIcon` after a
  `matchMedia` check, which needs the `offscreen` permission and changes only the toolbar button) and over a white
  keyline (makes the mark smaller at 16 px).
- PNGs: `public/icon/16.png`, `32.png`, `48.png`, `128.png`, made only by `tooling/scripts/make-icons.sh`
  (rsvg-convert) and committed. WXT finds them and writes `icons` into the manifest; the action has no icon of its
  own, so the browser uses these. `contextMenus` items set no icon: the browser shows the extension's icon there.
  `pnpm check:extension` checks that the built packages carry exactly these four files.
- After changing the icon, reload the extension on the browser's extensions page; Chrome and Edge may keep the old
  toolbar icon until the extension is reloaded (or the browser restarted).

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
