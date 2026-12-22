---
name: code-quality
description: Code-quality check for magnest-browser-extension changes - automated gates (Prettier, ESLint, TypeScript, dependency-cruiser, build, extension check of permissions and remote code, doc links) plus a review of the diff against the project's rules (packages and layers, background-only network, permissions, privacy, texts, tests, docs, skills, leftovers). Use when asked to check code quality or review a change, after finishing a piece of work, and as step 2 of the final-gate skill.
---

# Code quality

Checks quality only; the full test run is the `final-gate` skill's job. Run every step, then report. Never mark a
check as passed without having run it in this session, and never weaken a rule, test or config (ESLint disable,
lowered coverage, wider allow-list, depcruise exception) to make a check pass. If a rule seems wrong, ask the user.

## 1. Scope

```bash
git status --short
git diff --stat master...HEAD     # committed on the branch
git diff --stat                   # not committed yet
```

The change set is both diffs together, plus untracked files. Read every changed file in full.

## 2. Automated checks

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm arch
pnpm build && pnpm check:extension
pnpm check:docs
```

Always fine to fix: `pnpm format`. Everything else is fixed in the code itself.

## 3. Review of the diff

Each finding names file and line.

**Architecture** (`code-organization` skill)

- Code is in the package and layer that owns it; core stays pure; features used through `index.ts`.
- Only the background talks to the server and creates adapters; UI uses `useServices()`.
- State that must survive is in storage, not in memory of the service worker; listeners registered synchronously.

**Extension and privacy**

- No new permission, host permission or content script without the user's agreement and docs
  (`apps/extension/docs/manifest-and-permissions.md`, allow-list in `check-extension.mjs`).
- Host access asked at runtime from a click, for the host of the user's server only.
- Data goes only to the user's own server; no analytics, no third-party requests, no remote code.
- No token or image sent before the server proved its identity (once EXT-CONN-4 exists); tokens never logged.
- No cookies sent to unconfirmed addresses (`credentials: 'omit'` where it applies).

**TypeScript and React**

- No `any`, no `!` on outside data, no casts without a reason; exhaustive `switch` over unions.
- No `console.log`, commented-out code or debug leftovers; `TODO` only with a reason and a story id.
- DTO types only from `Schemas`; query keys as constants; no `fetch` in UI code.
- Texts only in locale files; colours and sizes only via token variables; keyboard and focus work.

**Tests** (`testing`, `ui-testing` skills)

- Every changed behaviour has a test at the right level; story tests carry the PRD id.
- No test deleted, skipped (`.skip`, `.only`) or weakened without the user's agreement.

**Docs and skills** (`docs` skill)

- The owning module's docs describe what changed (status, built so far, decisions, deviations).
- Skills whose subject changed are updated; `CLAUDE.md` still matches the repository.

**Scope**

- No unrelated changes, build output (`.output`, `.wxt`, `coverage`), generated files, `.env` or
  `.claude/local-no-commit/` content. New dependencies pinned exactly, with a reason the user knows.

## 4. Report

```
Code quality: PASS | FAIL
Automated checks
  format + lint ................ pass/fail
  typecheck .................... pass/fail
  architecture rules ........... pass/fail
  build + extension check ...... pass/fail
  doc links .................... pass/fail
Review findings
  [blocker] file:line — what and why
  [should]  file:line — ...
  [nit]     file:line — ...
```

FAIL when an automated check fails or there is a blocker (a broken rule under Architecture, Extension and privacy,
Tests or Scope). Fix blockers when the fix is clear and within the task, re-run the checks; otherwise report.

## Keep in sync

When a quality tool, rule or command changes, update this skill and `tooling/docs/quality-gates.md` together.
