# Connecting

[Back to core](index.md)

PRD: [connecting to a server](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/connecting.md). Files: `src/connecting/`.

## Server address

`parseServerAddress(input)` (EXT-CONN-1):

| Input                                                             | Result                                                |
| ----------------------------------------------------------------- | ----------------------------------------------------- |
| `192.168.1.20:8080`, `nas.local`, `magnest.example`, `[::1]:8080` | Address without scheme: try HTTPS, then HTTP          |
| `https://photos.example`, `http://nas:8080`                       | Only the typed scheme                                 |
| Surrounding spaces, trailing `/`, upper case host                 | Removed / lower-cased (`text` is the normalized form) |
| empty                                                             | `empty`                                               |
| `ftp://nas`                                                       | `unsupported-scheme`                                  |
| a path, query, fragment, user name, spaces, port above 65535      | `invalid`                                             |

- `candidateOrigins(address)`: the origins to try, in order.
- `hostPermissionOrigins(address)`: `http://<host>/*` and `https://<host>/*`, asked in one prompt. Browsers
  ignore ports in host permissions, so the grant covers every port. Not `*://<host>/*`: Chrome grants only origins
  that one manifest pattern contains, and the manifest has `http://*/*` and `https://*/*` separately, so it refuses
  `*://` at once without a prompt (`apps/extension/src/app/host-permissions.test.ts` guards this).

## Checking an address

`ProbeServer.run(input)` parses the address, then asks `ServerInfoReader` for each candidate origin in order, each
with `ADDRESS_TIMEOUT_MS` (2 s, EXT-CONN-2), and stops at the first Magnest server. `combineAnswers` decides:

| Answers                             | Outcome                                                 |
| ----------------------------------- | ------------------------------------------------------- |
| an origin is Magnest                | `found` (with the parsed address, origin, `ServerInfo`) |
| none is Magnest, something answered | `not-magnest`                                           |
| nothing answered                    | `nothing-answers`                                       |
| the input is not an address         | `invalid-address` (nothing is contacted)                |

What counts as "Magnest" or "no answer" is decided by the adapter ([HTTP](../../../packages/adapters/docs/http.md)).
`ServerInfo` carries `setupOpen`, `httpsRequired` and the `identity` key (core API 1.1.0); older servers miss them.

## Minimum server

`MIN_API_VERSION` is `1.1.0`: the first API with the connect flow and the identity proof. A server with an older
`apiVersion`, or without `identity`, is "too old" (`isApiSupported`). This is the one place where a version blocks:
without the flow the extension cannot connect at all.

## Connecting (EXT-CONN-1)

The OAuth 2.0 authorization code flow with PKCE (RFC 7636), as magnest-core's "Connect an app" page offers it
(CORE-AUTH-7). The extension never sees the password.

1. `StartConnecting.run(input)` (background): probe the address, then stop with an outcome the page shows
   before any sign-in page:
   `setup-open` → `https-required` (with `https://<host>`) → `too-old`. Otherwise create the PKCE verifier (32 random
   bytes, base64url) and its S256 challenge, a random `state`, and save a `PendingSignIn` (mode `new`, address,
   origin, verifier, state, start time) in `PendingSignInStore`. Answer `sign-in` with `authorizeUrl()`:
   `<origin>/connect?response_type=code&client_id=magnest-browser-extension&redirect_uri&code_challenge&code_challenge_method=S256&scope=collections:read images:write&state&platform=chrome|edge`.
2. The page opens that URL in the browser's sign-in window (`launchWebAuthFlow`, see
   [messaging](../../../apps/extension/docs/messaging.md)) and passes its result back.
3. `FinishConnecting.run(result)`: take (and remove) the pending sign-in; older than `SIGN_IN_TIMEOUT_MS`
   (10 min) is `expired`. `parseRedirect` checks the redirect URI and the `state`: `error=access_denied` or a closed
   window is `cancelled`, anything else wrong is `failed`. Exchange the code with the verifier (`AppTokenApi`).
