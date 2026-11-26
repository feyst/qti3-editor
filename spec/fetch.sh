#!/usr/bin/env bash
# Downloads the official 1EdTech QTI 3.0 XSDs, spec documents and examples into
# spec/xsd, spec/docs and spec/examples. These files are 1EdTech copyright and are not
# committed to this MIT repository; see docs/bronnen.md.
#
# Usage: spec/fetch.sh [--force] [--verify] [--no-docs] [--no-examples]
#   --force   re-download everything
#   --verify  re-download and fail if a checksum differs from spec/sources.lock.json
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ ! -d "$here/tools/node_modules" ]; then
  npm --prefix "$here/tools" ci --no-audit --no-fund
fi
node "$here/tools/fetch-sources.mjs" "$@"
