# Update test (`pnpm e2e:update`)

[Back to E2E tests](index.md)

Updating the extension must keep the connection, the server addresses, the last choices and the saves it stored.
`pnpm e2e:update [git ref]` proves it from a real older build (default `master`):

1. `scripts/update-e2e.sh` checks the ref out into a temporary git worktree, installs it (offline from the pnpm
   store) and makes its E2E build; the worktree is removed afterwards, also on failure.
2. `specs/update/update.spec.ts` (Playwright project `update`, skipped without `MAGNEST_E2E_OLD_BUILD`) loads the old
   build from one folder into a fresh profile, connects to a stub server (API 1.5.0), adds a second address, saves an
   image into Mountains as the original, and opens a second save.
3. The update: the browser closes, the current E2E build goes into the same folder, and the browser starts again with
   the same profile (same extension id, same storage and IndexedDB).
4. Checked after it: the settings page still shows the user and both addresses and no token was ended; the popup
   preselects Mountains and Original; a save the old version stored is read and finished by the new one, once.

Notes:

- `chrome.runtime.reload()` cannot do the update: Playwright's Chromium blocks an extension loaded from the command
  line once it reloads. A restart is also what usually happens in Chrome: an update waits until the extension is idle,
  and an open save popup is an extension page.
- Closing the browser closes the page of an open save, which cancels it (EXT-IMG-1). The test copies the old version's
  stored record before the restart and puts it back after, to prove the new version reads it. There is no queue yet
  (EXT-QUEUE), so nothing else waits across a restart.
- Stored shapes: new fields of a pending save (`features`, `compression`, `originalsAllowed`, `optionsMissing`,
  `sent.section`, `sent.sectionGone`) are optional, so records of older versions stay valid; the record version of
  `IndexedDbPendingSaveStore` is bumped only for a change older code cannot read.
