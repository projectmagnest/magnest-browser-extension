---
name: ui-implementation
description: How to build UI in magnest-browser-extension - toolbar popup, settings/connect page, in-page UI (save popup, saved message) as an extension page in a frame, feature folders, TanStack Query over the background, ExtensionServices, packages/ui components on PRD tokens, CSS Modules, texts and voice, keyboard and accessibility, matching the PRD mockups. Use when adding or changing anything the user sees.
---

# UI implementation

Reference: `apps/extension/docs/structure.md`, `apps/extension/docs/in-page-ui.md`, `packages/ui/docs/index.md`,
`apps/extension/docs/i18n.md`. Mockups: PRD `design/screens/browser-extension/*.html` (open them in a browser or
read their HTML); UI kit: PRD `design/ui-kit.md`.

## Where things go

- Pages and feature components: `apps/extension/src/features/<feature>/`, exported through `index.ts`.
- Entrypoints only mount: `mountPage(<Page />)` in `src/entrypoints/<name>/main.tsx`.
- Reusable, text-free components: `packages/ui/src/components/` (CSS Module next to it, export in `src/index.ts`,
  table in `packages/ui/docs/index.md`). Check magnest-core's `web/src/shared/ui` first and keep the same look.

## Data and actions

- Read with `useQuery`, act with `useMutation` in the feature's `api.ts`, both calling `useServices().background`.
  Query keys are exported constants. After an action that changes state, invalidate the affected keys.
- Never `fetch`, never the api-client, never adapters in UI code (R7, R8).
- Browser calls only through `useServices()`. A permission prompt must start synchronously in the click handler
  (call `requestHostPermission` before the first `await`, with origins from `hostPermissionOrigins`, which the
  manifest's `OPTIONAL_HOST_PERMISSIONS` must contain: `*://` patterns are refused without a prompt).
- Show every state the mockups and stories name: loading (button text such as "Checking the address", disabled),
  success, each error (as a field error with `role` / `aria-invalid`, or a `StatusLine`), empty.

## Look

- Only token variables (`var(--primary)`, `var(--space-4)`, `var(--type-body-sm-size)`); no hex values. A mockup
  colour without a token: nearest token, noted in the module docs. The one exception is the logo's own white
  (`magnest-mark.ts`). The Magnest mark is the `Logo` component (path only in `magnest-mark.ts`, from the PRD's
  logo files, never redrawn); the browser icon is `apps/extension/assets/icon.svg` → `make-icons.sh`.
- CSS Modules, class names through `styles['name']`. Base styles are scoped to `.mn-root`.
- Popup width 380 px, as in the toolbar mockups. Full pages use `PanelPage` (520 px card).
- In-page UI: the extension page `save-popup.html` in a frame that the runtime content script `save-frame` places
  on the page after the click (`apps/extension/docs/in-page-ui.md`). Build it like any page (`mountPage(page,
{frame: true})`, transparent background); it reports its size with `useFrameSize` and closes with `closeFrame`.
  Never style the host page; keep the content script tiny (no React).

## Texts

- Every text in `src/i18n/locales/en/common.json`, grouped by feature, read with `useTranslation()`; type-checked
  keys. Browser-shown texts (name, context menu) in `public/_locales/en/messages.json`.
- Use the mockup's wording. Voice: short plain sentences, sentence case, buttons start with a verb, no exclamation
  marks, no emoji.

## Keyboard and accessibility

- Every action reachable by keyboard; visible focus (`:focus-visible` from base styles); `autoFocus` on the first
  field of a form. Save popup: Enter saves, Escape cancels, arrows move through lists (EXT-IMG-3).
- Labels for every field, `aria-label` for icon buttons, `role="status"` / `role="alert"` for messages.

## Before saying done

Component tests (`testing` skill), E2E main path and screenshots compared with the mockup (`ui-testing` skill).

## Keep in sync

When UI conventions change, update this skill, `apps/extension/docs/structure.md` and `packages/ui/docs/` together.
