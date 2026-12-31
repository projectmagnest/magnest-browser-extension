# Running locally

[Back to extension](index.md)

## Requirements

- Node 26 (`.node-version`) and pnpm 12.30.1 (`packageManager` in `package.json`; `corepack enable` installs it).
  Without a global Node, magnest-core's Gradle download works too:
  `export PATH=../magnest-core/web/.gradle/nodejs/node-v26.15.1-darwin-arm64/bin:../magnest-core/web/.gradle/pnpm/pnpm-v12.30.1/bin:$PATH`
- Chrome or Edge. Docker only for the E2E suite against magnest-core.

## Commands (from the repository root)

```bash
pnpm install          # also generates API types and token CSS, and prepares WXT (.wxt/)
pnpm dev              # WXT dev mode: opens a Chromium with the extension and reloads on changes
pnpm build            # production packages: apps/extension/.output/chrome-mv3 and edge-mv3
pnpm build:local      # the same for loading by hand, with the loading steps (below)
pnpm check            # everything the quality gate runs, see tooling/docs/quality-gates.md
pnpm e2e              # Playwright, stub servers
pnpm e2e:core         # Playwright against magnest-core's Docker image
```

## Loading the build by hand

`pnpm build:local` (or `tooling/scripts/build-local.sh`, which also works without Node on the `PATH` when
magnest-core's Gradle download is next to this repository) installs dependencies when they are missing or the
lockfile changed, builds both packages, runs the extension check, copies them to `local-build/chrome` and
`local-build/edge` (Finder hides `.output`; `local-build/` is ignored by git) and prints the steps below with the
exact folder. Always load from `local-build/`, so the extension keeps its id across rebuilds.
Options: `--clean` (remove the old build first), `--install` (always install), `--edge` (steps for Edge).

By hand:

1. `pnpm build`.
2. Chrome: `chrome://extensions`, turn on "Developer mode", "Load unpacked", choose
   `apps/extension/.output/chrome-mv3`. Edge: `edge://extensions`, the same with `edge-mv3`.
3. After a rebuild, press the reload button on the extension's card, and reopen open extension pages.
   Never "Remove" it: that deletes the stored connection. Keep the same folder: the extension's id, and with it the
   stored connection and the granted address permissions, depends on it.
4. After the icons changed ([icons](manifest-and-permissions.md#icons)), the reload in step 3 is enough for the
   extensions page and the right-click menu; if the toolbar button still shows the old icon, restart the browser.

The settings page opens after the installation. A local magnest-core (`./gradlew :app:localDbUp :app:bootRun
-Pmagnest.profiles=local` in magnest-core) answers at `localhost:8080`.
