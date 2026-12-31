# Tooling (`tooling`)

[Back to documentation](../../docs/index.md)

Scripts and configuration of the quality gates. The configuration files themselves sit in the repository root,
where the tools look for them (`eslint.config.js`, `.prettierrc.json`, `vitest.config.ts`,
`.dependency-cruiser.cjs`, `tsconfig.base.json`).

| Script                        | Run with                         | Does                                                                                                                                                                                               |
| ----------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/check-extension.mjs` | `pnpm check:extension`           | Checks the built packages ([extension check](quality-gates.md#extension-check))                                                                                                                    |
| `scripts/check-doc-links.py`  | `pnpm check:docs`                | Every relative Markdown link resolves, also through `docs/` symlinks                                                                                                                               |
| `scripts/sync-core-api.mjs`   | `pnpm sync:core-api [core path]` | Copies magnest-core's OpenAPI ([syncing](../../packages/api-client/docs/syncing-core-api.md))                                                                                                      |
| `scripts/sync-tokens.mjs`     | `pnpm sync:tokens [PRD path]`    | Copies the PRD's design tokens ([tokens](../../packages/ui/docs/tokens.md))                                                                                                                        |
| `scripts/build-local.sh`      | `pnpm build:local [options]`     | Builds both packages for loading by hand and prints how to load or reload them ([running locally](../../apps/extension/docs/running-locally.md#loading-the-build-by-hand))                         |
| `scripts/make-icons.sh`       | by hand                          | Renders `apps/extension/assets/icon.svg` to `public/icon/{16,32,48,128}.png`, the only way to make them (needs rsvg-convert; [icons](../../apps/extension/docs/manifest-and-permissions.md#icons)) |

- [Quality gates](quality-gates.md): everything `pnpm check` runs
- [Architecture rules](architecture-rules.md): R1–R12
