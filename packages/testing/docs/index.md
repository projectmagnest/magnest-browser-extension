# Testing (`packages/testing`)

[Back to documentation](../../../docs/index.md)

Shared test code: never imported by production code (rule R10).

Two entries:

- `@magnest-ext/testing/fakes`: fakes of core's ports and fixtures, without DOM or MSW types. Core's unit tests
  import only this, because core is compiled without DOM types.
- `@magnest-ext/testing`: everything of `/fakes` plus the MSW handlers and a real Ed25519 key (adapters,
  background, app tests).

| Export (`/fakes`)                                                                                                                                                                                                                                               | What                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `FakeServerInfoReader`                                                                                                                                                                                                                                          | `ServerInfoReader` answering from a table per origin; records calls                                     |
| `FakeConnectionStore`, `FakePendingSignInStore`                                                                                                                                                                                                                 | Stores in memory (`connection`, `revocations`, `pending` are public)                                    |
| `FakeIdentityProver`, `FakeCrypto`, `fakeSignature`                                                                                                                                                                                                             | Proofs per origin (`{key}`, `{badSignatureFor}`, `'refused'`); deterministic random bytes, real SHA-256 |
| `FakeAppTokenApi`                                                                                                                                                                                                                                               | Records `exchanges`, `revokes`, `whoAmIs`; answers set per test                                         |
| `fakeConnectingWorld({info, proofs})`                                                                                                                                                                                                                           | All of the above wired for the connecting use cases, with `config` and `REDIRECT_URI`                   |
| `fakeSavingWorld({apiVersion})` with `FakeCollectionsApi` (names, limits, save options), `FakeSectionsApi` (pages, `failAfterPages`, `staleCursorOnce`), `FakeImageUploader`, `FakePendingSaveStore`, `FakeSavePreferencesStore`, `FakeImageTools`, `testImage` | The saving use cases wired (default API 1.1.0; `1.5.0` for sections and hidden collections)             |
| `serverInfo()`, `user()`, `connection()`, `SERVER_KEY`, `OTHER_KEY`                                                                                                                                                                                             | Fixtures: a home server with API 1.1.0 and its key; Alex on `nas:8080`                                  |

| Export (root only)                                              | What                                                                                                                                                                                                                                   |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `coreApi(origin)`                                               | MSW handlers typed with `Schemas`: `serverInfo`, `identityProof(key)`, `tokenExchange`, `token(valid, info)`, `collectionNames`, `imageLimits`, `saveOptions`, `sections(collectionId, list, queries)`, `uploadImage(answer, uploads)` |
| `saveOptions()`, `section(collectionId, id, name)`, `gridImage` | Saving answers                                                                                                                                                                                                                         |
| `createServerKeyPair()`                                         | A real Ed25519 key pair with `prove(nonce)`, for MSW and integration tests                                                                                                                                                             |
| `tokenGrant`, `tokenInfo`, `notMagnest`, `problemResponse`      | Answers and handlers                                                                                                                                                                                                                   |

Page-level fakes of the app (`FakeServices`, `renderPage`) live in `apps/extension/src/test/`, because they
depend on the app.

- [Test levels](test-levels.md): what to test where, how, and how to run it
