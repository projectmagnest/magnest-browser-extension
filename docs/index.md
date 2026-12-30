# magnest-browser-extension documentation

The navigator for this repository. Every document lives next to the code it describes (`<module>/docs/`);
the folders below are **symlinks** to those places, so the whole documentation can be browsed from here.

Requirements, concepts and designs are in the PRD repository
[magnest-prd](https://github.com/projectmagnest/magnest-prd) ([browser extension](https://github.com/projectmagnest/magnest-prd/blob/main/concept/browser-extension.md),
[features](https://github.com/projectmagnest/magnest-prd/blob/main/features/index.md#browser-extension)). This repository documents how they are built.

## Start here

- [Architecture overview](architecture-overview.md): packages, runtime parts, dependencies and the main decisions
- [Architecture rules](tooling/architecture-rules.md): what dependency-cruiser enforces
- [Test levels](packages/testing/test-levels.md): unit, component, integration, architecture and E2E tests
- [Quality gates](tooling/quality-gates.md): everything `pnpm check` runs
- [Running locally](apps/extension/running-locally.md): Node, installing, loading the extension in Chrome or Edge

## Status

| Feature (PRD)                                                                                                                    | Stories          | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Connecting to a server](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/connecting.md)       | EXT-CONN-1 to 5  | Built: connect with the server's sign-in page (code flow, PKCE), several addresses, local-address hint, identity proof, sign out, change server. Needs core API 1.1.0                                                                                                                                                                                                                                                                                                   |
| [Saving images from a page](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/saving-images.md) | EXT-IMG-1 to 7   | Built: right-click menu, popup on the page (collections, new collection, search, quality), screenshots and "Get the original", messages, limits. Saved at once (the queue is EXT-QUEUE). Needs core API 1.1.0; from 1.2.0 the size and quality from the user's settings, no switch while originals are off, screenshots follow the switch; from 1.5.0 the section choice, hidden collections marked, and messages for sections, hidden collections and their duplicates |
| [Toolbar button and queue](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/queue.md)          | EXT-QUEUE-1 to 5 | Popup header (EXT-QUEUE-1): not connected, connected (user, address in use, Open library), unreachable, signed out (EXT-QUEUE-5). The queue itself is next                                                                                                                                                                                                                                                                                                              |

## Modules

| Module                                                                          | Documentation                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/extension`: the WXT app (entrypoints, background, UI features, messaging) | [extension](apps/extension/index.md), [structure](apps/extension/structure.md), [messaging](apps/extension/messaging.md), [manifest and permissions](apps/extension/manifest-and-permissions.md), [in-page UI](apps/extension/in-page-ui.md), [texts](apps/extension/i18n.md) |
| `packages/core`: rules and use cases, pure TypeScript                           | [core](packages/core/index.md), [connecting](packages/core/connecting.md), [saving images](packages/core/saving-images.md)                                                                                                                                                    |
| `packages/adapters`: core ports for the browser and the server                  | [adapters](packages/adapters/index.md), [HTTP](packages/adapters/http.md), [browser](packages/adapters/browser.md)                                                                                                                                                            |
| `packages/api-client`: magnest-core's API description and typed client          | [api-client](packages/api-client/index.md), [syncing the core API](packages/api-client/syncing-core-api.md)                                                                                                                                                                   |
| `packages/ui`: UI kit components and design tokens                              | [ui](packages/ui/index.md), [tokens](packages/ui/tokens.md), [in-page UI and Shadow DOM](packages/ui/shadow-dom.md)                                                                                                                                                           |
| `packages/testing`: fakes, MSW handlers, fixtures                               | [testing](packages/testing/index.md), [test levels](packages/testing/test-levels.md)                                                                                                                                                                                          |
| `e2e`: Playwright with the built extension                                      | [e2e](e2e/index.md), [stub server](e2e/stub-server.md), [against magnest-core](e2e/against-core.md)                                                                                                                                                                           |
| `tooling`: scripts and quality gates                                            | [tooling](tooling/index.md), [quality gates](tooling/quality-gates.md), [architecture rules](tooling/architecture-rules.md)                                                                                                                                                   |

## Writing documentation

See the `docs` skill (`.claude/skills/docs/SKILL.md`). In short: document every feature, rule and decision in
the module that owns it, add the page to that module's `index.md`, and add new modules to this page with a
symlink. `pnpm check:docs` checks every relative link.
