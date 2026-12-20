# Browser

[Back to adapters](index.md)

## Storage keys (`storage.local`)

| Key          | Owner                    | Contents                                                                              |
| ------------ | ------------------------ | ------------------------------------------------------------------------------------- |
| `connection` | `BrowserConnectionStore` | `ConnectionState`. Unknown shapes (e.g. from a newer version) read as `not-connected` |

Add every new key to this table. Large data (queued images) goes to IndexedDB, not `storage.local`.

## Rules

- Pass the API object in (`browser.storage.local`), typed with `Browser` from `@wxt-dev/browser`; tests pass
  `fakeBrowser.storage.local`.
- Avoid naming fields or parameters like WXT helpers (`storage`, `browser`): see
  [WXT caveats](../../../apps/extension/docs/structure.md#wxt-caveats).
