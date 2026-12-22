# Browser

[Back to adapters](index.md)

## Storage keys

| Area              | Key                  | Owner                       | Contents                                                                                                                                     |
| ----------------- | -------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage.local`   | `connection`         | `BrowserConnectionStore`    | `{version: 1, connection}`: status, addresses, server key, user, server version, hint dismissed, token. Unknown shapes read as not connected |
| `storage.local`   | `pendingRevocations` | `BrowserConnectionStore`    | Tokens still to revoke on the server (token, addresses, key). Invalid entries are dropped                                                    |
| `storage.session` | `pendingSignIn`      | `BrowserPendingSignInStore` | The sign-in in progress: PKCE verifier, state, address, start time. Kept in memory only, gone when the browser closes                        |

- The token is in `storage.local`, which only the extension can read (not web pages, not content scripts in
  pages). It never leaves the background: pages get `ConnectionState`, which has no token.
- Values are validated when read, so a damaged or newer value never reaches core.

Add every new key to this table. Large data (queued images) goes to IndexedDB, not `storage.local`.

## Rules

- Pass the API object in (`browser.storage.local`), typed with `Browser` from `@wxt-dev/browser`; tests pass
  `fakeBrowser.storage.local`.
- Avoid naming fields or parameters like WXT helpers (`storage`, `browser`): see
  [WXT caveats](../../../apps/extension/docs/structure.md#wxt-caveats).
