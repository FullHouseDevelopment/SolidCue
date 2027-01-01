#!/usr/bin/env bash
# Mirror scripts/sync-android-assets.ps1 for Linux (GitHub Actions).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
assets="$root/android/app/src/main/assets"
rm -rf "$assets"
mkdir -p "$assets"
cp "$root/index.html" "$root/sw.js" "$root/manifest.webmanifest" "$assets/"
cp -R "$root/css" "$assets/css"
cp -R "$root/js" "$assets/js"
mkdir -p "$root/icons"
cp -R "$root/store/icons/." "$root/icons/"
cp -R "$root/store/icons" "$assets/icons"
cp -R "$root/fonts" "$assets/fonts"
python3 -m pip install --quiet Pillow
python3 "$root/scripts/generate-android-launcher.py"
