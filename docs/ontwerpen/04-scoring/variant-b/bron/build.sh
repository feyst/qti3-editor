#!/bin/sh
# Builds ../index.html from the parts in this folder. Run from anywhere: sh build.sh
# engine.js is the app's own response-processing engine (packages/qti-model), bundled by build-engine.mjs.
set -e
D=$(cd "$(dirname "$0")" && pwd)
OUT="$D/../index.html"
{ cat "$D/head.html"; cat "$D/style.css"; echo '</style>'; echo '</head>'; echo '<body>'; cat "$D/body.html"; echo '<script>'; cat "$D/engine.js"; echo; echo '</script>'; echo '<script>'; cat "$D/catalog.js" "$D/model.js" "$D/ui.js"; echo '</script>'; echo '</body>'; echo '</html>'; } > "$OUT"
echo "built $OUT"
