# UI kit (`packages/ui`)

[Back to documentation](../../../docs/index.md)

React components and styles from the PRD's [UI kit](https://github.com/projectmagnest/magnest-prd/blob/main/design/ui-kit.md), shared by every page of the extension,
the save popup on web pages included. Presentational only: no texts, no data, no i18n, no core (rule R6). Texts come in as
props.

| Component         | Use                                                                                                                                                                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`          | Primary / secondary / quiet / danger buttons, 44 px (36 px `small`)                                                                                                                                                                      |
| `TextField`       | Label, 44 px input, hint or error (`aria-invalid`, `aria-describedby`)                                                                                                                                                                   |
| `Logo`            | The Magnest mark and the product name ([logo](#logo)); 28 px mark, `small`: 24 px for the toolbar popup                                                                                                                                  |
| `PanelPage`       | A full page with one centered 520 px card (connect, connected mockups); `wide`: 720 px, top-aligned (settings)                                                                                                                           |
| `StatusLine`      | Coloured dot with a bold line and a muted line (toolbar popup states)                                                                                                                                                                    |
| `Icon`            | Line icons: `arrow-up`, `arrow-down`, `trash`, `settings`, `check-circle`, `info`, `plus`, `eye-off`; decorative (`aria-hidden`)                                                                                                         |
| `IconButton`      | 36 px button with an icon; the label (prop) is its accessible name and tooltip                                                                                                                                                           |
| `Notice`          | Box with an icon, text and actions; `tone` `warning` (local-address hint, screenshot) or `danger` (limits)                                                                                                                               |
| `Card`            | The surface of the save popup and its message (border, radius, shadow); `compact` for messages                                                                                                                                           |
| `ChoiceList`      | Radio list in a framed box (collections), arrow keys, scrolls the chosen entry into view; `ChoiceListAction` row; a `tag` per entry (the "Hidden" pill: `--border` background, `--text-muted` text; the mockup's #B4BED3 is not a token) |
| `SegmentedSwitch` | Two or more options as one switch (Original / Compressed), a radio group                                                                                                                                                                 |
| `Toast`           | The message after saving: tone icon (`success`, `info`, `warning`, `danger`, `busy`), text in body size, actions (`inline` for one action on the text's line)                                                                            |

`Button` and `TextField` are taken from magnest-core's web app, so both look the same.

| Styles                             | Use                                                             |
| ---------------------------------- | --------------------------------------------------------------- |
| `@magnest-ext/ui/styles/page.css`  | Extension pages: fonts, tokens, base styles, page background    |
| `src/styles/base.css`              | Base element styles scoped to `.mn-root` (pages and in-page UI) |
| `@magnest-ext/ui/styles/fonts.css` | Self-hosted fonts (latin subsets)                               |

## Logo

The mark is the PRD's logo (`design/logo/magnest-logo-white.svg`, [ui-kit.md,
Logo](https://github.com/projectmagnest/magnest-prd/blob/main/design/ui-kit.md#logo)): white, on its own, without a
tile or frame. Its path is copied unchanged into `src/components/magnest-mark.ts`, the only copy in the UI code
(exported as `MAGNEST_MARK_PATH` / `MAGNEST_MARK_VIEWBOX`; the browser icon source has its own copy, checked by a
test: [icons](../../../apps/extension/docs/manifest-and-permissions.md#icons)).

- Sizes as in the mockups: 28 px next to the 20 px name on pages (connect, connected, settings), 24 px next to the
  18 px name in the toolbar popup; 10 px gap.
- The mark is decorative (`aria-hidden`, no title): screen readers read the name once.
- Its white `#FFFFFF` is the one hex colour in the kit: it is the colour of the PRD's logo file, not a UI colour, and
  there is no white token (`--text` is `#E9EDF5`).

- [Tokens](tokens.md): where the design tokens come from
- [In-page UI and Shadow DOM](shadow-dom.md): what the kit does for the popup on web pages
