# Saving images

[Back to core](index.md)

PRD: [saving images from a page](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/saving-images.md)
(EXT-IMG-1 to 7). Files: `src/saving-images/`. Needs core API 1.1.0 (`POST /api/v1/images` with `Idempotency-Key`,
`screenshot`, `sourceUrl`; `GET /api/v1/images/limits`; `GET /api/v1/collection-names`).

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
- A screenshot is always sent as `original` (PNG) with `screenshot=true`; the quality switch is hidden
  (`modeSwitch: false`).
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

`checkLimits` compares bytes (`file-too-large`) and width × height (`too-many-pixels`) with `GET /images/limits`.

## Collections (EXT-IMG-2)

`collectionList(names, lastChosenId)`: Unsorted first, the last chosen collection second and selected (else
Unsorted), then the others in the server's order; names the server reserves (Unsorted, Magpie) are left out. Above
`SEARCH_ABOVE` (10) the popup shows a search field (`filterCollections`, case-insensitive, by part of the name).

`checkCollectionName(name, existing)` for "New collection": trimmed; `empty`; `too-long` above 100 characters
(code points, as the server counts); `reserved`; `taken` (ignoring case). The server checks again; its answers map
to the same problems. A new collection is created once per pending save, so a repeat never makes two.

The last chosen collection and the quality are remembered per server (`SavePreferencesStore`); the first quality is
`compressed` (`FIRST_MODE`, EXT-IMG-4). Not built: no switch when the admin turned originals off (CORE-IMG-16), and the
compression settings (CORE-IMG-14): magnest-core has neither yet.

## File name

`imageFileName(url, format, screenshot)`: the last part of the image's path, decoded, without control characters and
folder separators; with the format's extension if it has none; at most 255 characters (the end is kept);
`image.<ext>` when nothing is left; `screenshot.png` for screenshots.

## Outcomes (EXT-IMG-6)

| Server answer                                       | `SaveOutcome`                                             |
| --------------------------------------------------- | --------------------------------------------------------- |
| 201 `{item}`                                        | `saved` (item URL `<origin>/items/<id>`, target)          |
| 200 `{duplicateOf}`                                 | `duplicate`; "Save anyway" resends with `duplicates=save` |
| 401                                                 | `signed-out` (the connection is marked)                   |
| no answer, `upload-in-progress`, other, `disk-full` | `not-saved`, can retry                                    |
| `too-large`, `unsupported`, `unreadable`            | `not-saved`, cannot retry                                 |
| `collection-not-found`                              | `not-saved` (`collection-gone`), cannot retry             |
| name problems of a new collection                   | `name-problem` (the popup stays open)                     |

`sourceUrl` is sent only for `http(s)` pages. A `duplicate` does not say in which collection the image is: core's API
answers only the item id (a request to core is noted in the PRD updates).

## Ports

| Port                   | Adapter                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `CollectionsApi`       | `HttpSavingApi` ([HTTP](../../../packages/adapters/docs/http.md#saving-images-httpsavingapi)) |
| `ImageLimitsReader`    | `HttpSavingApi`                                                                               |
| `ImageUploader`        | `HttpSavingApi`                                                                               |
| `PendingSaveStore`     | `IndexedDbPendingSaveStore` ([browser](../../../packages/adapters/docs/browser.md))           |
| `SavePreferencesStore` | `BrowserSavePreferencesStore`                                                                 |
| `ImageTools`           | `OffscreenImageTools` (dimensions, preview, crop)                                             |

## Tests

Unit tests next to the code with the fakes of `@magnest-ext/testing` (`fakeSavingWorld()`); names carry the story
ids. The whole flow with the browser parts: `apps/extension/src/background/saving/saving.test.ts`; end to end:
`e2e/specs/stub/saving.spec.ts` and `e2e/specs/core/saving.spec.ts`.
