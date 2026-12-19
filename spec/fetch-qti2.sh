#!/usr/bin/env bash
# Downloads the official 1EdTech QTI 2.1 and 2.2 XSDs (for the QTI 2.x import, ADR 0063) into
# spec/xsd-qti2. These files are 1EdTech copyright and are not committed; see docs/bronnen.md.
#
# Usage: spec/fetch-qti2.sh [--force] [--verify]
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
node "$here/tools/fetch-qti2.mjs" "$@"
