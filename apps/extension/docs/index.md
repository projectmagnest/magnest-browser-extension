# Extension app (`apps/extension`)

[Back to documentation](../../../docs/index.md)

Status: **walking slice**. The WXT app that becomes the browser packages: entrypoints, the background composition
root, messaging between UI and background, UI features and texts.

## Pages

- [Structure](structure.md): folders, features, what goes where, WXT caveats
- [Messaging](messaging.md): how UI code talks to the background
- [Manifest and permissions](manifest-and-permissions.md): every permission and why
- [Texts (i18n)](i18n.md): where user-visible text lives
- [Running locally](running-locally.md): Node, building, loading the extension, dev mode

## Built so far

| Story                                                                                                                                                 | What                                                                                                                                                                                                                                                                                                                                                 | Files                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [EXT-CONN-1](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/connecting.md#ext-conn-1-connect-to-my-server) (part) | The settings page opens after the installation and is the connect page while not connected. The address is checked (formats, HTTPS then HTTP, 2 s per origin) after the browser grants access to that host only; it says "found", "nothing answers" or "not a Magnest server" and keeps the address. Not yet: signing in (needs CORE-AUTH-7 in core) | `src/features/connecting/`, `src/background/`, `src/entrypoints/options/` |
| [EXT-QUEUE-1](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/queue.md#ext-queue-1-check-the-connection) (part)    | Toolbar popup shows "Not connected" with "Connect to a server", which opens the connect page. Not yet: connected / unreachable / signed out                                                                                                                                                                                                          | `src/features/queue/`, `src/entrypoints/popup/`                           |

Differences from the mockups, on purpose for now:

- While not connected, the toolbar button opens a small popup with "Connect to a server" instead of the connect page
  directly. The PRD wants both to lead to the same page; the popup does after one click.
- The intro line on the connect page uses `text-muted`: the mockup's `#B4BED3` is not a UI kit token.

## Tests

| Level       | Files                                                                                                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Component   | `src/features/connecting/ConnectPage.test.tsx`, `src/features/queue/ToolbarPopup.test.tsx`                                                                           |
| Integration | `src/background/container.test.ts` (real use cases and adapters, fake storage, MSW)                                                                                  |
| E2E         | [`e2e/specs/stub/connecting.spec.ts`](../../../e2e/specs/stub/connecting.spec.ts), [`e2e/specs/core/connecting.spec.ts`](../../../e2e/specs/core/connecting.spec.ts) |
