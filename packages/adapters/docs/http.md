# HTTP

[Back to adapters](index.md)

## Server info (`HttpServerInfoReader`)

Reads `GET /api/v1/server/info` (public in magnest-core, made for apps that connect) at one origin.

| What happens                                                                    | Answer                                                                   |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 200 with `apiVersion`, `serverVersion` and `installationType` (`home`/`public`) | `magnest`, with `setupOpen`, `httpsRequired` and `identity` when present |
| Any response that is not that: other status, HTML, other JSON                   | `not-magnest`                                                            |
| No response: refused, DNS, TLS error (also self-signed certificates), timeout   | `no-answer`                                                              |

- Timeout via `AbortSignal.timeout`, given by the use case (2 s).
- "Did a response arrive" is tracked by wrapping `fetch`, because a body that is not JSON makes openapi-fetch throw
  after the response arrived.
- `credentials: 'omit'` on every request (`trackedClient`): the extension never uses the web app's cookies.
- A version difference never blocks: `apiVersion` is passed on, and features the server lacks will be turned off
  ([API compatibility](../../../packages/api-client/docs/syncing-core-api.md#compatibility)).

## Identity proof (`HttpIdentityProver`)

`POST /api/v1/server/identity-proof {nonce}` → `signature` with the key, `refused` (any other answer, such as 404 on
an old server or HTML), or `no-answer` (no response, timeout, 5xx of a restarting server or proxy, and 429: core
limits proofs to 60 a minute).

## App token (`HttpAppTokenApi`)

| Call       | Request                                                                    | Answers                                                                                                                |
| ---------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `exchange` | `POST /api/v1/auth/token` with the code, redirect URI, client id, verifier | `TokenGrant` (token, user, server key, API version), or `code-invalid`, `too-many-attempts`, `https-required`, `other` |
| `whoAmI`   | `GET /api/v1/auth/token` with `Authorization: Bearer`                      | the user, `token-invalid` (401), or `no-answer`                                                                        |
| `revoke`   | `DELETE /api/v1/auth/token`                                                | `revoked` (204, and 401: already ended) or `no-answer`                                                                 |

Timeout `TOKEN_TIMEOUT_MS` (10 s). Problem codes are read from core's problem JSON (`problemCode`). The grant and
the user are checked at runtime (token, key, user fields); an answer without them is `failed`.

## Crypto (`WebCryptoCrypto`)

`randomBytes` (`crypto.getRandomValues`), `sha256` and `verifyEd25519` (`crypto.subtle`, Ed25519 is in Chrome 137+
and Edge). Tested with RFC 7636's PKCE vector and real Ed25519 keys.

## Saving images (`HttpSavingApi`)

| Call               | Request                                                                                                                  | Answers                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `collectionNames`  | `GET /api/v1/collection-names`                                                                                           | names, `token-invalid`, `no-answer`                                                                                  |
| `createCollection` | `POST /api/v1/collections {name}`                                                                                        | id, `empty`/`too-long`/`reserved`/`taken`, `token-invalid`, `no-answer`, `failed`                                    |
| `limits`           | `GET /api/v1/images/limits` (servers below API 1.2.0)                                                                    | `maxFileSize`, `maxPixels`, `token-invalid`, `no-answer`                                                             |
| `readOptions`      | `GET /api/v1/images/save-options` (API 1.2.0)                                                                            | limits, `compression {maxSide, quality}`, `originalsAllowed`; problems as above                                      |
| `listSections`     | `GET /api/v1/collections/{id}/sections?limit=100&after` (API 1.5.0), one page                                            | `{id, name, collectionId}` newest first + `next` cursor; `collection-not-found`, `cursor-invalid`, problems as above |
| `upload`           | `POST /api/v1/images?mode&collectionId&sectionId&duplicates&fileName&sourceUrl&screenshot`, raw bytes, `Idempotency-Key` | `saved {itemId, storedAs?}` (201), `duplicate {itemId}` (200), or a problem                                          |

Upload problems: 401 `token-invalid`; `storage.disk-full` → `disk-full`; `storage.image-too-large`,
`-too-many-pixels` → `too-large`; `unsupported`, HEIC → `unsupported`; `unreadable`; `content.collection-not-found`;
`content.section-not-found` → `section-not-found`; 503 `updates.update-in-progress` → `updating`;
`upload-in-progress` (409, the same key still running) → `in-progress`; no answer → `no-answer`; anything else →
`failed`. The body is sent as `application/octet-stream` (openapi-fetch's `bodySerializer` passes the bytes on).
`storedAs` (API 1.2.0) is kept only when it is `original` or `compressed`; the web app's `lastSaveMode` and the disk
state of the save options are not used (the extension keeps its own last choice). A section entry without a string
`id`, `name` or `collectionId` makes the page `failed`; an empty `nextCursor` counts as the last page. A
duplicate keeps `duplicateOf.collectionId` (API 1.5.0, only for images hidden from the library). Timeouts: 10 s for the small calls, `UPLOAD_TIMEOUT_MS` (120 s) for uploads.
