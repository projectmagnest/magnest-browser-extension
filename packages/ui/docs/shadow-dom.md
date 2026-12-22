# In-page UI and Shadow DOM

[Back to ui](index.md)

Status: **planned** (save popup, saved message, EXT-IMG). Rules decided now:

- In-page UI is injected on demand after the user's right-click (`activeTab` + `scripting`), never through a
  content script declared for every page ([manifest](../../../apps/extension/docs/manifest-and-permissions.md)).
- It renders inside a shadow root (WXT `createShadowRootUi`), so the page's CSS cannot change it and its CSS
  cannot change the page. Tokens use `:host`; base styles are scoped to `.mn-root`.
- `@font-face` does not work inside a shadow root: the fonts (`styles/fonts.css`) are added to the page document
  once, under unique family names if they would clash.
- High `z-index`, `position: fixed`, keyboard focus kept inside the popup, Escape closes it (EXT-IMG-3).
