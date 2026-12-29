# In-page UI

[Back to extension](index.md)

The save popup and the message after saving (EXT-IMG-1, 3, 6, 7) appear on the web page, at the top right as in
the PRD mockups. They are the **extension page `save-popup.html` in a frame** on the page, not React rendered into
the page.

## How it works

1. "Save to Magnest" is clicked (`contextMenus`); the background reads the image and stores a pending save.
2. The background injects `content-scripts/save-frame.js` into the top frame of the tab (`scripting.executeScript`,
   allowed by the click through `activeTab`) and sends it `{type: 'magnest:show-save', save: <id>}`.
3. The script (`src/entrypoints/save-frame.content.ts`, a few KB, no React) adds a `<div>` with a **closed shadow
   root** holding an `<iframe src="chrome-extension://…/save-popup.html?save=<id>">`, fixed at the top right with
   the highest `z-index`. A second click replaces the frame.
4. The page in the frame (`src/entrypoints/save-popup`, `features/saving-images/SaveFrame.tsx`) asks the background
   for the save (`getSave`) and shows it. It tells the script its size (`{type: 'magnest:frame', kind: 'size'}`)
   whenever it changes, and `kind: 'close'` to remove the frame. The script accepts these only from its own frame
   (`event.source === frame.contentWindow`).
5. The page keeps a port to the background (`magnest-save:<id>`); when the port closes (frame removed, tab closed,
   page left) the background cancels the pending save. The page reconnects when the service worker restarts.

The section choice (EXT-IMG-2, API 1.5.0, `SectionChoice.tsx`) is mounted once per chosen collection, so it starts
with "No section" every time. It asks `getSections` only after the choice rested `SECTIONS_REST_MS` (150 ms, so
moving through the collections with the arrow keys asks nothing), shows nothing while loading or when there are no
sections, and never holds "Save" back. Its answers are cached per collection id (TanStack Query), so an answer for
another collection never shows. Above ten sections the shared `SearchField` (also used for the collections: typing
chooses the first match, arrows move and wrap) filters the `<select>`. If loading fails it says so, with "Try again".

The frame is transparent: the page in it is drawn with `mountPage(…, {frame: true})` (no page background), and the
`<iframe>` has `color-scheme: dark` like the page inside (Chrome paints an opaque background when the two differ).
The frame keeps a margin around the card so its shadow is not cut off.

## Why a frame (decided during EXT-IMG-1)

- The page's CSS and scripts cannot reach inside it: no Shadow DOM style leaks, no fonts to add to the page
  (`@font-face` does not work in a shadow root), no page script reading the user's collections.
- It is an ordinary extension page: the same React, TanStack Query, texts and fonts as the toolbar popup, and the same
  `ExtensionServices`, so component tests are the same too.
- The script injected into pages stays tiny; the JS budget (`check-extension.mjs`) counts the frame's page once.

Costs, accepted:

- `save-popup.html` is a web-accessible resource. It is limited to `http(s)` pages, and `use_dynamic_url` changes its
  URL per browser session, so pages cannot detect the extension by loading it.
- A frame depends on the browser letting extension frames through page policies. Chrome and Edge do: a page with
  `Content-Security-Policy: frame-src 'none'` still shows the popup (E2E test "works on a page whose
  Content-Security-Policy forbids frames").

## Pages the extension cannot run on

`chrome://` pages, the Web Store, PDFs in the viewer and other extensions' pages refuse scripts. The background then
opens the toolbar popup with "Magnest cannot save images from this page." (`toolbarNotice` in `storage.session`).

## Images in frames

When the image is in a frame of another site, the background looks for the frame in the top page
(`locateFrame`). If found, the screenshot is the visible part of the image inside the frame's box; otherwise the popup
says the image cannot be saved from there.
