# Tokens

[Back to ui](index.md)

- `src/tokens/tokens.json` is a copy of the PRD's [`design/tokens.json`](https://github.com/projectmagnest/magnest-prd/blob/main/design/tokens.json). Update it with
  `pnpm sync:tokens` (from `../magnest-docs`, or pass a path); never edit it here.
- `pnpm generate` (also after `pnpm install`) writes `src/tokens/generated/tokens.css`: CSS variables for colours,
  spacing, radii, shadows and type (`--primary`, `--space-4`, `--type-h1-size`, ...). Not committed.
- The selector is `:root, :host`, so the variables work on extension pages and inside shadow roots.
- CSS Modules use only these variables; no hex values. A colour the mockups use without a token is replaced by the
  nearest token and noted in the owning module's docs.
