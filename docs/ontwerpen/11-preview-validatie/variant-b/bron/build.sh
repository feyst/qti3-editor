#!/bin/sh
# Builds ../index.html from the parts in this folder. Run from anywhere: sh build.sh
# engine.js is the app's own engine (packages/qti-model) and player.js the preview player
# (qti-components), both made by build-engine.mjs.
set -e
D=$(cd "$(dirname "$0")" && pwd)
OUT="$D/../index.html"
{ cat "$D/head.html"; cat "$D/style.css"; echo '</style>'; echo '</head>'; echo '<body>'; cat "$D/body.html"; echo '<script>'; cat "$D/player.js"; echo '</script>'; echo '<script>'; cat "$D/engine.js"; echo; echo '</script>'; echo '<script>'; cat "$D/model.js" "$D/ui.js"; echo '</script>'; echo '</body>'; echo '</html>'; } > "$OUT"
echo "built $OUT"
