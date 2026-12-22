#!/usr/bin/env bash
# Builds the extension for loading it by hand into Chrome or Edge, copies it to local-build/<browser> (a folder
# Finder shows, unlike .output) and prints how to load or reload it (apps/extension/docs/running-locally.md).
#
#   tooling/scripts/build-local.sh [--install] [--clean] [--edge]     or: pnpm build:local [-- options]
#
#   --install   run `pnpm install` first (done anyway when dependencies are missing or the lockfile changed)
#   --clean     remove the old build output first (local-build/ itself is always replaced)
#   --edge      print the steps for Edge instead of Chrome (both packages are always built)
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root"

install=false
clean=false
browser=chrome
for arg in "$@"; do
  case "$arg" in
    --install) install=true ;;
    --clean) clean=true ;;
    --edge) browser=edge ;;
    --) ;;
    -h | --help)
      sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (see --help)" >&2
      exit 2
      ;;
  esac
done

bold=$'\033[1m' green=$'\033[32m' yellow=$'\033[33m' reset=$'\033[0m'
[[ -t 1 ]] || { bold='' green='' yellow='' reset=''; }
step() { printf '\n%s==> %s%s\n' "$bold" "$1" "$reset"; }

# Node and pnpm: from the PATH, else magnest-core's Gradle download next to this repository.
if ! command -v pnpm >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1; then
  core_gradle="$root/../magnest-core/web/.gradle"
  node_bin="$(ls -d "$core_gradle"/nodejs/node-v26*/bin 2>/dev/null | tail -n 1 || true)"
  pnpm_bin="$(ls -d "$core_gradle"/pnpm/pnpm-v*/bin 2>/dev/null | tail -n 1 || true)"
  if [[ -n "$node_bin" && -n "$pnpm_bin" ]]; then
    export PATH="$node_bin:$pnpm_bin:$PATH"
    echo "Using Node and pnpm from magnest-core's Gradle download."
  else
    echo "Node 26 and pnpm are needed: see apps/extension/docs/running-locally.md#requirements" >&2
    exit 1
  fi
fi
wanted_node="$(cat .node-version)"
if [[ "$(node -v)" != "v${wanted_node%%.*}."* ]]; then
  echo "${yellow}Warning: Node $(node -v), the project uses $wanted_node (.node-version).${reset}"
fi

# Dependencies: install when missing or older than the lockfile.
if [[ ! -f node_modules/.pnpm/lock.yaml ]] || [[ pnpm-lock.yaml -nt node_modules/.pnpm/lock.yaml ]]; then
  install=true
fi
if $install; then
  step "Installing dependencies"
  pnpm install --frozen-lockfile
fi

output="$root/apps/extension/.output"
# Always the same folder: the browser derives the extension's id from it (see the tips below).
local_build="$root/local-build"
package="$local_build/$browser"
first_build=true
[[ -d "$package" ]] && first_build=false
if $clean; then
  step "Removing the old build"
  rm -rf "$output/chrome-mv3" "$output/edge-mv3"
fi

step "Building Chrome and Edge packages"
pnpm build

step "Checking the packages (permissions, no remote code)"
pnpm check:extension

step "Copying to local-build/"
for target in chrome edge; do
  rm -rf "${local_build:?}/$target"
  mkdir -p "$local_build"
  cp -R "$output/$target-mv3" "$local_build/$target"
done

version="$(node -p "require('$package/manifest.json').version")"
page="$browser://extensions"
name=Chrome
[[ "$browser" == edge ]] && name=Edge

cat <<EOF

${green}${bold}Built Magnest $version${reset}
  Chrome: $local_build/chrome
  Edge:   $local_build/edge

${bold}First time in $name${reset}$($first_build && echo ' (likely: there was no build before)')
  1. Open $page
  2. Turn on "Developer mode" (top right).
  3. "Load unpacked" and choose the folder (in the dialog, Cmd+Shift+G lets you paste the path):
     $package
  4. The settings page opens: enter your server's address. A local magnest-core answers at localhost:8080.

${bold}Already loaded: get the new version${reset}$($first_build || echo ' (likely)')
  1. Open $page
  2. Press the reload button (circular arrow) on the Magnest card.
  3. Close and reopen open Magnest pages (settings, popup): they still run the old code.

Tips
  - Reload, never "Remove": removing deletes the stored connection, and you have to connect again.
  - Keep loading from the same folder: $name derives the extension's id from it, and the stored
    connection and the address permissions you granted belong to that id. Loaded it from .output before?
    Remove that one and load local-build/$browser once; from then on, reload is enough.
  - Errors: "Errors" button on the card; the background: "Inspect views: service worker".
  - Working on the code? \`pnpm dev\` reloads a separate browser window on every change.
EOF
