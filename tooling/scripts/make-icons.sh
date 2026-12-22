#!/usr/bin/env bash
# Renders apps/extension/assets/icon.svg to the PNG sizes browsers need (public/icon/<size>.png, picked up by WXT).
# Needs rsvg-convert (macOS: brew install librsvg). Run after changing the SVG; the PNGs are committed.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$root/apps/extension/public/icon"
mkdir -p "$out"
for size in 16 32 48 128; do
  rsvg-convert -w "$size" -h "$size" "$root/apps/extension/assets/icon.svg" -o "$out/$size.png"
done
echo "Icons written to $out"
