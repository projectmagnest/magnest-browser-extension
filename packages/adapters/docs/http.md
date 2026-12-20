# HTTP

[Back to adapters](index.md)

## Server info (`HttpServerInfoReader`)

Reads `GET /api/v1/server/info` (public in magnest-core, made for apps that connect) at one origin.

| What happens                                                                    | Answer                            |
| ------------------------------------------------------------------------------- | --------------------------------- |
| 200 with `apiVersion`, `serverVersion` and `installationType` (`home`/`public`) | `magnest`, only those fields kept |
| Any response that is not that: other status, HTML, other JSON                   | `not-magnest`                     |
| No response: refused, DNS, TLS error (also self-signed certificates), timeout   | `no-answer`                       |

- Timeout via `AbortSignal.timeout`, given by the use case (2 s).
- "Did a response arrive" is tracked by wrapping `fetch`, because a body that is not JSON makes openapi-fetch throw
  after the response arrived.
- `credentials: 'omit'`: no cookies are sent to an address the user has not confirmed yet.
- A version difference never blocks: `apiVersion` is passed on, and features the server lacks will be turned off
  ([API compatibility](../../../packages/api-client/docs/syncing-core-api.md#compatibility)).
