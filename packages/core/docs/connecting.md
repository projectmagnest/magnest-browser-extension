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
- `hostPermissionPattern(address)`: `*://<host>/*`. Browsers ignore ports in host permissions, so one grant
  covers HTTP, HTTPS and every port of the host.

## Checking an address

`ProbeServer.run(input)` parses the address, then asks `ServerInfoReader` for each candidate origin in order, each
with `ADDRESS_TIMEOUT_MS` (2 s, EXT-CONN-2), and stops at the first Magnest server. `combineAnswers` decides:

| Answers                             | Outcome                                  |
| ----------------------------------- | ---------------------------------------- |
| an origin is Magnest                | `found` (with origin and `ServerInfo`)   |
| none is Magnest, something answered | `not-magnest`                            |
| nothing answered                    | `nothing-answers`                        |
| the input is not an address         | `invalid-address` (nothing is contacted) |

What counts as "Magnest" or "no answer" is decided by the adapter ([HTTP](../../../packages/adapters/docs/http.md)).

## Connection state

`GetConnectionState` reads `ConnectionStore`. Only `not-connected` exists until signing in (CORE-AUTH-7) is built
in magnest-core; `connected` will add server, user and addresses.

## Next steps

Signing in and the token (EXT-CONN-1), several addresses (EXT-CONN-2), the local-address hint (EXT-CONN-3, a pure
rule: private IPs, `.local`, names without a dot), the identity proof (EXT-CONN-4), sign out and change server
(EXT-CONN-5).
