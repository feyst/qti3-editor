#!/bin/sh
# Builds ../index.html from the shell and the three scripts.
cd "$(dirname "$0")" && { cat shell.html catalog.js engine.js app.js; printf "</script>\n</body>\n</html>\n"; } > ../index.html
