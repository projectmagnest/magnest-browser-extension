// Checks the built production packages (apps/extension/.output/<browser>-mv3) for what stores and users care about:
// only allowed permissions, no host access up front, no remote code, size budget.
// Usage: pnpm check:extension (after pnpm build). Rules and reasons: tooling/docs/quality-gates.md#extension-check.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const output = join(root, 'apps/extension/.output');
const targets = ['chrome-mv3', 'edge-mv3'];

// Every permission must have a reason in apps/extension/docs/manifest-and-permissions.md.
const ALLOWED_PERMISSIONS = new Set(['storage', 'identity', 'alarms', 'contextMenus', 'activeTab', 'scripting']);
const ALLOWED_OPTIONAL_PERMISSIONS = new Set([]);
const ALLOWED_OPTIONAL_HOSTS = new Set(['http://*/*', 'https://*/*']);
// The only page web pages may load: the save popup's frame (apps/extension/docs/in-page-ui.md), through a URL that changes per session.
const ALLOWED_WEB_ACCESSIBLE = { resources: ['save-popup.html'], matches: ['http://*/*', 'https://*/*'] };
// Browser icons (apps/extension/docs/manifest-and-permissions.md#icons): made by tooling/scripts/make-icons.sh into
// public/icon; the package must carry exactly these four, unchanged, so no old or missing icon ships.
const ICON_SIZES = [16, 32, 48, 128];
const ICON_SOURCE = join(root, 'apps/extension/public/icon');
const BUDGET_TOTAL_BYTES = 1_500_000;
const BUDGET_JS_BYTES = 450_000;

const REMOTE_CODE = [
  { pattern: /<script[^>]+src=["']https?:/i, what: 'script loaded from the network' },
  { pattern: /\bimportScripts\(\s*["'`]https?:/, what: 'importScripts from the network' },
  { pattern: /\bimport\(\s*["'`]https?:/, what: 'dynamic import from the network' },
  { pattern: /\beval\(/, what: 'eval()' },
  // The E2E test hook (src/background/index.ts) exists in `--mode e2e` builds only.
  { pattern: /magnestE2E/, what: 'the E2E test hook' },
];

const problems = [];
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

for (const target of targets) {
  const dir = join(output, target);
  const fail = (message) => problems.push(`${target}: ${message}`);
  if (!existsSync(join(dir, 'manifest.json'))) {
    fail('not built; run `pnpm build` first');
    continue;
  }
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));

  if (manifest.manifest_version !== 3) fail('manifest_version must be 3');
  for (const permission of manifest.permissions ?? []) {
    if (!ALLOWED_PERMISSIONS.has(permission)) fail(`permission "${permission}" is not in the allow-list`);
  }
  for (const permission of manifest.optional_permissions ?? []) {
    if (!ALLOWED_OPTIONAL_PERMISSIONS.has(permission)) fail(`optional permission "${permission}" is not allowed`);
  }
  for (const host of manifest.optional_host_permissions ?? []) {
    if (!ALLOWED_OPTIONAL_HOSTS.has(host)) fail(`optional host permission "${host}" is not allowed`);
  }
  if ((manifest.host_permissions ?? []).length > 0) {
    fail(`host_permissions must be empty in production (found ${manifest.host_permissions.join(', ')})`);
  }
  if ((manifest.content_scripts ?? []).length > 0) {
    fail('declared content_scripts need host access to every page; inject on demand with activeTab instead');
  }
  for (const entry of manifest.web_accessible_resources ?? []) {
    const same = (a = [], b = []) => a.length === b.length && a.every((item, i) => item === b[i]);
    if (
      !same(entry.resources, ALLOWED_WEB_ACCESSIBLE.resources) ||
      !same(entry.matches, ALLOWED_WEB_ACCESSIBLE.matches) ||
      entry.use_dynamic_url !== true
    ) {
      fail(
        `web_accessible_resources entry ${JSON.stringify(entry)} is not allowed (only save-popup.html, dynamic URL)`,
      );
    }
  }
  if (manifest.content_security_policy) fail('do not relax the default content security policy');
  if (manifest.externally_connectable) fail('externally_connectable is not allowed');

  const icons = manifest.icons ?? {};
  if (Object.keys(icons).join() !== ICON_SIZES.join()) fail(`icons must be ${ICON_SIZES.join(', ')} px`);
  for (const size of ICON_SIZES) {
    const file = join(dir, icons[size] ?? '');
    if (icons[size] !== `icon/${size}.png` || !existsSync(file)) {
      fail(`icon ${size} px missing (expected icon/${size}.png)`);
      continue;
    }
    const png = readFileSync(file);
    if (png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size)
      fail(`icon/${size}.png is not ${size} x ${size}`);
    if (!png.equals(readFileSync(join(ICON_SOURCE, `${size}.png`)))) fail(`icon/${size}.png differs from public/icon`);
  }
  const extraIcons = existsSync(join(dir, 'icon'))
    ? readdirSync(join(dir, 'icon')).filter((name) => !ICON_SIZES.some((size) => name === `${size}.png`))
    : [];
  if (extraIcons.length > 0) fail(`unexpected files in icon/: ${extraIcons.join(', ')}`);

  let total = 0;
  let js = 0;
  for (const file of files(dir)) {
    const size = statSync(file).size;
    total += size;
    if (file.endsWith('.js')) js += size;
    if (/\.(js|html)$/.test(file)) {
      const text = readFileSync(file, 'utf8');
      for (const { pattern, what } of REMOTE_CODE) {
        if (pattern.test(text)) fail(`${relative(dir, file)}: ${what}`);
      }
    }
  }
  if (total > BUDGET_TOTAL_BYTES) fail(`package is ${total} bytes, budget ${BUDGET_TOTAL_BYTES}`);
  if (js > BUDGET_JS_BYTES) fail(`JavaScript is ${js} bytes, budget ${BUDGET_JS_BYTES}`);
  console.log(`${target}: ${manifest.permissions?.join(', ') || 'no permissions'}; ${total} bytes (JS ${js})`);
}

if (problems.length > 0) {
  console.error(`\nExtension check failed:\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('Extension check passed.');
