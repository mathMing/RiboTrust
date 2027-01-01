#!/usr/bin/env bash
# Run from a clean Linux checkout after npm ci. Output must be outside the tree.
set -euo pipefail
dest=$(realpath -m "${1:?pass a new output directory}")
[[ "$dest" != "$PWD" && "$dest" != "$PWD/"* && ! -e "$dest" ]]
export NEXT_TELEMETRY_DISABLED=1 RIBOTRUST_CLOUD_BUILD=1
node -e 'require("node:sqlite"); if (process.platform !== "linux" || process.arch !== "x64") process.exit(1)'
npm run build
mkdir -p "$dest/.next" "$dest/scripts"
cp -a .next/standalone/. "$dest/"
cp -a .next/static "$dest/.next/"
cp -a public db licenses "$dest/"
cp scripts/database.mjs "$dest/scripts/"
cp -L "$(command -v node)" "$dest/node"
test -s "$dest/server.js" && test -s "$dest/db/001_initial.sql"
if find "$dest" \( -name '.env*' -o -name '*.sqlite*' -o -name '*.pem' -o -name '*.key' \) -print -quit | grep -q .; then
  echo "Refusing to package runtime or private files" >&2
  exit 1
fi
test ! -e "$dest/data"
cd "$dest"
./node -e 'require("next");require("node:sqlite")'
du -sh .
