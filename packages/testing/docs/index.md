# Testing (`packages/testing`)

[Back to documentation](../../../docs/index.md)

Shared test code: never imported by production code (rule R10).

| Export                  | What                                                                          |
| ----------------------- | ----------------------------------------------------------------------------- |
| `FakeServerInfoReader`  | `ServerInfoReader` answering from a table per origin; records calls           |
| `FakeConnectionStore`   | `ConnectionStore` in memory                                                   |
| `coreApi(origin)`       | MSW handlers for magnest-core's API, typed with `Schemas` (`serverInfo(...)`) |
| `notMagnest(origin)`    | MSW handler: something that answers HTML                                      |
| `serverInfo(overrides)` | Fixture: a home server, API 1.0.0                                             |

Page-level fakes of the app (`FakeServices`, `renderPage`) live in `apps/extension/src/test/`, because they
depend on the app.

- [Test levels](test-levels.md): what to test where, how, and how to run it
