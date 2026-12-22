# Browser

[Back to adapters](index.md)

## Storage keys

| Area              | Key                  | Owner                         | Contents                                                                                                                                     |
| ----------------- | -------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage.local`   | `connection`         | `BrowserConnectionStore`      | `{version: 1, connection}`: status, addresses, server key, user, server version, hint dismissed, token. Unknown shapes read as not connected |
| `storage.local`   | `pendingRevocations` | `BrowserConnectionStore`      | Tokens still to revoke on the server (token, addresses, key). Invalid entries are dropped                                                    |
| `storage.session` | `pendingSignIn`      | `BrowserPendingSignInStore`   | The sign-in in progress: PKCE verifier, state, address, start time. Kept in memory only, gone when the browser closes                        |
| `storage.local`   | `savePreferences`    | `BrowserSavePreferencesStore` | `{mode, lastCollection: {[serverKey]: collectionId}}`: the last quality, and the last collection per server (EXT-IMG-2, 4)                   |
| `storage.session` | `saveContext:<id>`   | `SavingFlow` (background)     | Per pending save (one key each): tab, page and image address, for "Get the original"; removed with the save                                  |
| `storage.session` | `toolbarNotice`      | `SavingFlow` (background)     | `cannot-save-here` for the toolbar popup, taken once when it opens                                                                           |

- The token is in `storage.local`, which only the extension can read (not web pages, not content scripts in
  pages). It never leaves the background: pages get `ConnectionState`, which has no token.
- Values are validated when read, so a damaged or newer value never reaches core.

Add every new key to this table. Large data (images) goes to IndexedDB, not `storage.local`.

## IndexedDB

Database `magnest`, version 1 (`IndexedDbPendingSaveStore`, given `indexedDB`; tests use `fake-indexeddb`):

| Store          | Key  | Contents                                                                                    |
| -------------- | ---- | ------------------------------------------------------------------------------------------- |
| `pendingSaves` | `id` | `PendingSave` with the image bytes: waits for the user's choice and for the server's answer |

`list()` removes records older than an hour. A new store or index raises `VERSION` and adds an upgrade step; never
change a store in place.

## Images (`OffscreenImageTools`)

`createImageBitmap` and `OffscreenCanvas` in the service worker: `dimensions` (undefined when the bytes do not
decode), `preview` (a PNG data URL at most 288 px, for the popup's 64 px thumbnail at any screen density), `crop`
(PNG of a part of a screenshot).

## Rules

- Pass the API object in (`browser.storage.local`), typed with `Browser` from `@wxt-dev/browser`; tests pass
  `fakeBrowser.storage.local`.
- Avoid naming fields or parameters like WXT helpers (`storage`, `browser`): see
  [WXT caveats](../../../apps/extension/docs/structure.md#wxt-caveats).
