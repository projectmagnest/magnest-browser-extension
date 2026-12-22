# Architecture overview

[Back to index](index.md)

The browser extension of Magnest ([PRD](https://github.com/projectmagnest/magnest-prd/blob/main/concept/browser-extension.md)): one codebase for Chrome and Edge now,
Firefox and Safari later, Manifest V3, built with [WXT](https://wxt.dev/), React and TypeScript. MIT licensed.

## Packages

A pnpm workspace. Packages export their TypeScript sources (`"exports": "./src/index.ts"`); WXT bundles them, so
there is no build step per package.

```mermaid
flowchart LR
  ext[apps/extension] --> core
  ext --> ui
  ext -- "background/ only" --> adapters
  adapters --> core
  adapters --> api[api-client]
  testing -. tests .-> core
  testing -. tests .-> api
  e2e -. types .-> api
```

| Package               | Responsibility                                                                                                                      | Depends on            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `packages/core`       | The extension's rules and use cases per PRD feature, and the ports they need. No browser API, no network, no React, no npm packages | nothing               |
| `packages/adapters`   | Implementations of core ports: HTTP to magnest-core, `browser.*` APIs, later IndexedDB for the queue                                | core, api-client      |
| `packages/api-client` | magnest-core's OpenAPI description (vendored, pinned) and the typed client generated from it                                        | openapi-fetch         |
| `packages/ui`         | UI kit components on the PRD's design tokens; presentational only, texts come in as props                                           | React                 |
| `packages/testing`    | Fakes of core ports, MSW handlers, fixtures; test code only                                                                         | core, api-client, msw |
| `apps/extension`      | WXT entrypoints, the background composition root, messaging, UI features, texts                                                     | all of the above      |
| `e2e`                 | Playwright against the built extension: stub servers, or magnest-core's Docker image                                                | api-client (types)    |
| `tooling`             | Scripts: extension check, doc links, syncing the core API and tokens, icons                                                         | —                     |

The rules are enforced by dependency-cruiser: [architecture rules](tooling/architecture-rules.md).

## Inside a core feature

Hexagonal layers per feature folder (`connecting`, later `saving-images` and `queue`, named as the PRD features):

| Folder         | Contains                                                                       | May use             |
| -------------- | ------------------------------------------------------------------------------ | ------------------- |
| `domain/`      | Value objects, pure rules (address parsing, combining answers)                 | `shared/`           |
| `ports/`       | Interfaces the use cases need from outside (`ServerInfoReader`, `AppTokenApi`) | `domain/`           |
| `application/` | Use cases (`StartConnecting`, `CheckConnection`): one class, one `run`         | `domain/`, `ports/` |
| `index.ts`     | The feature's public surface                                                   | —                   |

## Runtime parts

```mermaid
flowchart LR
  popup[Toolbar popup] -- messages --> bg[Background service worker]
  options[Settings / connect page] -- messages --> bg
  inpage["Save popup (extension page in a frame on the web page)"] -- messages, port --> bg
  bg -. injects after the click .-> frame[save-frame content script]
  frame -. places .-> inpage
  bg --> server[(Magnest server)]
  bg --> storage[(storage.local, storage.session, IndexedDB)]
  options -. sign-in window .-> server
```

- **The background service worker owns all state and is the only part that talks to the server.** UI code calls it
  through typed messages ([messaging](apps/extension/messaging.md)) and caches answers with TanStack Query.
- Chrome stops the service worker when it is idle, so nothing lives only in memory: everything is in
  `storage.local`, `storage.session` and IndexedDB (images waiting for the user's choice, later the queue), and
  listeners are registered synchronously at start.
- Calls that need the user's click (the permission prompt) and the sign-in window (`launchWebAuthFlow`, which must
  outlive a stopped service worker) run in the UI page itself (`ExtensionServices`). The page shows the server's own
  sign-in page; the background exchanges the code and keeps the token.
- In-page UI (save popup, saved message) is the extension page `save-popup.html` in a frame, placed on the page
  after a right-click by a tiny content script injected then (`activeTab` + `scripting`), never through a content
  script on every page ([in-page UI](apps/extension/in-page-ui.md)).

## Main decisions

| Decision                                           | Reason                                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| WXT + React + TypeScript                           | One codebase for all browsers (PRD); React matches magnest-core's web app, so patterns carry over                             |
| pnpm workspace, plain pnpm scripts                 | Boundaries by package; no Gradle for a TypeScript-only repository                                                             |
| Vendored, pinned core API + generated types        | Builds without the core repository; API updates are explicit ([syncing](packages/api-client/syncing-core-api.md))             |
| Background owns state, UI talks via messages       | One place for the connection, identity check and queue; the UI cannot bypass them                                             |
| Minimal permissions, host access asked per address | Users' privacy and faster store review (PRD); checked on every build ([manifest](apps/extension/manifest-and-permissions.md)) |
| TypeScript 6.0                                     | 7.x is out, but typescript-eslint supports only `<6.1` (same as magnest-core)                                                 |
| WXT auto-imports off (`imports: false`)            | Explicit imports everywhere; see the caveat in [structure](apps/extension/structure.md#wxt-caveats)                           |

## Dependencies on magnest-core

| Needed for                                                           | Core story                | State in core  |
| -------------------------------------------------------------------- | ------------------------- | -------------- |
| Address check                                                        | `GET /api/v1/server/info` | Built          |
| Signing in, access token (EXT-CONN-1, 5)                             | CORE-AUTH-7 (API 1.1.0)   | Built, used    |
| Server identity proof (EXT-CONN-4)                                   | CORE-AUTH-7 (API 1.1.0)   | Built, used    |
| Saving images with an idempotency id, collections, limits, save mode | CORE-IMG, CORE-COL        | Built in parts |
