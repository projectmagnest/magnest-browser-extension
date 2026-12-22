// Copies the PRD's design tokens (magnest-docs/design/tokens.json) into packages/ui and regenerates the CSS.
// Usage: pnpm sync:tokens [path to magnest-docs]   (default: ../magnest-docs)
// See packages/ui/docs/tokens.md.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const docs = resolve(process.argv[2] ?? join(root, '../magnest-docs'));
const source = join(docs, 'design/tokens.json');

if (!existsSync(source)) {
  console.error(`No tokens at ${source}. Pass the path to a magnest-docs (PRD) checkout.`);
  process.exit(1);
}
copyFileSync(source, join(root, 'packages/ui/src/tokens/tokens.json'));
console.log(`Copied ${source}.`);
execFileSync('pnpm', ['--filter', '@magnest-ext/ui', 'generate'], { cwd: root, stdio: 'inherit' });
