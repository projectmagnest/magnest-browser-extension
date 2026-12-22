# Stub server

[Back to e2e](index.md)

`stub/stub-server.ts` starts small Node HTTP servers on free ports of `127.0.0.1`, reached as `localhost:<port>`:

| Function                                 | Answers                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `startMagnestStub({ info, port, user })` | A Magnest server with API 1.1.0 and its own Ed25519 key: server info (overrides in `info`), the identity proof, a `/connect` page with "Connect" and "Cancel" links (core's page without signing in), the token exchange with PKCE S256, `GET`/`DELETE /api/v1/auth/token`, a library page at `/`. `validTokens` (clear it to sign out on the server) and `revokedTokens` |
| `startMagnestStub` (saving)              | `GET /collection-names` and `POST /collections` (`collections`, newest first; reserved and taken names refused), `GET /images/limits` (`limits`, change it), `POST /images` with idempotency (the first answer per key is repeated, except "Save anyway"), duplicates by identical bytes, unknown collection. `uploads` (every request) and `items` (saved images)        |
| `startWebsite()` (`stub/website.ts`)     | An article page on one port with a same-site PNG and an SVG; an image host on another port with a PNG without CORS and a hotlink-protected PNG (`protect`); `/strict` with a strict CSP. `IMAGES` are the real PNGs (`stub/png.ts`)                                                                                                                                       |
| `startOtherServer()`                     | HTML for everything (a router page)                                                                                                                                                                                                                                                                                                                                       |
| `freePort()`                             | A port where nothing listens                                                                                                                                                                                                                                                                                                                                              |

- Over plain HTTP only, so every check also proves the HTTPS-then-HTTP fallback.
- Two stubs are two different Magnest servers (each has its own key): use that for EXT-CONN-4. `port` puts a new
  stub at the address of a closed one.
- `fixtures/extension.ts`: `startConnecting(page, address)` returns the sign-in window; `connectToStub(page,
address)` clicks Connect there and waits for "You are connected".
- The sign-in window is a normal page in Playwright; navigating to the redirect URI ends `launchWebAuthFlow`.
- Answers are typed with the vendored API schemas: a change in magnest-core's API breaks the type check here.
- Add endpoints as the stories need them; keep them as simple as the real behaviour allows, and cover the real
  behaviour in the `core` suite where core supports it.
