# Saving images

[Back to core](index.md)

PRD: [saving images from a page](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/saving-images.md)
(EXT-IMG-1 to 7). Files: `src/saving-images/`. Needs core API 1.1.0 (`POST /api/v1/images` with `Idempotency-Key`,
`screenshot`, `sourceUrl`; `GET /api/v1/images/limits`; `GET /api/v1/collection-names`); later APIs add features
(see [server versions](#server-versions)).

## Server versions

`serverFeatures(apiVersion)` decides what the popup offers, from the `server/info` that `ResolveServer` just read
(never stored, so a server updated meanwhile gets the new features at once):

| Feature                                                         | From API | Below it                         |
| --------------------------------------------------------------- | -------- | -------------------------------- |
| `saveOptions`: size and quality, originals turned off, storedAs | 1.2.0    | limits from `GET /images/limits` |
| `sections`: the section choice, `sectionId`                     | 1.5.0    | no section choice                |
| `hidden`: the "Hidden" label, a hidden duplicate                | 1.5.0    | no label                         |

`BASIC_FEATURES` (none) is what a pending save stored by an older version of the extension is read as.

## The flow

1. A right-click on an image: the background reads the image (or a screenshot of it), then `PrepareSave` checks it
   and stores a **pending save** (IndexedDB), and the popup on the page shows its `SaveView`.
2. The user picks a collection and the quality: `SaveImage` sends it and answers a `SaveOutcome` (the message).
3. "Cancel", Escape, closing the tab or leaving the page: `CancelSave` drops the pending save. Old ones (more than
   `PENDING_SAVE_MAX_AGE_MS`, 1 h) are removed by `CleanUpPendingSaves` when the background starts.

The image bytes stay in the pending save until the server answered, so "Try again" and "Save anyway" resend the same
bytes with the same `Idempotency-Key` (the server then never saves twice). Saved images leave no trace.

## Which bytes are saved (EXT-IMG-5)

`PrepareSave.run({pageUrl, imageUrl, file?, screenshot?, originalAllowed?})`:

| What the background could read                                               | Saved        | `ScreenshotReason` |
| ---------------------------------------------------------------------------- | ------------ | ------------------ |
| The file, in a savable format (JPEG, PNG, GIF, WebP, AVIF) that decodes      | the file     | —                  |
| The file, in another format (SVG, HEIC, unknown) or one that does not decode | a screenshot | `unsupported`      |
| No file (the website refuses it: hotlink protection, signed URL, error)      | a screenshot | `blocked`          |
| Neither (the image is not visible)                                           | nothing      | `cannot-save-here` |

- `sniffImageFormat` reads the magic bytes, never the address or `Content-Type`.
- A screenshot (PNG, `screenshot=true`) follows the switch like any other image (EXT-IMG-4). A pending save stored by
  the previous version of the extension (no `originalsAllowed`, `modeSwitch: false`) is still sent as `original`.
- `canGetOriginal` is true for `blocked` when reading from every website is not allowed yet: the popup offers
  "Get the original" (the permission window asks once for `http://*/*` and `https://*/*`, then the background reads
  the file again).
- `screenshotArea` gives the part of the capture to keep: the image's box (plus the offset of its frame) clipped to
  the viewport, scaled from CSS pixels to the capture's pixels.

## Popup states (`SaveView`)

| `kind`             | When                                                             | PRD        |
| ------------------ | ---------------------------------------------------------------- | ---------- |
| `ready`            | Everything is known: image, collections, mode, switch, offer     | EXT-IMG-1  |
| `too-large`        | The file or its pixels are above the server's limits             | EXT-IMG-7  |
| `unreachable`      | The server did not answer for limits or names                    | EXT-IMG-7  |
| `signed-out`       | The server ended the access (`token-invalid`), marked signed out | EXT-CONN-5 |
| `cannot-save-here` | Nothing to save (frame, invisible image)                         | EXT-IMG-1  |
| `gone`             | The pending save no longer exists (old, or already cancelled)    | —          |

`checkLimits` compares bytes (`file-too-large`) and width × height (`too-many-pixels`) with the server's limits.

## Original or compressed (EXT-IMG-4)

From API 1.2.0, `PrepareSave` reads `GET /images/save-options` instead of `GET /images/limits` (still one request,
next to the collection names):

| Save options              | Popup (`SaveView.ready`)                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `originalsAllowed: true`  | the switch (`modeSwitch`), starting with the extension's last choice (else `compressed`); `compression` names the size and quality     |
| `originalsAllowed: false` | no switch, `mode: compressed`; the last choice is **not** overwritten, so it comes back when originals are allowed again (CORE-IMG-16) |
| failed (not 401)          | the switch, no `compression`, `optionsMissing: true`; limits not checked here (the server still refuses)                               |
| 401                       | `signed-out`                                                                                                                           |
| server below API 1.2.0    | limits from `GET /images/limits`; the switch with the generic text, as before                                                          |

`SaveImage` sends `compressed` when there is no switch. The extension keeps its own last choice (`savePreferences`)
and ignores the web app's `lastSaveMode`. The answer's `storedAs` is compared with what was sent: Original sent and
stored compressed (originals turned off after the popup opened, or the options were missing) gives
`compressedByServer: true` in the outcome, "Saved to …, compressed by the server". Animated images and files that would
grow stay originals although compressed was chosen (CORE-IMG-3): that is not mentioned.

## Collections (EXT-IMG-2)

`collectionList(names, lastChosenId)`: Unsorted first, the last chosen collection second and selected (else
Unsorted), then the others in the server's order; names the server reserves (Unsorted, Magpie) are left out. Above
`SEARCH_ABOVE` (10) the popup shows a search field (`filterCollections`, case-insensitive, by part of the name).

Hidden collections (API 1.5.0, CORE-HID-5): `GET /collection-names` marks them `hidden: true`; they keep their place
(also as the last chosen) and their target carries `hidden`, so the popup shows the crossed-out eye and "Hidden", in
the search results too (the search matches names only). On older servers no mark is shown (`collectionList(…,
showHidden)` from `features.hidden`).

## Sections (EXT-IMG-2, CORE-SEC-9, API 1.5.0)

- `ListSections` (`getSections({saveId, collectionId})`): asked by the popup after it opened, never by "Save". It
  answers `none` for a save that is gone, a collection not in the popup's list, Unsorted, a server older than API
  1.5.0, a collection deleted meanwhile, or no sections; `failed` when no address answers or a page fails (the popup
  says so, the image goes into no section); else `sections` in the server's order (newest first). All pages are read
  (`SECTION_PAGE_LIMIT` 100, at most `SECTION_PAGES_MAX` 50); a stale cursor starts the list once more; repeated ids
  are dropped; only sections whose `collectionId` is the asked one are kept. The token stays in the background.
- `SaveRequest.section` `{id, name, collectionId}`: `SaveImage` keeps it only when the server has sections and its
  `collectionId` is the target's id, so a section of the previously chosen collection is never sent, also when the
  popup's answers arrived in another order. It is stored in `sent.section` (for "Try again" and "Save anyway") and
  sent as `sectionId`.
- `content.section-not-found` (the section was deleted before the image arrived): core released the key and saved
  nothing, so `SaveImage` sends once more without the section, with the same key, and stores `sent.sectionGone`
  first, so a later "Try again" never sends the section again. The outcome is `saved` with `sectionGone` (its name).
- The popup starts with "No section" for every collection; `filterSections` filters above `SEARCH_ABOVE`.

`checkCollectionName(name, existing)` for "New collection": trimmed; `empty`; `too-long` above 100 characters
(code points, as the server counts); `reserved`; `taken` (ignoring case). The server checks again; its answers map
to the same problems. A new collection is created once per pending save, so a repeat never makes two.

The last chosen collection (per server) and the quality (for all servers) are remembered (`SavePreferencesStore`);
the first quality is `compressed` (`FIRST_MODE`, EXT-IMG-4).

## File name

`imageFileName(url, format, screenshot)`: the last part of the image's path, decoded, without control characters and
folder separators; with the format's extension if it has none; at most 255 characters (the end is kept);
`image.<ext>` when nothing is left; `screenshot.png` for screenshots.

## Outcomes (EXT-IMG-6)

| Server answer                                       | `SaveOutcome`                                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 201 `{item, storedAs?}`                             | `saved` (item URL `<origin>/items/<id>`, target, `compressedByServer`, `section`, `sectionGone`) |
| 404 `content.section-not-found`                     | sent again without the section, same key → `saved` with `sectionGone`                            |
| 200 `{duplicateOf}`                                 | `duplicate`; "Save anyway" resends with `duplicates=save`                                        |
| 200 `{duplicateOf: {collectionId}}` (API 1.5.0)     | `duplicate`, `hidden`, `itemUrl` `/items/<id>?in=collection&collectionId=<cid>` (CORE-HID-5)     |
| 503 `updates.update-in-progress`                    | `not-saved` (`updating`), can retry                                                              |
| 401                                                 | `signed-out` (the connection is marked)                                                          |
| no answer, `upload-in-progress`, other, `disk-full` | `not-saved`, can retry                                                                           |
| `too-large`, `unsupported`, `unreadable`            | `not-saved`, cannot retry                                                                        |
| `collection-not-found`                              | `not-saved` (`collection-gone`), cannot retry                                                    |
| name problems of a new collection                   | `name-problem` (the popup stays open)                                                            |

`sourceUrl` is sent only for `http(s)` pages. A `duplicate` names its collection only when the image is hidden from
the library (`duplicateOf.collectionId`, API 1.5.0).

What the message says comes from what the server accepted, never from the popup's choice alone: the collection and
section the server saved into (it refuses a missing one, so a `saved` answer means it used them; `sectionGone` when
it refused the section and the image went into the collection), `compressedByServer` from `storedAs`. A save into a
collection that was hidden when the popup opened gets `collectionUrl` (`/collections/<id>`, "Open Memes"); core's
answer does not say whether the image is hidden (requested in the PRD updates).

## Ports

| Port                   | Adapter                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `CollectionsApi`       | `HttpSavingApi` ([HTTP](../../../packages/adapters/docs/http.md#saving-images-httpsavingapi)) |
| `ImageLimitsReader`    | `HttpSavingApi` (below API 1.2.0)                                                             |
| `SaveOptionsReader`    | `HttpSavingApi` (API 1.2.0)                                                                   |
| `SectionsApi`          | `HttpSavingApi` (API 1.5.0)                                                                   |
| `ImageUploader`        | `HttpSavingApi`                                                                               |
| `PendingSaveStore`     | `IndexedDbPendingSaveStore` ([browser](../../../packages/adapters/docs/browser.md))           |
| `SavePreferencesStore` | `BrowserSavePreferencesStore`                                                                 |
| `ImageTools`           | `OffscreenImageTools` (dimensions, preview, crop)                                             |

## Tests

Unit tests next to the code with the fakes of `@magnest-ext/testing` (`fakeSavingWorld()`); names carry the story
ids. The whole flow with the browser parts: `apps/extension/src/background/saving/saving.test.ts`; end to end:
`e2e/specs/stub/saving.spec.ts` and `e2e/specs/core/saving.spec.ts`.
