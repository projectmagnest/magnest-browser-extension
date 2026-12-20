---
name: core-api-sync
description: Refresh the vendored magnest-core OpenAPI description in packages/api-client, regenerate types, fix what breaks (adapters, MSW handlers, E2E stub server), and apply the API compatibility rules (apiVersion checks, features off instead of blocking). Use when a story needs an endpoint that is new or changed in magnest-core, when the user asks to update the core API, or when types and core disagree.
---

# Core API sync

Reference: `packages/api-client/docs/syncing-core-api.md`, `packages/api-client/spec/SOURCE.md`.

## Steps

1. Check magnest-core (`../magnest-core`): is the endpoint in `api-spec/src/main/openapi`, and is that change
   committed (better: merged)? If it is not built there, stop and tell the user; do not edit the vendored spec.
2. `pnpm sync:core-api` (or `pnpm sync:core-api <path to core>`). It copies the spec, writes `SOURCE.md` (API
   version, commit, "uncommitted changes" when the spec is dirty) and regenerates the types.
3. `git diff --stat packages/api-client/spec` — read what changed. Then `pnpm typecheck` and fix:
   adapters (`packages/adapters/src/http/`), MSW handlers (`packages/testing/src/api/handlers.ts`), the stub server
   (`e2e/stub/stub-server.ts`).
4. Compatibility (PRD `architecture/backend.md#api-compatibility`):
   - The extension may meet older servers. A feature that needs a newer API checks `apiVersion` from
     `GET /api/v1/server/info` and is turned off with a short explanation, never blocking the user.
   - Queued saves are never lost because of a version difference.
   - Record the minimum API version of each feature in the owning package's docs.
5. `pnpm check`; `pnpm e2e:core` when an endpoint used by the core suite changed.
6. Docs: the adapter's docs (endpoints used), `docs/architecture-overview.md#dependencies-on-magnest-core`.

Never edit files in `packages/api-client/spec/openapi/` by hand; a wrong spec is fixed in magnest-core.
