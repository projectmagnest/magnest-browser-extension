# Test levels

[Back to testing](index.md)

| Level        | Tool                                       | Where                                                                                                                     | What                                                                                                                                                    | Run                                 |
| ------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Unit         | Vitest (node)                              | `packages/core/src/**/*.test.ts`                                                                                          | Domain rules and use cases with fakes of ports                                                                                                          | `pnpm vitest --project unit`        |
| Integration  | Vitest (node) + MSW + fake browser         | `packages/adapters/src/**/*.test.ts`, `apps/extension/src/background/**/*.test.ts`, `apps/extension/src/app/**/*.test.ts` | Adapters against fake HTTP and browser APIs; the background wiring with real use cases and adapters; core rules against the manifest (host permissions) | `pnpm vitest --project integration` |
| Component    | Vitest (jsdom) + Testing Library           | `apps/extension/src/**/*.test.tsx`, `packages/ui/src/**/*.test.tsx`                                                       | Pages and components with `FakeServices`: states, texts, keyboard, what is asked of the background                                                      | `pnpm vitest --project component`   |
| Architecture | dependency-cruiser                         | `.dependency-cruiser.cjs`                                                                                                 | [Rules R1–R12](../../../tooling/docs/architecture-rules.md)                                                                                             | `pnpm arch`                         |
| E2E (stub)   | Playwright + Chromium with the extension   | `e2e/specs/stub/`                                                                                                         | The main path of each story with a screen, against stub servers                                                                                         | `pnpm e2e`                          |
| E2E (core)   | Playwright + magnest-core's Docker image   | `e2e/specs/core/`                                                                                                         | The same flows against the real server, where core supports them                                                                                        | `pnpm e2e:core`                     |
| E2E (update) | Playwright + an older build (git worktree) | `e2e/specs/update/`                                                                                                       | An older version updated to this one keeps its stored data (update-test.md)                                                                             | `pnpm e2e:update`                   |

All Vitest levels: `pnpm test` (with the coverage gate). Watch mode: `pnpm test:watch`.

## Conventions

- **Story ids** in names: `describe('EXT-CONN-1: ...')`, `it('EXT-CONN-2: ...')`, Playwright titles start with the
  id. The final gate greps for them.
- **Fakes over mocks**: fakes from `@magnest-ext/testing` and `FakeServices`; `vi.mock` only as a last resort.
- **Network**: MSW (`msw/node` `setupServer`) with `coreApi(origin)` handlers; `onUnhandledFrame: 'error'` unless a
  test needs a real refused connection (then use a port that is surely closed, not a browser "bad port" such as 9).
- **Browser APIs**: `fakeBrowser` from `@webext-core/fake-browser`, `fakeBrowser.reset()` in `beforeEach`.
- **Component tests**: `renderPage(<Page />, services)`; query by role, label and visible text; `userEvent`; assert
  what the user sees and what the page asked (`services.calls`).
- Given / when / then as blank-line separated blocks. One behaviour per test.
- Every acceptance criterion of a story is proven by at least one test at the lowest level that can prove it; a
  story with a screen also gets an E2E test of its main path.

E2E details: [e2e](../../../e2e/docs/index.md).
