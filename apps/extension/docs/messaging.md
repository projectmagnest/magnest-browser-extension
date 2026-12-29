# Messaging

[Back to extension](index.md)

The background service worker owns all state and is the only part that talks to the server. Pages (popup,
settings, later the in-page UI) ask it through one typed interface.

| File                          | Role                                                                                                                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/messaging/protocol.ts`   | `BackgroundApi`: every operation UI code may ask for. `ProtocolMap`: the same as messages                                                                                                       |
| `src/messaging/messaging.ts`  | `backgroundClient` (UI side, `sendMessage`) and `serveBackgroundApi` (background side, `onMessage`), built on [@webext-core/messaging](https://webext-core.aklinker1.io/messaging/installation) |
| `src/background/container.ts` | `createBackground(deps)`: `api` (the real implementation, wiring adapters into core use cases) and `retryRevocations` (run at each worker start)                                                |
| `src/app/services.ts`         | `ExtensionServices`: `background` plus the browser calls that must run in the page                                                                                                              |

## Adding an operation

1. Add it to `BackgroundApi` and `ProtocolMap` (one argument at most, plain JSON data in and out: no classes,
   `Date`, `Map` or functions, because messages are serialized).
2. Answer it in `serveBackgroundApi` and implement it in `createBackground` by calling a core use case.
3. Add it to `FakeServices` (`src/test/fake-services.ts`) and a hook in the feature's `api.ts`.
4. Test: the use case (unit), the wiring (`container.test.ts`, integration), the page (component), the flow (E2E).

## Operations

| Operation                                                                 | Use case                                        | Used by                       |
| ------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------- |
| `getConnectionState`                                                      | `GetConnectionState` (stored state, no network) | settings, popup (first paint) |
| `checkConnection`                                                         | `CheckConnection`                               | settings, popup               |
| `startConnect(address)`, `startSignInAgain`                               | `StartConnecting`, `StartSigningInAgain`        | connect page, account section |
| `finishConnect(result)`                                                   | `FinishConnecting`                              | after the sign-in window      |
| `addAddress`, `removeAddress`, `moveAddress`, `dismissLocalHint`          | `manage-addresses.ts`                           | settings                      |
| `signOut`, `changeServer({confirmed})`                                    | `SignOut`, `ChangeServer`                       | settings                      |
| `getSave(id)`                                                             | `GetSave`                                       | save popup                    |
| `saveImage({id, choice, mode, section?})`, `resendSave({id, duplicates})` | `SaveImage`                                     | save popup, message           |
| `getSections({saveId, collectionId})`                                     | `ListSections`                                  | save popup (section choice)   |
| `cancelSave(id)`                                                          | `CancelSave`                                    | save popup                    |
| `getOriginal(id)`, `allowOriginal(id)`                                    | `SavingFlow` (permission window, read again)    | save popup, permission window |
| `takeToolbarNotice`                                                       | `SavingFlow` (`storage.session`)                | toolbar popup                 |

Besides messages, the save popup keeps a port named `magnest-save:<id>` (`SAVE_PORT_PREFIX`) open to the background:
when it closes, the save is cancelled ([in-page UI](in-page-ui.md)).

## The sign-in window

`launchWebAuthFlow` runs in the page (`ExtensionServices.launchSignInWindow`), not in the background: the service
worker may stop while the user signs in, and the page stays open. The background keeps the flow's secrets in
`storage.session` between `startConnect` and `finishConnect`. Any error of the window (closed, page did not load) is
reported as `closed` and shown as "Connecting was cancelled". The redirect URI is
`browser.identity.getRedirectURL()` (`https://<extension id>.chromiumapp.org/`).

## Why

- One place for the connection, the server identity check and the queue; the UI cannot bypass them.
- Host permissions and fetches without CORS limits belong to the extension's background context.
- Component tests replace the whole background with `FakeServices`, so they need neither a browser nor a network.
