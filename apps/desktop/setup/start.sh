#!/usr/bin/env bash
# One command that sets up the stores, the signatures and the updates (docs/release.md, ADR 0077), on Linux,
# in WSL and on a Mac:
#
#   bash <(curl -fsSL https://raw.githubusercontent.com/feyst/qti3-editor/main/apps/desktop/setup/start.sh)
#
# It gets what is missing (Node, the GitHub command line tool) into a folder of its own, not into the system,
# signs in to GitHub and starts setup.mjs. Names of parts can follow: updater appstore dmg microsoft.
# With --check it stops before GitHub: for the test in store.yml.
set -euo pipefail

export QTI3_SETUP_REPO=${QTI3_SETUP_REPO:-feyst/qti3-editor}
ref=${QTI3_SETUP_REF:-main}
base=${XDG_CACHE_HOME:-$HOME/.cache}/qti3-editor-setup
mkdir -p "$base"

case $(uname -m) in
  x86_64 | amd64) node_arch=x64 gh_arch=amd64 ;;
  arm64 | aarch64) node_arch=arm64 gh_arch=arm64 ;;
  *) echo "Stopped: no Node for $(uname -m)." >&2; exit 1 ;;
esac
case $(uname -s) in
  Linux) node_os=linux gh_file=linux_$gh_arch.tar.gz ;;
  Darwin) node_os=darwin gh_file=macOS_$gh_arch.zip ;;
  *) echo 'Stopped: use Linux, WSL or a Mac.' >&2; exit 1 ;;
esac

sha256() { if command -v sha256sum > /dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }

# get <url of the folder> <file> <url of the checksums> <folder to unpack to>
get() {
  local want
  want=$(curl -fsSL "$3" | awk -v f="$2" '$2 == f { print $1 }')
  curl -fsSL "$1/$2" -o "$base/$2"
  if [ -z "$want" ] || [ "$(sha256 "$base/$2")" != "$want" ]; then
    echo "Stopped: the download of $2 is damaged." >&2
    exit 1
  fi
  rm -rf "$4"
  mkdir -p "$4"
  case $2 in
    *.zip) unzip -q "$base/$2" -d "$4" ;;
    *) tar -xzf "$base/$2" -C "$4" ;;
  esac
  rm "$base/$2"
}

node_ok() { node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' > /dev/null 2>&1; }

if ! node_ok; then
  if ! ls "$base"/node/*/bin/node > /dev/null 2>&1; then
    echo 'Getting Node 24...'
    url=https://nodejs.org/dist/latest-v24.x
    file=$(curl -fsSL "$url/SHASUMS256.txt" | awk -v e="-$node_os-$node_arch.tar.gz" 'index($2, e) { print $2 }')
    get "$url" "$file" "$url/SHASUMS256.txt" "$base/node"
  fi
  PATH=$(dirname "$(ls "$base"/node/*/bin/node)"):$PATH
  node_ok || { echo 'Stopped: Node does not start.' >&2; exit 1; }
fi

if ! command -v gh > /dev/null; then
  if ! ls "$base"/gh/*/bin/gh > /dev/null 2>&1; then
    echo 'Getting the GitHub command line tool...'
    tag=$(curl -fsSLI -o /dev/null -w '%{url_effective}' https://github.com/cli/cli/releases/latest)
    tag=${tag##*/}
    url=https://github.com/cli/cli/releases/download/$tag
    get "$url" "gh_${tag#v}_$gh_file" "$url/gh_${tag#v}_checksums.txt" "$base/gh"
  fi
  PATH=$(dirname "$(ls "$base"/gh/*/bin/gh)"):$PATH
fi
export PATH

echo 'Getting the script...'
rm -rf "$base/app"
mkdir -p "$base/app"
curl -fsSL "https://github.com/$QTI3_SETUP_REPO/archive/$ref.tar.gz" | tar -xz -C "$base/app" --strip-components 1
cd "$base/app"
pnpm=$(node -p 'JSON.parse(require("fs").readFileSync("package.json", "utf8")).packageManager.split("+")[0]')
npx --yes "$pnpm" install --filter @qti3-editor/desktop --frozen-lockfile --ignore-scripts > "$base/install.log" 2>&1 ||
  { cat "$base/install.log" >&2; exit 1; }

if [ "${1:-}" != --check ] && ! gh auth status --hostname github.com > /dev/null 2>&1; then
  echo 'Sign in to GitHub in the browser.'
  # In WSL there is often no browser: use the one of Windows.
  if [ -x /mnt/c/Windows/explorer.exe ]; then export GH_BROWSER=/mnt/c/Windows/explorer.exe; fi
  gh auth login --hostname github.com --git-protocol https --web
fi
exec node apps/desktop/setup/setup.mjs "$@"
