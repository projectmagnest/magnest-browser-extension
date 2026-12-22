# Adapters (`packages/adapters`)

[Back to documentation](../../../docs/index.md)

Status: **walking slice**. Implementations of core ports for the browser and for magnest-core's API. Only the
background composition root (`apps/extension/src/background/container.ts`) creates them (rule R7).

| Adapter                  | Port               | Page                  |
| ------------------------ | ------------------ | --------------------- |
| `HttpServerInfoReader`   | `ServerInfoReader` | [HTTP](http.md)       |
| `BrowserConnectionStore` | `ConnectionStore`  | [browser](browser.md) |

## Rules

- Browser APIs and `fetch` are passed in through the constructor (`browser.storage.local`, a fetch function), so
  integration tests use `@webext-core/fake-browser` and MSW instead of mocks.
- Every call to the server goes through `@magnest-ext/api-client`; never hand-written URLs or DTO types.
- Adapters never throw for expected failures; they translate them into the port's result types.

## Tests

Integration tests next to the code: `src/http/server-info-reader.test.ts` (MSW), `src/browser/connection-store.test.ts`
(fake browser). See [test levels](../../../packages/testing/docs/test-levels.md).
