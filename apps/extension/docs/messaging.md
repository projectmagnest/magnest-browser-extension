# Messaging

[Back to extension](index.md)

The background service worker owns all state and is the only part that talks to the server. Pages (popup,
settings, later the in-page UI) ask it through one typed interface.

| File                          | Role                                                                                                                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/messaging/protocol.ts`   | `BackgroundApi`: every operation UI code may ask for. `ProtocolMap`: the same as messages                                                                                                       |
| `src/messaging/messaging.ts`  | `backgroundClient` (UI side, `sendMessage`) and `serveBackgroundApi` (background side, `onMessage`), built on [@webext-core/messaging](https://webext-core.aklinker1.io/messaging/installation) |
| `src/background/container.ts` | `createBackgroundApi(deps)`: the real implementation, wiring adapters into core use cases                                                                                                       |
| `src/app/services.ts`         | `ExtensionServices`: `background` plus the browser calls that must run in the page                                                                                                              |

## Adding an operation

1. Add it to `BackgroundApi` and `ProtocolMap` (one argument at most, plain JSON data in and out: no classes,
   `Date`, `Map` or functions, because messages are serialized).
2. Answer it in `serveBackgroundApi` and implement it in `createBackgroundApi` by calling a core use case.
3. Add it to `FakeServices` (`src/test/fake-services.ts`) and a hook in the feature's `api.ts`.
4. Test: the use case (unit), the wiring (`container.test.ts`, integration), the page (component), the flow (E2E).

## Why

- One place for the connection, the server identity check and the queue; the UI cannot bypass them.
- Host permissions and fetches without CORS limits belong to the extension's background context.
- Component tests replace the whole background with `FakeServices`, so they need neither a browser nor a network.
