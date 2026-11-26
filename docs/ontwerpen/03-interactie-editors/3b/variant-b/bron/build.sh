#!/bin/sh
# Builds ../index.html from the parts in this folder. Run from anywhere: sh build.sh
D=$(cd "$(dirname "$0")" && pwd)
OUT="$D/../index.html"
{ cat "$D/head.html"; cat "$D/base.css"; cat "$D/extra.css"; echo '</style>'; echo '</head>'; echo '<body>'; cat "$D/icons.svg"; cat "$D/body.html"; echo '<script>'; cat "$D/pics.js" "$D/app.js"; echo '</script>'; echo '</body>'; echo '</html>'; } > "$OUT"
echo "built $OUT"
