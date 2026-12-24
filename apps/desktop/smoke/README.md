# Desktop smoke test (Linux)

Starts the real Tauri app (WebKitGTK) through `tauri-driver` (WebDriver) on a virtual display and runs
these scenarios, each with its own app and its own temporary `HOME`:

- `zip-roundtrip`: new item with a question, save as .zip, quit, start again, open it, the question is
  there. The recovery copy (the back-up of unsaved work, in `recovery/` in the app-data folder) exists
  before the save and is gone after it; no temporary file of the atomic write is left next to the file.
- `folder-save`: save as a folder, change the file and save again. The `.qti-editor-*` files (backup and
  journal) are seen while the save runs and are gone afterwards.
- `interrupted-save`: a folder that holds the journal and a backup of a cut-off save is opened: it is put
  back as it was, the author gets the notice, and no `.qti-editor-*` file is left.
- `citolab-preview`: Ctrl+F2 loads the preview player (iframe/blob). The page reports no Content-Security-Policy
  violation; a positive control checks that the listener does report a forbidden connection. Violations
  inside the iframe itself are out of reach (WebKitGTK offers no console to WebDriver).
- `open-external`: Help > QTI 3 specification starts `xdg-open` with the 1EdTech address. A fake `xdg-open`
  first in `PATH` writes its argument to a file.

Not covered: a second window. The app cannot open one yet (File > New window is marked "later").

The native Save and Open dialogs cannot be driven by WebDriver, and the Tauri build has no `nextPick`
hook (that exists only in the memory platform of the e2e build). The dialogs are therefore driven like a
user does it: `xdotool` focuses the GTK file chooser, Ctrl+L, the path, Return. The folder chooser starts in
"Recent", where it cannot enter a typed folder, so the test clicks "Home" in its sidebar first. Set
`QTI3_SMOKE_ONLY=name,name` to run some scenarios.

## Run it locally

Needs `xvfb-run`, `xwininfo` (x11-utils), `unzip` and the Tauri build dependencies (WebKitGTK 4.1).

```sh
# once: the tools go into a local folder, nothing is installed system-wide
apps/desktop/smoke/provision.sh /some/folder
export QTI3_SMOKE_TOOLS=/some/folder          # default: apps/desktop/smoke/.tools

# the app (debug build, no installer)
pnpm --filter @qti3-editor/desktop exec tauri build --debug --no-bundle

# the test (about 40 seconds)
xvfb-run -a pnpm --filter @qti3-editor/desktop smoke
```

`QTI3_SMOKE_APP` points at another binary (for example the release build); `QTI3_SMOKE_KEEP=1` keeps
the temporary home (app data and saved file) when the test fails. Everything the app writes goes to a
temporary `HOME`, so the real app data is never touched. The test sets `GDK_BACKEND=x11` so the app
opens on the virtual display, also in a session with Wayland (WSLg).

## What it does not cover

macOS and Windows (there is no WebDriver for WKWebView on macOS), the app menu, drag and drop.
The live marker in `recovery-live/` stays behind after a window close (it is a heartbeat file that
goes stale); the test does not assert on it.
