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

| Spec                             | Stories                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `specs/core/connecting.spec.ts`  | EXT-CONN-1, 4: connect through core's real sign-in and "Connect" pages, with the identity proof; EXT-CONN-5: sign out ends the device; QUEUE-5: a device signed out in the web app is noticed                                                                                                                                                                 |
| `specs/core/saving.spec.ts`      | EXT-IMG-1, 2, 4, 6: save into a new collection, read the item back (file name, source, size, collection); the duplicate and "Save anyway"; EXT-IMG-5: a screenshot is marked on the server                                                                                                                                                                    |
| `specs/core/compression.spec.ts` | EXT-IMG-4 (API 1.2.0): the user's size and quality in the popup and on the stored item; originals turned off by the admin (no switch), and turned off while the popup is open ("compressed by the server"); a screenshot saved original and compressed. Generated images only; settings put back after each test                                              |
| `specs/core/sections.spec.ts`    | EXT-IMG-2, 6, CORE-SEC-9, CORE-HID-5 (API 1.5.0): 3 and 200 sections (search), a collection without sections, a section deleted while the popup is open, a hidden collection (label, message, "Open Memes", its duplicate opened inside it); below 1.5.0: no section choice, no label. Collections and sections created through the web API with unique names |

The spec creates the first admin through `POST /api/v1/setup` when setup is open (else signs in), and uses the web
API with its CSRF header (`X-XSRF-TOKEN`) to read and end devices. The tests run one at a time (`--workers 1`, `serial`) on one server: signing out in Settings › Devices ends every
extension's access, so tests must not overlap.
The image must be built from a core commit with API 1.1.0 or later.

## Images for this work (API 1.5.0 and the older server)

- Current: `0.1.0-alpha.4` from core's `origin/master` (tag `v0.1.0-alpha.4`), in a copy outside the checkout:
  `git archive origin/master | tar -x -C <dir>`, then in `<dir>` `./gradlew :app:dockerImage
-Pmagnest.version=0.1.0-alpha.4 -x test` → `ghcr.io/projectmagnest/magnest:0.1.0-alpha.4`.
- Older (API 1.4.0): `git archive v0.1.0-alpha.3`, `./gradlew :app:bootJar -Pmagnest.version=0.1.0-alpha.3 -x test`,
  then `docker build --build-arg MAGNEST_VERSION=0.1.0-alpha.3 -f docker/Dockerfile -t
magnest-ext-e2e/magnest:0.1.0-alpha.3 .` (its own tag, so a local `ghcr.io/…:0.1.0-alpha.3` made for core's
  release tests is never replaced).
- Run: `MAGNEST_IMAGE=<image> pnpm e2e:core`. Every spec passes on both; features of API 1.5.0 check the server's
  version and expect their absence on the older one.
