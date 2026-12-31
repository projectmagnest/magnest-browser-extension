# Quality gates

[Back to tooling](index.md)

`pnpm check` runs, in order, and stops at the first failure:

| Step            | Command                                                                    | Fails on                               |
| --------------- | -------------------------------------------------------------------------- | -------------------------------------- |
| Format          | `pnpm format:check` (Prettier)                                             | Unformatted files. Fix: `pnpm format`  |
| Lint            | `pnpm lint` (ESLint, typescript-eslint `strictTypeChecked`, React hooks)   | Any error or warning                   |
| Types           | `pnpm typecheck` (`tsc` per package, strict, `exactOptionalPropertyTypes`) | Any type error                         |
| Architecture    | `pnpm arch` (dependency-cruiser)                                           | A broken [rule](architecture-rules.md) |
| Tests           | `pnpm test` (Vitest: unit, integration, component, with coverage)          | A failing test or the coverage gate    |
| Build           | `pnpm build` (Chrome and Edge packages)                                    | A build error                          |
| Extension check | `pnpm check:extension`                                                     | See below                              |
| Doc links       | `pnpm check:docs`                                                          | A broken relative link                 |

E2E (`pnpm e2e`, `pnpm e2e:core`, `pnpm e2e:update`) runs separately; the `final-gate` skill says when it is required.

## Coverage

Vitest v8 coverage over `packages/*/src` and `apps/extension/src` (tests, index files, generated code, test code and
entrypoints excluded). Gate: `packages/core` at least 90 % lines, branches, functions and statements. Other
packages report only. Raise thresholds when the code allows, never lower them. HTML report: `coverage/index.html`.

## Extension check

`tooling/scripts/check-extension.mjs` on `.output/chrome-mv3` and `.output/edge-mv3`:

- Manifest V3; `permissions` only from the allow-list (`storage`, `identity`, `alarms`, `contextMenus`, `activeTab`,
  `scripting`); `optional_host_permissions` only `http://*/*`, `https://*/*`.
- `web_accessible_resources` only `save-popup.html`, for `http://*/*` and `https://*/*`, with `use_dynamic_url`
  ([in-page UI](../../apps/extension/docs/in-page-ui.md)).
- No `host_permissions`, no declared `content_scripts`, no `content_security_policy`, no `externally_connectable`.
- No remote code: no script loaded from `http(s)`, no remote `import()` / `importScripts`, no `eval(`, and no
  `magnestE2E` (the test hook exists only in the E2E build).
- Icons: `icons` is exactly 16, 32, 48 and 128 px (`icon/<size>.png`), each file has that pixel size and is the
  same as `apps/extension/public/icon/<size>.png`, and `icon/` holds nothing else: no old or missing icon ships
  ([icons](../../apps/extension/docs/manifest-and-permissions.md#icons)).
- Size budget: package ≤ 1.5 MB, JavaScript ≤ 450 kB (now about 720 kB and 419 kB).

Why: [manifest and permissions](../../apps/extension/docs/manifest-and-permissions.md).
