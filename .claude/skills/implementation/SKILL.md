---
name: implementation
description: Step-by-step workflow for implementing a PRD user story (EXT-CONN-N, EXT-IMG-N, EXT-QUEUE-N) or any behaviour in magnest-browser-extension - read the story and mockups, check magnest-core's API, core domain and use case, ports, adapters, background wiring, messaging, UI, permissions, texts, tests and docs. Use whenever adding or changing extension behaviour.
---

# Implementation

Before writing code, read: the PRD story (https://github.com/projectmagnest/magnest-prd,
`features/browser-extension/*.md`; local clone usually `../magnest-docs`), its mockups
(`design/screens/browser-extension/*.html`), the concept note `concept/browser-extension.md`, the owning package's
`docs/index.md`, and the `code-organization` skill.

## Workflow

1. **Clarify the story.** List its acceptance criteria; each becomes at least one test (`testing` skill). Ask the
   user when a criterion is ambiguous or conflicts with the mockup, rather than guessing.
2. **Check the server.** Find the endpoints in `packages/api-client/spec/openapi/`. Missing or outdated: is it in
   magnest-core now? Then `core-api-sync` skill. Not built in core: tell the user, agree what to build now (e.g. the
   stub-server part only) and note the dependency in the docs. Never invent endpoints in the extension.
3. **Domain** (`packages/core/src/<feature>/domain/`): pure functions and types for the rules of the story.
   Constants from the PRD (timeouts, limits, orders) are named and documented.
4. **Ports** (`.../ports/`): interfaces for what the use case needs from outside. Results as union types.
5. **Use case** (`.../application/`): one class per user action, orchestrating domain and ports. Export it, and
   the types UI code needs, from the feature's `index.ts`.
6. **Adapters** (`packages/adapters/src/`): implement the ports with api-client, `browser.*` (passed in) or
   IndexedDB. Translate failures into port results. New storage keys go into `packages/adapters/docs/browser.md`.
7. **Wire** in `apps/extension/src/background/container.ts`; listeners (alarms, context menu, install, online) in
   `background/index.ts`, registered synchronously.
8. **Messaging**: add operations to `BackgroundApi` / `ProtocolMap`, `serveBackgroundApi`, `FakeServices`
   (`apps/extension/docs/messaging.md`). Plain JSON data only.
9. **UI** (`ui-implementation` skill): feature folder, hooks in `api.ts`, pages and components, texts, keyboard.
10. **Permissions**: anything new in the manifest goes into `wxt.config.ts`, the allow-list of
    `tooling/scripts/check-extension.mjs` and `apps/extension/docs/manifest-and-permissions.md` with the reason.
    Ask for host access only at runtime, from a click.
11. **Tests** at every level that applies (`testing`, `ui-testing` skills), with the story id in the names.
12. **Docs** (`docs` skill): "Built so far" and status in the owning module, the status table in `docs/index.md`,
    decisions and deviations from the PRD or mockups.
13. **Check**: `pnpm check`, then the `final-gate` skill before calling it done.

## Rules to remember

- The background is the only part that talks to the server and owns all state; persist everything.
- Never send the access token or an image before the server proved its identity: get the origin from
  `ResolveServer.first()` (proven, in-memory per worker run), never from the address list directly (EXT-CONN-4).
- The token stays in the background (`storage.local`); pages get `ConnectionState`, which has no token.
- Queue: an image leaves the queue only after the server confirmed it; each queued image has its own id for
  idempotency (EXT-QUEUE-3).
- A version difference with the server never blocks the user; only the missing feature is off. Exception:
  connecting needs API 1.1.0 (`MIN_API_VERSION`).
- No remote code, no `eval`, no new permission without the user's agreement.

## Keep in sync

When the workflow changes, update this skill, `CLAUDE.md` and the related docs together.
