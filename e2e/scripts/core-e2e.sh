#!/usr/bin/env bash
# Runs the `core` E2E suite against magnest-core's Docker image (see docs/against-core.md).
# With MAGNEST_E2E_CORE_URL set, uses that running server instead and starts nothing.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -n "${MAGNEST_E2E_CORE_URL:-}" ]]; then
  exec pnpm exec playwright test --project core --workers 1 "$@"
fi

compose=(docker compose -f core/compose.yaml)
trap '"${compose[@]}" down -v --remove-orphans >/dev/null 2>&1 || true' EXIT
"${compose[@]}" up -d --wait
# One server for all files: one test at a time (signing out in Settings › Devices ends every extension's access).
pnpm exec playwright test --project core --workers 1 "$@"
