# Stub server

[Back to e2e](index.md)

`stub/stub-server.ts` starts small Node HTTP servers on free ports of `127.0.0.1`, reached as `localhost:<port>`:

| Function                           | Answers                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `startMagnestStub({ serverInfo })` | `GET /api/v1/server/info` with a `Schemas['ServerInfo']`; 404 problem JSON for anything else |
| `startOtherServer()`               | HTML for everything (a router page)                                                          |
| `freePort()`                       | A port where nothing listens                                                                 |

- Over plain HTTP only, so every check also proves the HTTPS-then-HTTP fallback.
- Answers are typed with the vendored API schemas: a change in magnest-core's API breaks the type check here.
- Add endpoints as the stories need them; keep them as simple as the real behaviour allows, and cover the real
  behaviour in the `core` suite where core supports it.
