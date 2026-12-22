---
name: code-organization
description: Where code goes in magnest-browser-extension - workspace packages (core, adapters, api-client, ui, testing, apps/extension, e2e), hexagonal layers inside core features, the background composition root, messaging, UI features, naming, and the dependency-cruiser rules R1-R12. Use before creating any file, when moving code, or when unsure which package or layer owns something.
---

# Code organization

Reference: `docs/architecture-overview.md`, `tooling/docs/architecture-rules.md`, `apps/extension/docs/structure.md`.

## Which package?

| The code...                                                                            | Goes to                                                                             |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| is a rule, a value object, a decision (address formats, queue order, collection order) | `packages/core/src/<feature>/domain/`                                               |
| orchestrates a user action (check address, save image, retry queue)                    | `packages/core/src/<feature>/application/` (use case)                               |
| is something a use case needs from outside (server, storage, clock, permissions)       | `packages/core/src/<feature>/ports/` (interface)                                    |
| talks to the server, `browser.*` APIs or IndexedDB                                     | `packages/adapters/src/{http,browser,storage}/`                                     |
| creates adapters and wires them to use cases                                           | `apps/extension/src/background/container.ts`                                        |
| is an operation UI code asks of the background                                         | `apps/extension/src/messaging/protocol.ts` (+ `messaging.ts`)                       |
| is a page, a component used by one feature, or a query hook                            | `apps/extension/src/features/<feature>/`                                            |
| is a UI kit component (button, field, panel) without texts or data                     | `packages/ui/src/components/`                                                       |
| is a browser call that must run in the page (permission prompt, close popup)           | `ExtensionServices` in `apps/extension/src/app/services.ts`                         |
| is user-visible text                                                                   | `apps/extension/src/i18n/locales/en/common.json` (browser-shown: `public/_locales`) |
| is a fake, MSW handler or fixture shared by tests                                      | `packages/testing/src/` (app-level fakes: `apps/extension/src/test/`)               |
| is an API type                                                                         | nowhere: use `Schemas['Name']` from `@magnest-ext/api-client` (generated)           |
| is an E2E test or stub server                                                          | `e2e/specs/{stub,core}/`, `e2e/stub/`                                               |
| is a build or check script                                                             | `tooling/scripts/`                                                                  |

Feature folders are named after the PRD features: `connecting`, `saving-images`, `queue` (kebab case), in core
and in the app alike.

## Hard rules (dependency-cruiser, `pnpm arch`)

- R1 core imports nothing outside itself. R2 `domain/` never imports `application/` or `ports/`.
- R3/R9 features (core and app) use each other only through `index.ts`.
- R4 adapters never import ui/app. R5 api-client is a leaf. R6 ui imports no workspace package, no i18n.
- R7 only `apps/extension/src/background/` imports adapters. R8 UI code never imports api-client / openapi-fetch.
- R10 production code never imports test code. R11 no cycles. R12 every import resolves (declare dependencies in
  the package's `package.json`).

Never weaken a rule to make code pass. If a rule blocks a sound design, stop and ask the user.

## Conventions

- TypeScript strict, `exactOptionalPropertyTypes`; no `any`, no non-null `!` on outside data.
- Use cases: `class <Verb><Noun> { constructor(ports...) ; run(input) }`. Expected failures are values (union types,
  `Result`), unexpected ones throw.
- Adapters receive browser APIs and `fetch` through the constructor; never read globals inside.
- Packages export from `src/index.ts` only; keep the public surface small.
- Background state lives in storage, never only in memory (the service worker stops at any time).
- WXT auto-imports are off; avoid identifiers named like WXT helpers (`storage`, `browser`) in bundled code
  (`apps/extension/docs/structure.md#wxt-caveats`).

## Keep in sync

When packages, layers or rules change, update this skill, `docs/architecture-overview.md`,
`tooling/docs/architecture-rules.md` and `.dependency-cruiser.cjs` together.
