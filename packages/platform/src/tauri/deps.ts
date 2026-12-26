/**
 * The Tauri plugin calls that the platform uses, as an interface. `real-deps.ts` binds them to
 * the official plugins; tests pass an in-memory implementation.
 */

import type { BesideFile, MenuItemModel, UpdateInfo } from '../types';

export interface TauriFsEntry {
  readonly name: string;
  readonly isDirectory: boolean;
  readonly isFile: boolean;
  /** A symbolic link (the plugin does not follow it: it is neither file nor folder). */
  readonly isSymlink?: boolean;
}

export interface TauriFs {
  /** `base` set: path is relative to the app-data folder; otherwise absolute. */
  readFile(path: string, base?: 'appData'): Promise<Uint8Array>;
  writeFile(path: string, data: Uint8Array, base?: 'appData'): Promise<void>;
  /**
   * Writes a file (an absolute path, or relative to the app-data folder with `base`) in one step that cannot leave half a file: the bytes go to a temporary
   * file next to the target, are flushed, and replace the target by a rename (Rust command
   * `write_file_atomic`, which checks the fs scope itself). Either the old file or the whole new one
   * is there afterwards, also after a crash or a full disk.
   */
  writeFileAtomic(path: string, data: Uint8Array, base?: 'appData'): Promise<void>;
  readDir(path: string, base?: 'appData'): Promise<readonly TauriFsEntry[]>;
  mkdir(path: string, base?: 'appData'): Promise<void>;
  remove(path: string, base?: 'appData'): Promise<void>;
  exists(path: string, base?: 'appData'): Promise<boolean>;
}

export interface TauriDialogFilter {
  readonly name: string;
  readonly extensions: readonly string[];
}

export interface TauriDialog {
  /** The dialog plugin adds the chosen path to the fs scope. `recursive` for folders. */
  open(options: {
    readonly title?: string;
    readonly directory?: boolean;
    readonly recursive?: boolean;
    readonly defaultPath?: string;
    readonly filters?: readonly TauriDialogFilter[];
  }): Promise<string | null>;
  save(options: {
    readonly title?: string;
    readonly defaultPath?: string;
    readonly filters?: readonly TauriDialogFilter[];
  }): Promise<string | null>;
  message(
    message: string,
    options: { readonly title: string; readonly kind?: 'info' | 'warning' | 'error' },
  ): Promise<void>;
  ask(
    message: string,
    options: { readonly title: string; readonly okLabel: string; readonly cancelLabel: string },
  ): Promise<boolean>;
}

export interface TauriWindowApi {
  setTitle(title: string): Promise<void>;
  /** Handler runs on a close request; `preventDefault` stops it. Returns the unlisten function. */
  onCloseRequested(
    handler: (event: { preventDefault(): void }) => void | Promise<void>,
  ): Promise<() => void>;
  /** Closes without another close request. */
  destroy(): Promise<void>;
  /** Brings this window to the front (before it asks about its unsaved work for an exit). */
  focus(): Promise<void>;
  /** Labels of the other windows of the app that are open. */
  otherWindowLabels(): Promise<string[]>;
  /**
   * Asks another window whether it may close for an exit: that window shows its own question about
   * unsaved work. Resolves with its answer; a window that is gone in the meantime counts as yes.
   */
  askWindowToClose(label: string): Promise<boolean>;
  /**
   * Shows the app menu (macOS). With the same items as the last call only what is enabled or checked
   * changes; `fresh` rebuilds it, after another window may have replaced it.
   */
  setAppMenu(model: readonly MenuItemModel[], options: { fresh: boolean }): Promise<void>;
  /** A command chosen in the app menu while this window was in front. */
  onMenuCommand(handler: (commandId: string) => void): Promise<() => void>;
  /** The system asked the app to quit (the macOS Quit item): this window is the one to run Exit. */
  onExitRequest(handler: () => void): Promise<() => void>;
  /**
   * Answers the exit questions other windows send to this one. With `close` this window closes
   * itself after the answer is sent. Returns the unlisten function.
   */
  onExitAsk(handler: () => Promise<{ ok: boolean; close: boolean }>): Promise<() => void>;
  /** Creates another window of the same app. */
  openWindow(label: string, url: string): Promise<void>;
  /**
   * Paths dropped on this window. plugin-fs has put them in the fs scope by then (and the grant
   * layer has recorded them). Returns the unlisten function.
   */
  onDropPaths(handler: (paths: readonly string[]) => void): Promise<() => void>;
  /** A drag with files entered or left the window (`enter`/`over`: true; `leave`/`drop`: false). */
  onDragOver(handler: (over: boolean) => void): Promise<() => void>;
}

export interface TauriDeps {
  readonly fs: TauriFs;
  readonly dialog: TauriDialog;
  readonly window: TauriWindowApi;
  /**
   * Takes a path out of the saved access list (Rust command `release_granted_path`). It only
   * removes, and takes effect from the next start: Tauri cannot shrink the scope in a session.
   */
  releaseGrantedPath(path: string): Promise<void>;
  /**
   * Allows the chosen `path` with `.extension` added and returns that path (Rust command
   * `allow_with_extension`): for a name typed in the save dialog without its extension.
   */
  allowWithExtension(path: string, extension: string): Promise<string>;
  /**
   * Reads the file `path` (relative, as an item names it) next to the chosen `.xml` `item` (Rust
   * command `read_beside`, which checks the scope, the folder and the kind of file itself).
   */
  readBeside(item: string, path: string): Promise<BesideFile>;
  /** Opens an `https:` address in the system browser (Rust command `open_external`, which checks the address itself). */
  openExternal(url: string): Promise<void>;
  /** Ends the whole app, all windows (Rust command `exit_app`). */
  exitApp(): Promise<void>;
  /**
   * Asks the update endpoint for a newer version (Rust command `update_check`). Only a build with
   * the Cargo feature `updater` has the command; elsewhere the call fails.
   */
  updateCheck?(): Promise<UpdateInfo | null>;
  /** Downloads the newer version and checks its signature (Rust command `update_download`). */
  updateDownload?(): Promise<void>;
  /** Installs what `updateDownload` fetched and restarts (Rust command `update_install`). */
  updateInstall?(): Promise<void>;
  /** Shows a file in the file manager (Rust command `show_in_folder`, which checks the path itself). */
  showInFolder(path: string): Promise<void>;
  /** Joins path parts with the native separator (so fs scope matching works on Windows). */
  join(...parts: string[]): Promise<string>;
}
