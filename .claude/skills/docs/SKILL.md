---
name: docs
description: How documentation works in magnest-browser-extension - docs live in each module's docs/ folder with an index.md, the root docs/ is a symlink navigator, link rules that work through symlinks, PRD links, what must be documented and when, and the link check. Use whenever code, rules, permissions, configuration or decisions change, when adding a package, or when asked to write or fix documentation.
---

# Documentation

## Where

- Every module documents itself in `<module>/docs/`, entry `index.md`: `apps/extension/docs`,
  `packages/<name>/docs`, `e2e/docs`, `tooling/docs`.
- The root `docs/` is the navigator: `docs/index.md`, `docs/architecture-overview.md`, and **symlinks** to the
  module folders, at the **same folder depth** as their targets, so relative links work through them:

  | Target                     | Symlink                                               |
  | -------------------------- | ----------------------------------------------------- |
  | `apps/<name>/docs`         | `docs/apps/<name>` → `../../apps/<name>/docs`         |
  | `packages/<name>/docs`     | `docs/packages/<name>` → `../../packages/<name>/docs` |
  | `e2e/docs`, `tooling/docs` | `docs/<name>` → `../<name>/docs`                      |

- Requirements, concepts and designs stay in the PRD. Link with full GitHub URLs
  (`https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/connecting.md#ext-conn-1-connect-to-my-server`);
  never copy them here. The local clone (`../magnest-docs`) is for reading.

## What to document, and when

In the owning module, in the same change as the code:

- A story or part of one: the "Built so far" table (story, what, files) and the status line of the module's
  `index.md`, plus the status table in `docs/index.md`. Say what is **not** built yet and why.
- A rule or convention: in the module that enforces it, and in the skill that teaches it.
- A decision and its reason, especially deviations from the PRD or the mockups.
- A new permission: `apps/extension/docs/manifest-and-permissions.md`. A new storage key:
  `packages/adapters/docs/browser.md`. A new endpoint used: the adapter's docs.
- Dependencies on magnest-core that are missing: `docs/architecture-overview.md#dependencies-on-magnest-core`.

## How

- Markdown, one topic per file, lowercase-hyphen names. Every file starts with `# Title` and a back link
  (`[Back to ...](index.md)` or to `docs/index.md`), and is linked from its folder's `index.md`.
- Links inside the same docs folder: `other.md`. Links anywhere else: climb to the repository root and use the
  **real** path, e.g. from `packages/core/docs/index.md`: `../../../tooling/docs/quality-gates.md`. Never link
  through `docs/` symlinks from a module doc.
- Write for a developer new to the project: short plain sentences, tables for facts, code paths in backticks,
  Mermaid for diagrams. Do not duplicate: link to the one place that explains it.
- Check: `pnpm check:docs` (also part of `pnpm check`); it follows the symlinks too.

## New module

Create `<module>/docs/index.md`, the symlink (table above), a row in `docs/index.md` ("Modules"), and for a package
a row in `docs/architecture-overview.md`. The `new-package` skill does this.

## Keep in sync

If the documentation layout changes, update this skill, `docs/index.md` ("Writing documentation") and `CLAUDE.md`.
