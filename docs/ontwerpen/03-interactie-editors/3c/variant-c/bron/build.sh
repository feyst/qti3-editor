#!/bin/sh
# Builds ../index.html from the shell and the script.
cd "$(dirname "$0")" && { cat shell.html app.js; printf "</script>\n</body>\n</html>\n"; } > ../index.html
