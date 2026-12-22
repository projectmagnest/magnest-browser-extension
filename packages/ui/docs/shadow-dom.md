# In-page UI and Shadow DOM

[Back to ui](index.md)

The save popup and the message after saving are an extension page in a frame on the web page
([in-page UI](../../../apps/extension/docs/in-page-ui.md)), so UI kit components need nothing special there: the
page's CSS cannot reach into the frame, and tokens, base styles and fonts load as on any extension page.

What the kit does for it:

- `Card`: the popup's surface (border, radius, shadow from the tokens); `compact` for the message after saving.
- `Toast`: icon, text and actions of the message after saving; `inline` keeps one action on the text's line.
- `ChoiceList`, `SegmentedSwitch`: the collection list and the quality switch, keyboard-first (arrow keys).
- Pages in a frame have a transparent background (`mountPage(…, {frame: true})` in the extension app).

A Shadow DOM is used only by the content script that places the frame (a closed shadow root around the
`<iframe>`); it holds no UI kit components.
