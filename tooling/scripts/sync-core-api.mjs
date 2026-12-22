// Copies magnest-core's OpenAPI description into packages/api-client/spec/openapi and records where it came from.
// Usage: pnpm sync:core-api [path to magnest-core]   (default: ../magnest-core)
// See packages/api-client/docs/syncing-core-api.md.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const core = resolve(process.argv[2] ?? join(root, '../magnest-core'));
const source = join(core, 'api-spec/src/main/openapi');
const target = join(root, 'packages/api-client/spec/openapi');

if (!existsSync(join(source, 'magnest-api.yaml'))) {
  console.error(`No OpenAPI description at ${source}. Pass the path to a magnest-core checkout.`);
  process.exit(1);
}

const git = (...args) => {
  try {
    return execFileSync('git', ['-C', core, ...args], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
};
const apiVersion = /^\s{2}version:\s*(\S+)/m.exec(readFileSync(join(source, 'magnest-api.yaml'), 'utf8'))?.[1];
const commit = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'api-spec/src/main/openapi') !== '';

rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true });
writeFileSync(
  join(root, 'packages/api-client/spec/SOURCE.md'),
  `# Source of the vendored API description

Copied by \`pnpm sync:core-api\`. Do not edit the files in \`openapi/\` by hand.

| Field | Value |
| --- | --- |
| Repository | magnest-core (\`api-spec/src/main/openapi\`) |
| API version (\`info.version\`) | ${apiVersion ?? 'unknown'} |
| Commit | ${commit}${dirty ? ' (with uncommitted changes in api-spec)' : ''} |
| Synced on | ${new Date().toISOString().slice(0, 10)} |
`,
);
console.log(`Copied API ${apiVersion} from ${core} (${commit}${dirty ? ', dirty' : ''}).`);
execFileSync('pnpm', ['--filter', '@magnest-ext/api-client', 'generate'], { cwd: root, stdio: 'inherit' });
