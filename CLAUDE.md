# magnest-browser-extension

Browser extension of Magnest, a self-hosted system for collecting, organizing and sharing media: saves images from
web pages to the user's own Magnest server. Requirements live in the PRD repository
https://github.com/projectmagnest/magnest-prd (often cloned next to this one as `../magnest-docs`;
`features/browser-extension/*.md`, mockups in `design/screens/browser-extension/`). The server is magnest-core
(`../magnest-core`). Start reading at `docs/index.md`.

## Stack

TypeScript 6 (strict), WXT 0.21 (Manifest V3, Chrome + Edge; Firefox/Safari later), React 19, TanStack Query,
react-i18next, CSS Modules on the PRD's design tokens, openapi-fetch + openapi-typescript (types from magnest-core's
vendored OpenAPI), Vitest + Testing Library + MSW, Playwright, ESLint + Prettier, dependency-cruiser.
pnpm 12.30.1 workspace, Node 26. No global Node here? Use magnest-core's download:
`export PATH=/Users/mthkr/IdeaProjects/magnest-core/web/.gradle/nodejs/node-v26.15.1-darwin-arm64/bin:/Users/mthkr/IdeaProjects/magnest-core/web/.gradle/pnpm/pnpm-v12.30.1/bin:$PATH`

## Layout

- `apps/extension`: WXT app: `src/entrypoints` (thin), `src/background` (composition root), `src/messaging`,
  `src/features/<prd-feature>` (UI), `src/app`, `src/i18n`
- `packages/core`: rules + use cases + ports per PRD feature, pure TS, no dependencies
- `packages/adapters` (server, browser APIs, storage), `packages/api-client` (vendored core OpenAPI, generated
  types), `packages/ui` (UI kit, tokens), `packages/testing` (fakes, MSW handlers, fixtures)
- `e2e`: Playwright (stub servers; magnest-core's Docker image); `tooling`: scripts and quality gates
- `docs/`: navigator with symlinks to every `<module>/docs/`

## Commands

```bash
pnpm install          # + generates API types and token CSS, prepares WXT
pnpm check            # format, lint, types, architecture rules, Vitest (+coverage gate), build, extension check, doc links
pnpm test             # Vitest only (unit, integration, component)
pnpm e2e              # Playwright, stub servers            pnpm e2e:core   # against magnest-core's image (Docker)
pnpm e2e:update       # an older build (default master) updated to this one: stored data kept
pnpm dev              # WXT dev mode                        pnpm build      # .output/chrome-mv3, edge-mv3
pnpm build:local      # build + how to load/reload it in Chrome (--edge, --clean, --install)
pnpm screenshot options.html <dir> [--type <text>]          # Claude's UI check (after build:e2e), see ui-testing skill
pnpm sync:core-api    # refresh vendored core API            pnpm sync:tokens  # refresh PRD design tokens
```

## Hard rules

- Package and layer boundaries R1–R12 (`tooling/docs/architecture-rules.md`) must pass; never weaken them.
  Core is pure; only `apps/extension/src/background` creates adapters; UI never calls the server.
- The background service worker owns all state and is the only part that talks to the server; it persists
  everything (it stops when idle). UI talks to it through `BackgroundApi` messages.
- Minimal permissions: no `host_permissions`, no declared content scripts, no remote code in production; host
  access is asked at runtime from a click. New permissions need the user's agreement, the allow-list in
  `tooling/scripts/check-extension.mjs` and `apps/extension/docs/manifest-and-permissions.md`.
- Server API only through `@magnest-ext/api-client`; never edit `packages/api-client/spec/` by hand (`core-api-sync`).
- User-visible text only in `apps/extension/src/i18n/locales` (browser-shown: `public/_locales`); tokens, not hex.
- Document every feature, rule and decision in the owning module's `docs/` in the same change.
- Tests for every change at the right level; story ids in names (`EXT-CONN-1: ...`).
- Do not commit `.claude/local-no-commit/`. License: MIT; keep new manifests consistent.

## Definition of done

A story, feature or pull request is finished only when the `final-gate` skill reports PASS: code quality
(`code-quality` skill), `pnpm check` from a clean state, Playwright E2E where relevant, every acceptance criterion
of the PRD story proven by a test, UI checked against the mockups, docs and skills updated. Run it before saying
"done". Committing and pushing still need the user's go-ahead.

## Skills (`.claude/skills/`)

Use them: `code-organization` (where code goes), `implementation` (story workflow), `testing` (unit, integration,
component, architecture), `ui-implementation`, `ui-testing` (E2E + verifying UI with screenshots), `docs`,
`new-package`, `core-api-sync`, `code-quality`, `final-gate`. When a change affects what a skill describes, update
the skill in the same change.
