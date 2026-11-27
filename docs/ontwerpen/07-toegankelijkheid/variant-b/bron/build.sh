#!/bin/sh
# Builds ../index.html from the parts in this folder. Run from anywhere: sh build.sh
set -e
D=$(cd "$(dirname "$0")" && pwd)
OUT="$D/../index.html"
{ cat "$D/head.html"; cat "$D/style.css"; echo '</style>'; echo '</head>'; echo '<body>'; cat "$D/body.html"; echo '<script>'; cat "$D/model.js" "$D/ui.js"; echo '</script>'; echo '</body>'; echo '</html>'; } > "$OUT"
echo "built $OUT"
