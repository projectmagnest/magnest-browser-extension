# Core (`packages/core`)

[Back to documentation](../../../docs/index.md)

Status: `connecting` and `saving-images` built. The extension's rules and use cases, one folder per PRD feature, with
hexagonal layers inside ([architecture overview](../../../docs/architecture-overview.md#inside-a-core-feature)).

- No dependencies at all: no npm packages, no other workspace package (rule R1). It compiles without DOM types,
  so browser APIs cannot sneak in; the only global it uses is the WHATWG `URL` (`src/shared/url.d.ts`). Shared helpers (`src/shared`): `Result`,
  `uuidFromBytes` (ids from bytes the caller supplies, so core needs no random source).
- Use cases are classes with a constructor taking ports and one `run` method. Expected failures are values
  (`Result`, union types such as `ProbeOutcome`), not exceptions.
- Coverage gate: 90 % lines, branches, functions and statements ([quality gates](../../../tooling/docs/quality-gates.md#coverage)).

## Features

| Feature         | Page                              | Contents                                                                                                                                                                        |
| --------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connecting`    | [connecting](connecting.md)       | `ServerAddress`, `ProbeOutcome`, `ConnectionState`; `ProbeServer`, `GetConnectionState`; ports `ServerInfoReader`, `ConnectionStore`                                            |
| `saving-images` | [saving images](saving-images.md) | `SaveView`, `PendingSave`, `SaveOutcome`, formats, limits, collections, file names, screenshot area; `PrepareSave`, `SaveImage`, `CancelSave`, `GetSave`, `CleanUpPendingSaves` |
| `queue`         | —                                 | Planned (EXT-QUEUE)                                                                                                                                                             |

## Tests

Unit tests next to the code (`*.test.ts`), with fakes from `@magnest-ext/testing`. See
[test levels](../../../packages/testing/docs/test-levels.md).
