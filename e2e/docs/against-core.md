# Against magnest-core

[Back to e2e](index.md)

`pnpm e2e:core` builds the E2E package, then `scripts/core-e2e.sh`:

1. starts `core/compose.yaml` (project `magnest-ext-e2e`): the server image `${MAGNEST_IMAGE:-projectmagnest/magnest:dev}`
   as a home server on `127.0.0.1:18090` (`MAGNEST_E2E_CORE_PORT`) and PostgreSQL, everything in memory;
2. runs the `core` project; 3. removes the containers, also on failure.

- The image is built in magnest-core: `./gradlew :app:dockerImage` (tag `dev`). Another tag:
  `MAGNEST_IMAGE=projectmagnest/magnest:<tag> pnpm e2e:core`.
- Against a server that is already running: `MAGNEST_E2E_CORE_URL=http://localhost:8080 pnpm e2e:core` (nothing is
  started or stopped).
- The compose file follows magnest-core's `docker/compose.yaml`; keep its required settings in step. The data
  folders are tmpfs with `mode=1777`, because the server does not run as root.
- Check afterwards: `docker ps --filter name=magnest-ext-e2e` shows nothing.

## What runs here

| Spec                            | Stories                                             |
| ------------------------------- | --------------------------------------------------- |
| `specs/core/connecting.spec.ts` | EXT-CONN-1: the address check finds the real server |

Stories that need endpoints core does not have yet (signing in, identity, CORE-AUTH-7) run only in the stub suite
until core builds them; list them in the owning module's docs.
