# Extension app (`apps/extension`)

[Back to documentation](../../../docs/index.md)

Status: connecting, the toolbar popup's header and saving images built; the queue is next. The WXT app that becomes the browser packages: entrypoints, the background composition
root, messaging between UI and background, UI features and texts.

## Pages

- [Structure](structure.md): folders, features, what goes where, WXT caveats
- [Messaging](messaging.md): how UI code talks to the background
- [Manifest and permissions](manifest-and-permissions.md): every permission and why
- [In-page UI](in-page-ui.md): the save popup as an extension page in a frame on the web page
- [Texts (i18n)](i18n.md): where user-visible text lives
- [Running locally](running-locally.md): Node, building, loading the extension, dev mode

## Built so far

| Feature                                                                                                              | Stories               | What                                                                                                                                                                                                                                                                                                                     | Files                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Connecting](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/connecting.md)       | EXT-CONN-1 to 5       | Connect page, the server's sign-in window (code flow, PKCE), identity proof, several addresses, local-address hint, sign out, change server                                                                                                                                                                              | `src/features/connecting/`, `src/background/`, `src/entrypoints/options/`                                                                                      |
| [Toolbar popup](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/queue.md)         | EXT-QUEUE-1, 5 (part) | Not connected, connected, unreachable, signed out; "Magnest cannot save images from this page" after the menu on such a page. Not yet: the queue                                                                                                                                                                         | `src/features/queue/`, `src/entrypoints/popup/`                                                                                                                |
| [Saving images](https://github.com/projectmagnest/magnest-prd/blob/main/features/browser-extension/saving-images.md) | EXT-IMG-1 to 7        | "Save to Magnest" on images; the popup on the page ([in-page UI](in-page-ui.md)) with collections, search, new collection, quality; screenshots when the site refuses the file or its format cannot be saved; "Get the original" (permission window); the message after saving with Open, Save anyway, Try again; limits | `src/features/saving-images/`, `src/background/saving/`, `src/entrypoints/save-popup/`, `src/entrypoints/permission/`, `src/entrypoints/save-frame.content.ts` |

Differences from the PRD and its mockups, on purpose:

- While not connected, the toolbar button opens a small popup with "Connect to a server" instead of the connect page
  directly. The PRD wants both to lead to the same page; the popup does after one click.
- The intro line on the connect page uses `text-muted`: the mockup's `#B4BED3` is not a UI kit token.
- Saving images, until the queue (EXT-QUEUE) exists: an image is sent at once when "Save" is pressed; when the server
  does not answer, the message offers "Try again" instead of keeping it in a queue. A server that cannot be reached
  when the popup opens shows that in the popup.
- "Already in your library" does not name the collection: core's API answers only the item id.
- "Get the original" asks once for access to all websites (not the image's site only), so later saves read originals
  everywhere; the hint under it says so.
- The compressed hint does not name a size ("Smaller file, high quality. The original is not kept.").

Not built yet, waiting for magnest-core (it has neither setting yet):

- EXT-IMG-4: the size and quality of compressed images from the user's settings (the server compresses with its own
  fixed setting), and hiding the switch when the admin turned originals off (CORE-IMG-14, 16).

## Tests

| Level       | Files                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Component   | `src/features/connecting/*.test.tsx`, `src/features/queue/ToolbarPopup.test.tsx`, `src/features/saving-images/*.test.tsx`                                     |
| Integration | `src/background/container.test.ts`, `src/background/saving/saving.test.ts` (real use cases and adapters, fake storage and IndexedDB, MSW, fake browser parts) |
| E2E         | `e2e/specs/stub/connecting.spec.ts`, `e2e/specs/stub/saving.spec.ts`, `e2e/specs/core/connecting.spec.ts`, `e2e/specs/core/saving.spec.ts`                    |
