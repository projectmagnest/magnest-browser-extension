#!/usr/bin/env bash
# The update test (docs/update-test.md): builds the E2E build of an older version (default: master) in a temporary
# git worktree, then runs the `update` project, which loads it, uses it, and updates it to the current build.
# Usage: scripts/update-e2e.sh [git ref]
set -euo pipefail
cd "$(dirname "$0")/.."

ref="${1:-master}"
base="$(mktemp -d "${TMPDIR:-/tmp}/magnest-ext-old-XXXXXX")"
work="$base/old"
cleanup() {
  git -C .. worktree remove --force "$work" >/dev/null 2>&1 || true
  rm -rf "$base"
}
trap cleanup EXIT

echo "Building the old version ($ref) in $work"
git -C .. worktree add --detach "$work" "$ref" >/dev/null
(cd "$work" && pnpm install --frozen-lockfile --prefer-offline >/dev/null && pnpm --filter @magnest-ext/extension build:e2e >/dev/null)

MAGNEST_E2E_OLD_BUILD="$work/apps/extension/.output/chrome-mv3-e2e" pnpm exec playwright test --project update
