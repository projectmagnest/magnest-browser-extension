# Architecture rules

[Back to tooling](index.md)

Checked by dependency-cruiser (`.dependency-cruiser.cjs`, `pnpm arch`). Package `dependencies` are a second
fence: an import of a package that is not declared fails as R12 (unresolvable). Never weaken a rule to make code
pass; change the code, or agree a rule change with the user and document it here.

| Id  | Rule                                                                                                    | Why                                                |
| --- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| R1  | `packages/core` imports nothing outside itself (tests excepted)                                         | Rules stay testable without browser, network or UI |
| R2  | In a core feature, `domain/` never imports `application/` or `ports/`                                   | Hexagonal layers                                   |
| R3  | A core feature uses another only through its `index.ts` (`shared/` is free)                             | Features stay separable                            |
| R4  | `packages/adapters` never imports ui, the app or e2e                                                    | Adapters serve core, not the UI                    |
| R5  | `packages/api-client` imports no other workspace package                                                | It is a leaf                                       |
| R6  | `packages/ui` imports no other workspace package, no i18n, no TanStack Query                            | Presentational only                                |
| R7  | In `apps/extension`, only `src/background/` imports `packages/adapters`                                 | One composition root; UI goes through messaging    |
| R8  | UI code (`features`, `app`, `entrypoints`) never imports the api-client or openapi-fetch                | Only the background talks to the server            |
| R9  | An app feature uses another only through its `index.ts`                                                 | Features stay separable                            |
| R10 | Production code never imports test code (`packages/testing`, `src/test`, `*.test.*`, msw, fake-browser) | Test code never ships                              |
| R11 | No import cycles                                                                                        |                                                    |
| R12 | Every import resolves                                                                                   | Undeclared dependencies fail here                  |

Not checked by a tool, but required (reviewed in the `code-quality` skill): UI code calls browser APIs only through
`ExtensionServices`; texts only in locale files; DTO types only from `Schemas`.
