#!/bin/bash
# Saves from the app in the App Sandbox through the real macOS save panel, and saves again over the
# same file (ADR 0074). The second save is the one the sandbox makes hard: only the picked file may be
# written, nothing next to it. For a Mac on GitHub Actions: it types into the front window.
#
#   store/mac-save-test.sh <the signed .app> <folder for the screenshots>
set -euo pipefail
app=$1 shots=$2
folder=/Users/Shared/qti3-store-test
rm -rf "$folder"
mkdir -p "$folder" "$shots"

events() { osascript -e "tell application \"System Events\" to $1"; }
shot() { screencapture -x "$shots/$1.png" || true; }
fail() {
  shot failed
  ls -la "$folder"
  echo "::error::$1"
  exit 1
}
# Waits up to 30 s until the saved package has the text.
saved() {
  for _ in $(seq 30); do
    if unzip -p "$folder/leaf.zip" question.xml 2> /dev/null | grep -q "$1"; then return; fi
    sleep 1
  done
  fail "leaf.zip does not have \"$1\""
}

open "$app"
sleep 20
pgrep -fl qti3-editor-desktop || fail 'The app does not run'
test -d "$HOME/Library/Containers/org.qti3editor.desktop/Data" || fail 'The app does not run in the sandbox'
events 'set frontmost of (first process whose name is "qti3-editor-desktop") to true'
shot 1-start

events 'key code 36' # Return: the first tile, a new item
sleep 3
events 'keystroke "Alpha"'
sleep 1
shot 2-typed

events 'keystroke "s" using command down'
sleep 5
events 'keystroke "a" using command down'
events 'keystroke "leaf"'
events 'keystroke "g" using {command down, shift down}'
sleep 2
events "keystroke \"$folder\""
sleep 1
events 'key code 36'
sleep 2
shot 3-panel
events 'key code 36'
saved Alpha
shot 4-saved
echo 'Saved through the save panel'

events 'keystroke " Beta"'
sleep 1
events 'keystroke "s" using command down'
saved Beta
shot 5-saved-again
echo 'Saved again over the same file'
test "$(ls -A "$folder")" = leaf.zip || fail 'A file is left next to the package'
