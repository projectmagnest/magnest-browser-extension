# Structure

[Back to extension](index.md)

```
apps/extension
├── wxt.config.ts          manifest (per mode), modules, srcDir
├── assets/icon.svg        source of the browser icons (tooling/scripts/make-icons.sh → public/icon/*.png)
├── public/_locales/en/    texts the browser shows itself (name, description)
└── src
    ├── entrypoints/       WXT entrypoints, thin: they only mount a page or start the background
    │   ├── background.ts  service worker → startBackground()
    │   ├── popup/         toolbar button popup → features/queue
    │   ├── options/       settings page (opens in a tab) → features/connecting
    │   ├── save-popup/    the popup on web pages, in a frame → features/saving-images
    │   ├── permission/    the small window behind "Get the original" → features/saving-images
    │   └── save-frame.content.ts  runtime content script: places the frame (in-page-ui.md)
    ├── background/        composition root: creates adapters, wires use cases, answers messages
    │   └── saving/        the right-click menu, reading the image in the page, screenshots, the frame
    ├── messaging/         BackgroundApi (the protocol), client for UI, server for the background
    ├── app/               providers (TanStack Query, ExtensionServices), mountPage(), real services
    ├── features/<name>/   one folder per PRD feature: connecting, queue, saving-images
    │   ├── index.ts       public surface: the only file other code imports
    │   ├── <Name>Page.tsx / <Name>.tsx  pages and components, CSS Modules next to them
    │   ├── api.ts         TanStack Query hooks over BackgroundApi
    │   ├── messages.ts    (connecting) outcome → text key, shared by its pages
    │   └── *.test.tsx     component tests next to the code
    ├── i18n/              i18next setup, locales/en/common.json
    └── test/              Vitest setup, FakeServices, renderPage()
```

## Rules

- **Entrypoints are thin.** Logic goes to `features/` (UI), `background/` (wiring) or `packages/core` (rules).
- **Only `background/` creates adapters** (rule R7). UI code reaches the background through `useServices()`, never
  through `fetch`, the api-client or adapters (R8). See [messaging](messaging.md).
- **Features are isolated**: another feature is imported only through its `index.ts` (R9). Folder names follow the
  PRD features in kebab case. Shared UI goes to `packages/ui`, shared rules to `packages/core`.
- **Data in UI** comes from TanStack Query hooks in the feature's `api.ts`; query keys are constants next to them.
- **Validation** that the user sees at once (address format) uses core's pure functions directly; anything that
  needs the network or storage goes through the background.
- **Browser calls in UI code** only through `ExtensionServices` (`src/app/services.ts`), so component tests use
  fakes. Permission prompts must be started in the click handler before any `await`.
- **Texts** only in `src/i18n/locales` ([texts](i18n.md)); UI kit components get them as props.

## WXT caveats

- Auto-imports are off (`imports: false`); import `browser` from `wxt/browser` and `defineBackground` from
  `wxt/utils/define-background`. WXT still runs its auto-import plugin over **every bundled file, workspace
  packages included**: a free identifier named like a WXT helper (`storage`, `browser`, `fakeBrowser`,
  `defineBackground`, `createShadowRootUi`, ...) may be rewritten into an import that a package cannot
  resolve. The build then fails with "failed to resolve import wxt/utils/...". Rename the identifier (as in
  `BrowserConnectionStore`, whose constructor parameter is `area`, not `storage`).
- `wxt prepare` (runs on `pnpm install`) writes `.wxt/`, which `tsconfig.json` extends.
- The toolbar tooltip (`action.default_title`) comes from the `<title>` of `entrypoints/popup/index.html`.
