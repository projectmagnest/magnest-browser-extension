---
name: testing
description: How to write and run tests in magnest-browser-extension below E2E - unit tests of core (Vitest, fakes), integration tests of adapters and the background wiring (MSW, fake browser), component tests of pages (Testing Library, FakeServices), architecture rules (dependency-cruiser), coverage gate, story-id naming. Use when writing or fixing tests, and for every change in behaviour.
---

# Testing

Reference: `packages/testing/docs/test-levels.md`. E2E and visual checks: `ui-testing` skill.

## Which level?

| Testing...                                        | Level        | Where                                                |
| ------------------------------------------------- | ------------ | ---------------------------------------------------- |
| a rule or use case of core                        | Unit         | next to the code in `packages/core/src`, `*.test.ts` |
| an adapter (HTTP, storage, browser API)           | Integration  | next to the adapter, `*.test.ts`                     |
| the background wiring (use cases + real adapters) | Integration  | `apps/extension/src/background/*.test.ts`            |
| core rules against the manifest (permissions)     | Integration  | `apps/extension/src/app/*.test.ts`                   |
| a page or component                               | Component    | next to it, `*.test.tsx`                             |
| package and layer boundaries                      | Architecture | `.dependency-cruiser.cjs` (add a rule, document it)  |
| the main path of a story with a screen            | E2E          | `e2e/specs/stub/` (+ `core/` when core supports it)  |

Prove each acceptance criterion at the lowest level that can prove it.

## How

- Names carry the story id: `describe('EXT-CONN-1: ...')` or `it('EXT-CONN-2: ...')`. Behaviour sentences in
  plain English. Given / when / then as blank-line separated blocks.
- **Fakes over mocks.** Core ports: fakes in `packages/testing/src/fakes/` (add one per new port; they record
  calls). Core tests import `@magnest-ext/testing/fakes` (no DOM or MSW types: core has none); keep that entry free
  of them. `fakeConnectingWorld()` wires all connecting fakes. Pages: `FakeServices` (`apps/extension/src/test/fake-services.ts`) via `renderPage(<Page />, services)`:
  set `services.answers.*`; results that carry a state become the current state, as in the real background;
  `serverSignedOut` makes the next check find the extension signed out.
  `vi.mock` only when nothing else works, with a comment why.
- **HTTP**: MSW `setupServer` from `msw/node`, handlers from `coreApi(origin)` in `@magnest-ext/testing` (typed with
  `Schemas`; add endpoints there). `server.listen({ onUnhandledFrame: 'error' })`. Signatures: a real key from
  `createServerKeyPair()`; the background test runs the whole connect flow with it. Failures: `HttpResponse.error()`,
  status codes, HTML bodies, `delay()` for timeouts.
- **Browser APIs**: `fakeBrowser` from `@webext-core/fake-browser`; `fakeBrowser.reset()` in `beforeEach`; pass
  `fakeBrowser.storage.local` etc. into adapters.
- **Components**: query by role, label, visible text; `userEvent` from `renderPage`; assert what the user sees and
  `services.calls` (what was asked of the background or the browser). Cover loading, success, each error, keyboard.
- Real refused connections (integration): use a closed high port; never a browser "bad port" (e.g. 9), which fetch
  refuses before MSW sees it.
- No `.only`, `.skip` or weakened assertions to get green. A flaky test is a bug to investigate.

## Run

```bash
pnpm test                              # all Vitest levels + coverage gate (core ≥ 90 %)
pnpm vitest --project unit             # or integration / component
pnpm vitest packages/core/src/connecting   # one folder, watch mode
pnpm arch                              # architecture rules
```

## Keep in sync

When tools or conventions change, update this skill, `packages/testing/docs/test-levels.md` and
`vitest.config.ts` together.
