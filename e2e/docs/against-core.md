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

| Spec                            | Stories                                                                                                                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `specs/core/connecting.spec.ts` | EXT-CONN-1, 4: connect through core's real sign-in and "Connect" pages, with the identity proof; EXT-CONN-5: sign out ends the device; QUEUE-5: a device signed out in the web app is noticed |
| `specs/core/saving.spec.ts`     | EXT-IMG-1, 2, 4, 6: save into a new collection, read the item back (file name, source, size, collection); the duplicate and "Save anyway"; EXT-IMG-5: a screenshot is marked on the server    |

The spec creates the first admin through `POST /api/v1/setup` when setup is open (else signs in), and uses the web
API with its CSRF header (`X-XSRF-TOKEN`) to read and end devices. The tests run one at a time (`--workers 1`, `serial`) on one server: signing out in Settings › Devices ends every
extension's access, so tests must not overlap.
The image must be built from a core commit with API 1.1.0 or later.
