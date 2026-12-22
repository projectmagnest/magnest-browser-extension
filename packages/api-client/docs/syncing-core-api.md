# Syncing the core API

[Back to api-client](index.md)

## Updating the copy

```bash
pnpm sync:core-api                  # from ../magnest-core
pnpm sync:core-api /path/to/core    # from another checkout
```

The script (`tooling/scripts/sync-core-api.mjs`) replaces `spec/openapi/`, rewrites `spec/SOURCE.md` and regenerates
the types. Then:

1. `pnpm typecheck` shows what the change breaks; fix adapters, MSW handlers and the E2E stub server.
2. Prefer a commit of core where the API change is merged; `SOURCE.md` notes uncommitted changes.
3. Note new endpoints the extension uses in the owning package's docs.

The `core-api-sync` skill walks through it.

## Compatibility

From magnest-core's [API compatibility](https://github.com/projectmagnest/magnest-prd/blob/main/architecture/backend.md#api-compatibility) rules:

- The API only grows; breaking changes are rare exceptions.
- The extension reads `apiVersion` when it connects (`GET /api/v1/server/info`). A version difference alone never
  blocks the user: if the server is too old for a feature, only that feature is off, with a short explanation.
- One exception: connecting needs API **1.1.0** (the connect flow and the identity proof, CORE-AUTH-7). An older
  server gets "This Magnest server is too old for the extension" before any sign-in page
  ([connecting](../../../packages/core/docs/connecting.md#minimum-server)).
- When the extension needs a newer endpoint, check the server's `apiVersion` before offering the feature, and keep
  the queue safe: queued saves are never lost because of a version difference.
