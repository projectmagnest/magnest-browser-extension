---
name: final-gate
description: The last check before a story, feature or PR in magnest-browser-extension is called done - preconditions, the code-quality skill, pnpm check from a clean state, Playwright E2E (stub, and against magnest-core when relevant), every acceptance criterion of the PRD story proven by a test, UI screenshots compared with the mockups, docs and skills updated; reports PASS or FAIL with evidence. Use before saying a feature is finished, before creating or updating a pull request, and when the user asks for the final gate.
---

# Final gate

Done means this gate passes. Run every step in order, in this session, and report the real output. Never report
PASS for a step that was skipped or not run; never skip, disable or weaken tests, rules or thresholds to pass.

## 1. Preconditions

```bash
git status --short && git branch --show-current
node -v && pnpm -v          # Node 26, pnpm 12.30.1 (see apps/extension/docs/running-locally.md)
```

- Not on `master` (if the user works on master, note it). Uncommitted changes are part of the change.
- Find the PRD story ids (`EXT-...`) the change implements (task file, branch, the user's request). If unclear, ask.
- Docker is needed only for `pnpm e2e:core`.

## 2. Code quality

Run the `code-quality` skill completely. A FAIL stops the gate: fix and run it again, or report.

## 3. Full checks from a clean state

```bash
rm -rf apps/extension/.output coverage e2e/test-results
pnpm install --frozen-lockfile
pnpm check                  # format, lint, types, architecture, all Vitest levels + coverage, build, extension check, doc links
pnpm e2e                    # Playwright, stub suite
pnpm e2e:core               # Playwright against magnest-core's image, when required (below)
pnpm e2e:update             # an older build updated to this one, when required (below)
```

- `pnpm e2e` is required for every change in `apps/extension`, `packages/*` (except docs only) or `e2e`.
- `pnpm e2e:core` is required when the change touches how the extension talks to the server (adapters, api-client,
  the core suite). It needs `projectmagnest/magnest:dev` (built in magnest-core with `./gradlew :app:dockerImage`);
  if the image or Docker is missing, ask the user, or report it as not run with the reason.
- `pnpm e2e:update` is required when the change touches what the extension stores (connection, addresses,
  preferences, pending saves, their shapes) or the background's start: the data of the previous version must still
  work (e2e/docs/update-test.md).
- On failure: read the output and `e2e/test-results/`, fix the cause, run the failed command again, then the step.
  A flaky test is a failure to investigate.
- Afterwards `docker ps --filter name=magnest-ext-e2e` shows nothing.

## 4. Requirements are covered

For each story id:

```bash
grep -rn "EXT-CONN-1" --include=*.ts --include=*.tsx packages apps e2e
```

- Open the story in the PRD (`features/browser-extension/*.md`) and list its acceptance criteria.
- Each criterion is proven by at least one test (named with the id or clearly matching). Missing ones are blockers.
  Criteria not covered on purpose (e.g. waiting for magnest-core) are agreed with the user and listed in the
  module's docs as not built.
- A story with a screen has a Playwright test of its main path whose title starts with the id.
- For visible changes, the screenshot step of the `ui-testing` skill was done and compared with the mockup.

## 5. Documentation and skills

- `pnpm check:docs` passed (in step 3). The owning module's `docs/index.md` (status, built so far) and the status
  table in `docs/index.md` reflect the change.
- Skills whose subject changed are updated; `CLAUDE.md` is accurate.
- If the task has progress files (`.claude/local-no-commit/<task>/`), the progress log is up to date.

## 6. Report

```
Final gate: PASS | FAIL
Change: <branch>, stories <ids>
1 Preconditions ........ ok / problem
2 Code quality ......... PASS/FAIL (see findings)
3 Checks ............... pnpm check: PASS/FAIL; e2e stub: PASS/FAIL; e2e core: PASS/FAIL/not run (<reason>)
4 Requirements ......... <criteria proven>/<total>; missing: ...
5 Docs and skills ...... ok / missing: ...
Open points: ...
```

Only with PASS may the work be called finished or a pull request be opened or marked ready. Committing, pushing and
opening a pull request still need the user's go-ahead.

## Keep in sync

When commands, suites or the definition of done change, update this skill, `code-quality`,
`packages/testing/docs/test-levels.md` and `CLAUDE.md` together.
