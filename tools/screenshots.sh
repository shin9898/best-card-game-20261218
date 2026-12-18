#!/bin/sh
# Takes the entry's four screenshots with headless Chrome from game/index.html's ?shot= scenes, each a real render
# of the game's own code, and saves them as JPEG under screenshots/ (the first by name is the cover).
# Run from the repository root on macOS: sh tools/screenshots.sh
set -eu
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/lanternfall.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$ROOT/screenshots"
for pair in 1-title:title 2-duel:play 3-victory:win 4-defeat:loss; do
  name="${pair%%:*}"
  shot="${pair#*:}"
  "$CHROME" --headless=new --disable-gpu --no-first-run --no-default-browser-check \
    --user-data-dir="$WORK/profile" --window-size=1280,800 --hide-scrollbars \
    --virtual-time-budget=2000 --screenshot="$WORK/$name.png" \
    "file://$ROOT/game/index.html?shot=$shot&seed=1"
  sips -s format jpeg -s formatOptions 86 "$WORK/$name.png" --out "$ROOT/screenshots/$name.jpg" >/dev/null
  echo "screenshots/$name.jpg ($shot)"
done
