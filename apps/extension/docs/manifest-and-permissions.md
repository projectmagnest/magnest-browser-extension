# Manifest and permissions

[Back to extension](index.md)

The manifest is written in `wxt.config.ts`. The PRD asks for as few permissions as possible
([permissions](https://github.com/projectmagnest/magnest-prd/blob/main/concept/browser-extension.md#permissions)): it protects users and keeps the store review fast.
`pnpm check:extension` ([quality gates](../../../tooling/docs/quality-gates.md#extension-check)) fails the build when a
permission is not in its allow-list.

## Now

| Key                         | Value                       | Why                                                                                                                                                                                                                        |
| --------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `permissions`               | `storage`, `identity`       | `storage`: keep the connection (and later the queue). `identity`: the sign-in window (`launchWebAuthFlow`) for connecting (EXT-CONN-1); shows no prompt at install                                                         |
| `optional_host_permissions` | `http://*/*`, `https://*/*` | Lets the extension ask at runtime, from the user's click, for the host of each server address (EXT-CONN-1, 2): `http://<host>/*` and `https://<host>/*` in one prompt, all ports. Defined in `src/app/host-permissions.ts` |
| `options_ui.open_in_tab`    | `true`                      | The settings page is the full-page connect page of the mockups                                                                                                                                                             |
| `default_locale`            | `en`                        | Name and description come from `public/_locales`                                                                                                                                                                           |

## Planned, already in the allow-list

| Permission               | For                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `contextMenus`           | "Save to Magnest" on images (EXT-IMG-1)                                                       |
| `activeTab`, `scripting` | Read the image, take the screenshot and show the in-page popup after the click (EXT-IMG-1, 5) |
| `alarms`                 | Retry the queue at least every 5 minutes (EXT-QUEUE-3)                                        |

Add a permission to the allow-list in `tooling/scripts/check-extension.mjs` and to this page in the same change.

## Never in production

- `host_permissions`, declared `content_scripts` (both mean access to sites up front), a relaxed
  `content_security_policy`, `externally_connectable`, code loaded from the network.

## E2E build

`wxt build --mode e2e` (output `.output/chrome-mv3-e2e`) adds `host_permissions` for `*://localhost/*` and
`*://127.0.0.1/*`. Playwright cannot click the browser's permission prompt; with the permission already granted,
`permissions.request` resolves at once without a prompt. Only E2E tests and screenshots use this build.
