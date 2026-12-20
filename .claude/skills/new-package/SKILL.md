---
name: new-package
description: Scaffold a new workspace package in magnest-browser-extension (packages/<name>, or an app under apps/) - package.json with the @magnest-ext scope, tsconfig, src/index.ts, docs folder with symlink and index rows, Vitest project, dependency-cruiser rules, architecture docs. Use when a new package or app is needed; ask the user first, since packages are architecture decisions.
---

# New package

A new package is an architecture decision: agree name, purpose and allowed dependencies with the user first.
Prefer a folder in an existing package when the boundary is not real.

## Steps

1. `packages/<name>/package.json`:
   ```json
   {
     "name": "@magnest-ext/<name>",
     "private": true,
     "version": "0.1.0",
     "type": "module",
     "license": "MIT",
     "exports": "./src/index.ts",
     "scripts": { "typecheck": "tsc -p tsconfig.json" },
     "dependencies": {}
   }
   ```
   Workspace dependencies as `"@magnest-ext/core": "workspace:*"`. npm versions pinned exactly.
2. `packages/<name>/tsconfig.json` extending `../../tsconfig.base.json` (`"types": ["vitest/globals"]` if it has
   tests; `"lib": ["ES2024"]` without DOM if it must stay browser-free, like core).
3. `packages/<name>/src/index.ts` with a one-line comment on what the package is.
4. Tests: add its test glob to the right project in `vitest.config.ts`; a coverage threshold if it holds rules.
5. Rules: add a rule to `.dependency-cruiser.cjs` stating what it may import and who may import it (next free id),
   and a row in `tooling/docs/architecture-rules.md`. Check that the rule fires with a temporary bad import.
6. Docs: `packages/<name>/docs/index.md` (title, back link to `../../../docs/index.md`, status, contents, rules,
   tests), symlink `ln -s ../../packages/<name>/docs docs/packages/<name>`, a row in `docs/index.md` ("Modules")
   and in `docs/architecture-overview.md` (table and diagram).
7. `pnpm install`, then `pnpm check`.
8. Update `CLAUDE.md` (Layout) and the `code-organization` skill (which package table).

An app under `apps/` follows the same steps with `docs/apps/<name>` as the symlink.
