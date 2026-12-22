# Adapters (`packages/adapters`)

[Back to documentation](../../../docs/index.md)

Status: connecting and saving images. Implementations of core ports for the browser and for magnest-core's API. Only the
background composition root (`apps/extension/src/background/container.ts`) creates them (rule R7).

| Adapter                       | Port                                                   | Page                                             |
| ----------------------------- | ------------------------------------------------------ | ------------------------------------------------ |
| `HttpServerInfoReader`        | `ServerInfoReader`                                     | [HTTP](http.md)                                  |
| `BrowserConnectionStore`      | `ConnectionStore`                                      | [browser](browser.md)                            |
| `HttpSavingApi`               | `CollectionsApi`, `ImageLimitsReader`, `ImageUploader` | [HTTP](http.md#saving-images-httpsavingapi)      |
| `IndexedDbPendingSaveStore`   | `PendingSaveStore`                                     | [browser](browser.md#indexeddb)                  |
| `BrowserSavePreferencesStore` | `SavePreferencesStore`                                 | [browser](browser.md)                            |
| `OffscreenImageTools`         | `ImageTools`                                           | [browser](browser.md#images-offscreenimagetools) |

## Rules

- Browser APIs and `fetch` are passed in through the constructor (`browser.storage.local`, a fetch function), so
  integration tests use `@webext-core/fake-browser` and MSW instead of mocks.
- Every call to the server goes through `@magnest-ext/api-client`; never hand-written URLs or DTO types.
- Adapters never throw for expected failures; they translate them into the port's result types.

## Tests

Integration tests next to the code: `src/http/*.test.ts` (MSW), `src/browser/*.test.ts` (fake browser,
`fake-indexeddb`). `OffscreenImageTools` needs a real browser (`createImageBitmap`, `OffscreenCanvas`): the E2E
suites test it. See [test levels](../../../packages/testing/docs/test-levels.md).
