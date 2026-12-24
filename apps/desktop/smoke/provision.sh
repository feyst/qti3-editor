#!/usr/bin/env bash
# Puts the tools of the desktop smoke test into one local folder. Nothing is installed system-wide
# and no root is needed: the .deb files are downloaded (apt-get download) and unpacked into the
# folder, and tauri-driver is built with `cargo install --root`.
#
# Usage: smoke/provision.sh [tools-dir]     (default: smoke/.tools, which is git-ignored)
# Then:  export QTI3_SMOKE_TOOLS=<tools-dir>
#
# WebKitWebDriver must be the same version as the libwebkit2gtk-4.1 on the machine; both come from
# the same Ubuntu release, so download it from the same sources. Needs a package list (apt-get update
# has been run at some point) and network access for crates.io.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tools="$(mkdir -p "${1:-$here/.tools}" && cd "${1:-$here/.tools}" && pwd)"
mkdir -p "$tools/bin" "$tools/lib"

if [ ! -x "$tools/bin/WebKitWebDriver" ] || [ ! -x "$tools/bin/xdotool" ]; then
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' EXIT
  (cd "$work" && apt-get download webkit2gtk-driver xdotool libxdo3)
  for deb in "$work"/*.deb; do dpkg-deb -x "$deb" "$work/x"; done
  cp -f "$work/x/usr/bin/WebKitWebDriver" "$work/x/usr/bin/xdotool" "$tools/bin/"
  cp -f "$work"/x/usr/lib/*/libxdo.so* "$tools/lib/"
fi

if [ ! -x "$tools/bin/tauri-driver" ]; then
  cargo install tauri-driver --locked --root "$tools"
fi

echo "Tools ready in $tools"