4. The token answer names the server's identity key. Before anything is stored the server must prove it owns that
   key ([identity](#identity-ext-conn-4)). Then the `Connection` is saved: `connected`, the address list, the key,
   the user, the server version, the token.

`FinishOutcome`: `connected` (with the new state), `cancelled`, `failed`, `expired`, `other-server`,
`https-required`. On a failure after the exchange, the new token is revoked (best effort) so no device stays behind
in Settings › Devices. That revoke goes to the origin that has just issued the token, before it proved the key: the
one place where a token goes to an unproven origin, on purpose, since that server already has it.

Not guarded on purpose: a second settings tab finishing a sign-in while already connected replaces the stored
connection (mode `new`). The flow is only reachable from the connect page, which is shown while not connected.

The HTTPS address suggested for a public server (`https-required`) is `https://<host>` without the typed port: a
public server is reached through a reverse proxy on 443.

## Identity (EXT-CONN-4)

- The key is pinned from the token answer (`serverKey`, Ed25519, base64url) at connect time.
- `ResolveServer.prove(origin)` sends 32 random bytes (`NONCE_BYTES`) as a nonce to the identity-proof endpoint and
  verifies the signature over `proofMessage(nonce)` = `"magnest-identity-v1\n" + nonce` with the pinned key
  (`Crypto.verifyEd25519`). `proven`, `other-server` (another key, or a wrong signature), or `no-answer`.
- A proven origin is remembered in memory for the life of the service worker. It is forgotten when it stops
  answering, and whenever its `server/info` no longer names the pinned key (or is not Magnest): then it must prove
  itself again before the token goes there.
  The worker restarts often, so a fresh proof is cheap and frequent; core allows 60 proofs a minute.
- An address whose server does not prove the key is never used: no token is sent to it.
- Signing in again on a different Magnest server is refused (`other-server`); a different server needs "Change
  server".
- When another server answers at **every** address (the admin had to create a new identity), `CheckConnection`
  signs the extension out locally and drops the token without sending it. "Sign in again" then says it is a
  different server, so the user connects again with "Change server". One address still unknown (no answer) keeps
  the connection.

## Several addresses (EXT-CONN-2)

`Connection.addresses` is the ordered list. `ResolveServer`:

- `first()`: the first address, in list order, whose server answers and proves the key, each address with the 2 s
  timeout (`ADDRESS_TIMEOUT_MS`). Origins that report `httpsRequired` over HTTP are skipped.
- `all()`: every address with an `AddressStatus` — `in-use` (the first working), `answers`, `no-answer`,
  `other-server`, `not-magnest` — and whether it is local.

Rules in `domain/address-list.ts`: `addAddress` refuses a duplicate (`duplicate`), `removeAddress` refuses the last
one (`last-address`), `moveAddress` moves one step up or down. Use cases in `manage-addresses.ts`:

| Use case           | Does                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AddAddress`       | Parse, refuse duplicates, then check the address: kept if it proves the key or does not answer now (a work address checked at home); refused if `not-magnest` or `other-server`. No sign-in again |
| `RemoveAddress`    | Remove, never the last                                                                                                                                                                            |
| `MoveAddress`      | Change the order                                                                                                                                                                                  |
| `DismissLocalHint` | Hide the hint for good (`localHintDismissed`)                                                                                                                                                     |

## Local-address hint (EXT-CONN-3)

`isLocalAddress(address)`: private and link-local IPv4 (10/8, 172.16/12, 192.168/16, 169.254/16), 127/8, `::1`,
fc00::/7, fe80::/10, `.local`, and names without a dot. `showsLocalHint(addresses, dismissed)`: every address is
local and the user has not dismissed it. Shown on "You are connected" and in the settings.

## Connection state and checks

`Connection` (stored) → `ConnectionState` (what pages get, without the token): `not-connected`, `connected` or
`signed-out`, each connected one with addresses, user, server version and `localHint`.

`CheckConnection.run()` (opening the settings or the popup, EXT-CONN-2, QUEUE-1/5): finds the address in use and the
status of each, asks the server who the token belongs to (`GET /auth/token`), refreshes the user's name, and turns a
`token-invalid` answer (signed out in the web app, or 90 days unused) into `signed-out`. Answers the state, the checks,
the address in use and the library URL.

## Sign out and change server (EXT-CONN-5)

- `SignOut`: the connection becomes `signed-out` without its token; addresses and key are kept. The token is revoked
  on the server (`DELETE /auth/token`) at the first proven address.
- `ChangeServer({confirmed})`: when images wait in the queue (`QueueInfo.count()`) and the user has not confirmed,
  answers `needs-confirmation` with the count. Otherwise revokes the token and forgets the connection.
- `StartSigningInAgain` starts the code flow (mode `again`) at the first working address. `FinishConnecting` then
  requires the same key, and keeps the address list.
- When the revocation does not succeed (no address answers, no answer, a server error), the token is kept in
  `pendingRevocations` and `RetryRevocations` tries again each time the service worker starts (no `alarms`
  permission needed). Done only when the server ended it now or answers 401 (already ended).

## Concurrent changes

Use cases that wait for the network (`AddAddress`, `CheckConnection`) load the stored connection again just before
saving and apply their change to that, so an action taken meanwhile (sign out, remove, move, change server) is kept.
In the pages, a check that started before an action does not overwrite the state the action set
(`useConnectionCheck`), and both address forms ignore a second submit while the permission prompt is open.

Not yet: asking before switching to a different user on the same server (needs the queue, EXT-QUEUE).
