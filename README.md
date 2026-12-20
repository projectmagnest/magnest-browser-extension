# magnest-browser-extension

The Magnest browser extension: save images from web pages to your own Magnest server. Magnest is a self-hosted
system for collecting, organizing and sharing media ([product documentation](https://github.com/projectmagnest/magnest-prd)).
Chrome and Edge first, Firefox and Safari later.

- Documentation: [docs/index.md](docs/index.md)
- Architecture: [docs/architecture-overview.md](docs/architecture-overview.md)

## Requirements

- Node 26 and pnpm 12.30.1 (`corepack enable`)
- Docker, only for the E2E tests against the Magnest server

## Commands

```bash
pnpm install     # dependencies, generated API types and design tokens
pnpm dev         # development browser with the extension, reloads on changes
pnpm build       # packages for Chrome and Edge in apps/extension/.output/
pnpm check       # format, lint, types, architecture rules, tests, build, extension check
pnpm e2e         # Playwright end-to-end tests
```

Loading the extension by hand: [running locally](apps/extension/docs/running-locally.md).

## License

[MIT](LICENSE), as decided in the PRD ([licensing](https://github.com/projectmagnest/magnest-prd/blob/main/project/licensing.md)).
