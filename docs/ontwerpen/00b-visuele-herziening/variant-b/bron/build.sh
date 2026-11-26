#!/bin/sh
# Generates bron/tokens.css from ../tokens.json with the UNCHANGED packages/ui/scripts/build-tokens.mjs
# (proves the tokens are usable by it), then checks contrast. Run from anywhere: sh build.sh
set -e
B=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$B/../../../../.." && pwd)
T=$(mktemp -d)
mkdir -p "$T/scripts" "$T/src/tokens"
cp "$ROOT/packages/ui/scripts/build-tokens.mjs" "$T/scripts/"
cp "$B/../tokens.json" "$T/src/tokens/tokens.json"
node "$T/scripts/build-tokens.mjs" >/dev/null
cp "$T/src/tokens/tokens.css" "$B/tokens.css"
node "$B/contrast.mjs" >/dev/null
echo "built $B/tokens.css"
