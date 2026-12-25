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
- `pci-sandbox`: a package folder with a custom question (PCI) whose module loads a file next to it;
  Ctrl+F2, Run the module. The frame is sandboxed and loads `qti-pci://localhost/` (ADR 0071); the
  module runs, loads its neighbour, and finds the storage of the app, `parent`, the IPC of Tauri and
  the files of the app closed. The storage of the app is unchanged.
- `test-preview` (`test-preview.mjs`): a package folder with a test of two questions, one with a picture
  (`img`) and one with a picture as `object`; Try the test shows "Question 1 of 2" with the picture
  loaded, then question 2 with its picture (the `object` shown as `img`, `object-src 'none'`), and the page reports no Content-Security-Policy violation (H1: the items
  come from `blob:` addresses, connect-src).
- `updater-menu` (`updater.mjs`): with `QTI3_SMOKE_UPDATER=on` and an app built with
  `--features updater --config src-tauri/tauri.updater.conf.json`, Help has "Check for updates…" and
  it opens the window, whose check ends with a message (the placeholder endpoint fails; the app
  stays). Without it, Help has no such item and `window.__QTI3_UPDATER__` is not set.
- `loose-pictures` (`loose-pictures.mjs`): a question opened as one `.xml` shows the picture in
  `images/` next to it on its page, and no note says it is missing (`read_beside`, ADR 0004).
- `open-external`: Help > QTI 3 specification starts `xdg-open` with the 1EdTech address. A fake `xdg-open`
  first in `PATH` writes its argument to a file.

Two windows (`two-windows.mjs`, File > New window). Exit: `exit-clean`, `exit-discard-both` (each window
asks in turn and has the focus; no recovery copy and nothing "Recovered" afterwards), `exit-cancel` and
`exit-cancel-first`, `exit-save-as` (Cancel in the native Save as stops Exit, choosing a file saves and ends),
`exit-while-loading`. Recovery after the app is killed (ADR 0013, ADR 0059): `recovery-both-once`,
`recovery-old-list`, `recovery-discard-old-list`, `recovery-hidden-window`, `recovery-drafts-same-file`,
`recovery-draft-twice`. `recovery-then-exit`: a recovered package is not in its file, so Ctrl+Q asks before anything is typed, and
Save writes the recovered change.
These wait for the 20 s heartbeat to go stale, so they take minutes.

The close button of a window: `close-button-clean`, `close-button-cancel-dont-save`, `close-button-save`,
`close-button-two-windows`. There is no window manager on the virtual display, so `wmclose.py` sends the
message one would send (WM_DELETE_WINDOW); WebDriver's "close window" destroys the window without asking.

Not covered here: a real
minimise (`recovery-hidden-window` unmaps the window instead).

Save of an unsaved document and File > Save as folder… open the native dialog at once (no dialog of the app first). The native Save and Open dialogs cannot be driven by WebDriver, and the Tauri build has no `nextPick`
hook (that exists only in the memory platform of the e2e build). The dialogs are therefore driven like a
user does it: `xdotool` focuses the GTK file chooser, Ctrl+L, the path, Return. The folder chooser starts in
"Recent", where it cannot enter a typed folder, so the test clicks "Home" in its sidebar first. Set
`QTI3_SMOKE_ONLY=name,name` to run some scenarios, or `QTI3_SMOKE_SHARD=k/n` to run part `k` of `n` (CI runs
three parts as jobs side by side).

## Run it locally

Needs `python3` with libX11, `xvfb-run`, `xwininfo` (x11-utils), `unzip` and the Tauri build dependencies (WebKitGTK 4.1).

```sh
# once: the tools go into a local folder, nothing is installed system-wide
apps/desktop/smoke/provision.sh /some/folder
export QTI3_SMOKE_TOOLS=/some/folder          # default: apps/desktop/smoke/.tools

# the app (debug build, no installer)
pnpm --filter @qti3-editor/desktop exec tauri build --debug --no-bundle

# the test (about 12 minutes; about 5 per shard of three)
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
