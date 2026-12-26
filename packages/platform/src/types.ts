/**
 * Platform interface (ADR 0004, 0012, 0013; docs/ontwerpen/01-applicatieschil/definitief/schil.md §7).
 *
 * The app talks to the platform only through this interface. The implementation (web or Tauri)
 * is chosen at build time. The platform deals with bytes and text only: the manifest and the
 * QTI content are owned by qti-model (the boundary is `PackageData`).
 */

export type PlatformKind = 'web' | 'tauri';

export type OperatingSystem = 'windows' | 'macos' | 'linux' | 'other';

/**
 * How storage behaves in this environment (schil.md §7):
 * - `native`: Tauri; real "Save" to a zip, folder or xml on disk.
 * - `fs-access`: Chromium; File System Access API, "Save" writes back through a handle.
 * - `download`: Firefox/Safari; no write-back, "Download package (.zip)" only.
 */
export type StorageMode = 'native' | 'fs-access' | 'download';

export type PackageFormat = 'zip' | 'folder' | 'xml';

export type Unsubscribe = () => void;

// ---------------------------------------------------------------------------------------------
// Package data (the boundary with qti-model)
// ---------------------------------------------------------------------------------------------

/** One file in a content package. `path` is relative, POSIX-style, without `..` segments. */
export interface PackageFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

/** The files of a content package, as read from or written to a zip, a folder or a single xml. */
export interface PackageData {
  readonly files: readonly PackageFile[];
}

// ---------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------

export type PlatformErrorCode =
  /** The user (or the browser) denied access; ask again from a user gesture. */
  | 'permission-denied'
  /** The file, folder or recent entry no longer exists. */
  | 'not-found'
  /** The bytes are not a readable zip/xml, or the data cannot be written in that format. */
  | 'invalid-package'
  /** The operation is not available in this environment (see `StorageCapabilities`). */
  | 'unsupported'
  | 'io';

export class PlatformError extends Error {
  constructor(
    readonly code: PlatformErrorCode,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'PlatformError';
  }
}

/**
 * Thrown for an operation a platform does not offer, by choice: for example a native menu bar on
 * Windows and Linux, where the menu bar stays in the page (ADR 0004). The caller falls back.
 */
export class PlatformNotImplementedError extends Error {
  constructor(readonly operation: string) {
    super(`Platform operation not offered on this platform: ${operation}`);
    this.name = 'PlatformNotImplementedError';
  }
}

// ---------------------------------------------------------------------------------------------
// Save status (statusbar, schil.md §6)
// ---------------------------------------------------------------------------------------------

/**
 * What the status bar shows. The i18n key per kind is in `SAVE_STATUS_I18N_KEY`.
 *
 * - `never` (`status.save.never`): new package, nothing written yet and no changes.
 * - `saved` (`status.save.saved`): nothing to save. `savedAt` is `null` for a package that was
 *   opened and not changed since.
 * - `dirty` (`status.save.dirty`): changes since the last save; also for a new package with
 *   changes (`savedAt: null`). `kept` is true once a recovery copy of them is stored; until then
 *   the app must not say so (`status.save.dirtyNotKept`), also in download mode.
 * - `partial` (`status.save.partial`, ADR 0013): saved, but `pendingChanges` intermediate states
 *   are not valid QTI yet; the last valid version was written. `reason` is a caller-supplied
 *   i18n key or text for "scoring rule is incomplete".
 * - `kept-never` / `kept-dirty` / `kept-clean` (`status.kept.*`): download mode.
 */
export type SaveStatus =
  | { readonly kind: 'never' }
  | { readonly kind: 'saved'; readonly savedAt: Date | null }
  | { readonly kind: 'dirty'; readonly savedAt: Date | null; readonly kept: boolean }
  | {
      readonly kind: 'partial';
      readonly savedAt: Date;
      readonly pendingChanges: number;
      readonly reason: string | null;
    }
  | { readonly kind: 'kept-never'; readonly changes: number; readonly kept: boolean }
  | {
      readonly kind: 'kept-dirty';
      readonly changes: number;
      readonly lastDownloadAt: Date;
      readonly kept: boolean;
    }
  | { readonly kind: 'kept-clean'; readonly downloadedAt: Date };

export const SAVE_STATUS_I18N_KEY = {
  never: 'status.save.never',
  saved: 'status.save.saved',
  dirty: 'status.save.dirty',
  partial: 'status.save.partial',
  'kept-never': 'status.kept.never',
  'kept-dirty': 'status.kept.dirty',
  'kept-clean': 'status.kept.clean',
} as const satisfies Record<SaveStatus['kind'], string>;

/** Intermediate state that is not valid QTI yet (half-typed XML, unfinished rule). ADR 0013. */
export interface Intermediate {
  /** Where it belongs, e.g. the package path of the item. */
  readonly path: string;
  /** Free label chosen by the editor, e.g. `xml-edit` or `scoring-rule`. */
  readonly kind: string;
  readonly text: string;
}

/** What the editor hands over when it saves while intermediate states exist (ADR 0013). */
export interface IncompleteWork {
  /** Number of undo steps that are not part of the written data. */
  readonly changes: number;
  /** i18n key or text, shown in the status bar after "1 change not saved:". */
  readonly reason?: string;
}

/** What the editor can be asked for at any time, to keep recovery data current. */
export interface RecoverySnapshot {
  /** The last valid model, serialised: always XSD-valid (ADR 0013). */
  readonly data: PackageData;
  readonly intermediates?: readonly Intermediate[];
  /** The tabs of the document that were open, so a recovery brings them back (schil.md §7). */
  readonly tabs?: RecoveryTabs;
}

/**
 * The open tabs of a document, in tab order, and the active one. The references belong to the
 * app (a package path, or a name for a tab of the package itself); the platform only keeps them.
 */
export interface RecoveryTabs {
  readonly open: readonly string[];
  readonly active: string | null;
  /** The tabs that had their first save, or its question for a name: not asked again. */
  readonly asked?: readonly string[];
  /** A new item in no package: the files chosen for it, which the copy holds next to it. */
  readonly loose?: readonly string[];
  /**
   * The files next to a loose `.xml` (see {@link OpenedPackage.beside}) that the copy holds: they
   * are on disk already, so Save to the `.xml` writes the question without them.
   */
  readonly beside?: readonly string[];
  /** The files that were looked for next to a loose `.xml` and were not there. */
  readonly missing?: readonly string[];
}

// ---------------------------------------------------------------------------------------------
// Documents (one per document tab / package)
// ---------------------------------------------------------------------------------------------

export type SaveOutcome =
  /** Written back to the package on disk. */
  | { readonly kind: 'saved'; readonly at: Date; readonly partial: boolean }
  /** Download mode: a copy was handed to the browser. */
  | {
      readonly kind: 'downloaded';
      readonly at: Date;
      readonly fileName: string;
      readonly partial: boolean;
    }
  /** There is no target yet: show the "Save package" dialog, then call `saveAs`. */
  | { readonly kind: 'needs-save-as' }
  | { readonly kind: 'cancelled' };

export interface SaveAsRequest {
  /** What the user typed in the Name field (without extension). */
  readonly name: string;
  readonly format: PackageFormat;
}

/** What `exportCopy` did. The session itself is not changed by it. */
export type ExportOutcome =
  /** Written to a file the author chose. `location` is for display (a path on the desktop, the file name on the web). */
  | { readonly kind: 'exported'; readonly fileName: string; readonly location: string }
  /** Download mode: handed to the browser, which decides where it goes. */
  | { readonly kind: 'downloaded'; readonly fileName: string }
  /**
   * The author chose the file of a package that is open (this one or another): an export never
   * writes over a working package (ADR 0013), so nothing was written.
   */
  | { readonly kind: 'in-use'; readonly fileName: string }
  | { readonly kind: 'cancelled' };

export interface SaveOptions {
  /** Set when intermediate states exist that `data` does not contain (ADR 0013). */
  readonly incomplete?: IncompleteWork;
}

export interface DocumentOrigin {
  readonly name: string;
  readonly format: PackageFormat | null;
  /** Where it lives, for display: a path (Tauri) or a file/folder name (web). `null` if unsaved. */
  readonly location: string | null;
}

/** A package that is open in a tab. Created by `PlatformStorage`; closed with `close()`. */
export interface StorageDocument {
  readonly id: string;
  /** Display name (no extension). Changes after `saveAs`. */
  readonly name: string;
  readonly format: PackageFormat | null;
  readonly location: string | null;
  /**
   * Where it is saved, as a reference that stays the same when the same file or folder is opened
   * again (a path on the desktop, a handle id in the browser). `null` while it has never been saved
   * to the user's files. `id` is new each time a package is opened; this is not.
   */
  readonly targetRef: string | null;
  /** Whether `save` writes back to the user's files (false in download mode). */
  readonly canWriteBack: boolean;
  readonly status: SaveStatus;
  /** True when closing would lose work: changes since the last save/download, or unsaved new work. */
  readonly hasUnsavedChanges: boolean;
  /** Changes since the last save, or since the last download in download mode. */
  readonly changesSinceSave: number;
  /** Notifies on any change of `status` (not on every keystroke, only on `recordChange`). */
  subscribe(listener: () => void): Unsubscribe;

  /**
   * One undo step (schil.md §6): a run of characters in one field is one change. Starts the
   * 5 s recovery timer. Does not touch the disk.
   */
  recordChange(): void;
  /**
   * Gives the platform a way to read the current content for recovery copies. Call once after
   * creating/opening the document. Without it, no recovery copy is written.
   */
  setSnapshotSource(source: () => RecoverySnapshot): void;
  /** Writes the recovery copy now (blur, `visibilitychange`, before closing). */
  flushRecovery(): Promise<void>;
  /**
   * Something the copy keeps changed without a new change: the tabs, or more text in the same
   * run of typing. A document with unsaved work
   * writes its recovery copy again within 5 s (schil.md §7).
   */
  recordLayout(): void;

  /** "Save" / "Download package (.zip)". Never rejects because content is incomplete (ADR 0013). */
  save(data: PackageData, options?: SaveOptions): Promise<SaveOutcome>;
  /** "Save as…" and the first save. In download mode only `format: 'zip'` is accepted. */
  saveAs(request: SaveAsRequest, data: PackageData, options?: SaveOptions): Promise<SaveOutcome>;

  /**
   * "Export for delivery": a zip of `data` in a new file the author chooses (save-as picker; in download mode a
   * download). The open package, its target, its name and its save status stay as they are: nothing of the working
   * package is overwritten or rebound.
   */
  exportCopy(request: { readonly name: string }, data: PackageData): Promise<ExportOutcome>;

  /**
   * Ends the session. By default the recovery copy is deleted (the work is saved or discarded
   * on purpose). With `keepRecovery` (download mode: "Close, keep in browser") it stays.
   */
  close(options?: { readonly keepRecovery?: boolean }): Promise<void>;
}

/**
 * A file next to a loose `.xml` (a picture its item names), as {@link OpenedPackage.beside} read it:
 * `missing` only when the platform looked and there is no such file; `unreadable` when it may not
 * or cannot look (outside the folder of the item, not a media file).
 */
export type BesideFile =
  | { readonly kind: 'found'; readonly bytes: Uint8Array }
  | { readonly kind: 'missing' }
  | { readonly kind: 'unreadable' };

export interface OpenedPackage {
  /**
   * Only for one `.xml` opened where the platform can look next to it (the desktop): reads a file
   * by its path relative to the `.xml` (`images/cat.png`). Absent where it cannot (a browser): the
   * app then cannot know whether the file is there (desktop walkthrough 2026-12-25, step 28).
   */
  readonly beside?: (path: string) => Promise<BesideFile>;
  /** The ids of open documents that save to the same file or folder. */
  readonly alreadyOpen?: readonly string[];
  readonly document: StorageDocument;
  readonly data: PackageData;
  /** A folder whose last save was cut off: it was put back as it was before that save (ADR 0013). */
  readonly recoveredSave?: true;
  /** A folder whose last save was cut off and could not be put back: it has no place to save to (only Save as). */
  readonly recoveryFailed?: true;
  /** Only from `restore`: intermediate states that were not valid QTI yet (ADR 0013). */
  readonly intermediates?: readonly Intermediate[];
  /** Only from `restore`, when the copy knew them: the tabs that were open (schil.md §7). */
  readonly tabs?: RecoveryTabs;
}

export interface RecentEntry {
  readonly id: string;
  readonly name: string;
  readonly format: PackageFormat;
  /** Path (Tauri) or file/folder name (web). */
  readonly location: string;
  readonly lastOpenedAt: Date;
}

export interface StorageCapabilities {
  readonly mode: StorageMode;
  /** `save` writes back to the file/folder. False in download mode. */
  readonly writeBack: boolean;
  /** "Open package folder…" is available (not in Firefox/Safari). */
  readonly openFolder: boolean;
  /** "Save as…" with a file/folder picker (not in Firefox/Safari). */
  readonly saveAs: boolean;
  /** Formats offered in the "Save as" choice of the save dialog. */
  readonly saveFormats: readonly PackageFormat[];
  /** The `recent()` list is meaningful. In download mode use `recovery.list()` instead. */
  readonly recent: boolean;
  /**
   * Files dropped on the window arrive through `onDrop` (desktop: the webview gets no DOM drop
   * with files). False on the web: the app listens to the DOM drop and calls `openFiles`.
   */
  readonly nativeDrop: boolean;
}

/** Where a new document starts its first save dialog. */
export interface CreateOptions {
  /**
   * A file or folder the new document comes from (its `StorageDocument.location`): the first
   * "Save as" dialog starts in the folder it is in, not in the default one. Only where the
   * platform has paths (desktop); elsewhere it is ignored.
   */
  readonly near?: string | null;
}

/** i18n keys the platform asks the app to translate for native pickers (see `PlatformOptions`). */
export type PlatformLabelKey =
  | 'platform.filter.package'
  | 'platform.filter.zip'
  | 'platform.filter.xml'
  | 'platform.dialog.openPackage'
  | 'platform.dialog.openFolder'
  | 'platform.dialog.savePackage'
  | 'platform.dialog.saveFolder'
  | 'platform.dialog.exportPackage'
  | 'platform.dialog.saveReport';

export interface PlatformStorage {
  readonly capabilities: StorageCapabilities;

  /** A new, unsaved package (status `never` / `kept-never`). */
  create(name: string, options?: CreateOptions): StorageDocument;

  /** "Open…": file picker for `.zip` or `.xml`. `null` when cancelled. */
  openPackage(): Promise<OpenedPackage | null>;
  /** "Open package folder…". Rejects with `unsupported` unless `capabilities.openFolder`. */
  openFolder(): Promise<OpenedPackage | null>;
  /** Drag-and-drop or any other `File` source (web). Accepts one `.zip` or `.xml`. */
  openFiles(files: readonly File[]): Promise<OpenedPackage | null>;
  /** Recent files. Re-opening may ask for permission again (Chromium): call from a gesture. */
  recent(): Promise<readonly RecentEntry[]>;
  openRecent(id: string): Promise<OpenedPackage>;
  forgetRecent(id: string): Promise<void>;
  /** Re-attaches a recovery entry as a document (the data comes from the entry). */
  restore(id: string): Promise<OpenedPackage | null>;
  /**
   * A `.zip`, `.xml` or folder dropped on the window, opened like "Open…" (with access kept for
   * Recent). Of several, the first. Only where `capabilities.nativeDrop`; elsewhere it never calls.
   * Returns the function that stops listening.
   */
  onDrop(listener: (opened: OpenedPackage) => void, onError?: (error: unknown) => void): () => void;
  /**
   * Whether a drag with files is over the window: `true` on entering and moving, `false` on
   * leaving or dropping. The desktop webview gets no DOM drag events with files, so the app shows
   * its drop overlay from this. Only where `capabilities.nativeDrop`; elsewhere it never calls.
   * Returns the function that stops listening.
   */
  onDragOver(listener: (over: boolean) => void): () => void;
}

// ---------------------------------------------------------------------------------------------
// Other files the author saves (a report)
// ---------------------------------------------------------------------------------------------

export interface FileFilter {
  readonly name: string;
  /** Without the dot, e.g. `txt`. */
  readonly extensions: readonly string[];
}

export interface SaveTextRequest {
  /** The name the dialog suggests, with an extension (e.g. `Import report.txt`). */
  readonly suggestedName: string;
  /** The choices of the dialog; the first extension of the first filter is the default. */
  readonly filters: readonly FileFilter[];
  /**
   * A file or folder the report is about (a `StorageDocument.location`): the dialog starts in the
   * folder it is in. Only where the platform has paths; elsewhere it is ignored.
   */
  readonly near?: string | null;
  /** The content for the extension that was chosen (without the dot, lower case). */
  readonly text: (extension: string) => string;
}

export type SaveTextOutcome =
  | { readonly kind: 'saved'; readonly location: string; readonly extension: string }
  | { readonly kind: 'downloaded'; readonly fileName: string; readonly extension: string }
  | { readonly kind: 'cancelled' };

export interface PlatformFiles {
  /**
   * "Save report…": a save dialog (desktop, Chromium) or a download (Firefox, Safari). The file
   * is written as UTF-8. Not part of a package and not in Recent.
   */
  saveText(request: SaveTextRequest): Promise<SaveTextOutcome>;
}

// ---------------------------------------------------------------------------------------------
// Recovery store (all environments)
// ---------------------------------------------------------------------------------------------

export interface RecoverySummary {
  /** Equals the `StorageDocument.id` that wrote it. */
  readonly id: string;
  readonly title: string;
  readonly format: PackageFormat | null;
  readonly location: string | null;
  readonly lastChangeAt: Date;
  /** The window that wrote the copy: what one window had open belongs together. */
  readonly session?: string;
  /** Download mode: the last download, or `null`. */
  readonly lastDownloadAt: Date | null;
  readonly changesSinceDownload: number;
  /** True when the last change is newer than the last download ("newer than your last download"). */
  readonly newerThanDownload: boolean;
  /** Number of intermediate states that were not valid QTI yet. */
  readonly intermediateCount: number;
}

export interface RecoveryEntry extends RecoverySummary {
  readonly data: PackageData;
  readonly intermediates: readonly Intermediate[];
  /** `null` for a copy written before tabs were kept. */
  readonly tabs: RecoveryTabs | null;
}

/**
 * XML that the author typed in the XML view and has not applied (ADR 0059). It is not part of the
 * package: it has its own channel next to the recovery copies, so it never ends up in a file.
 */
export interface XmlDraftEntry {
  /** The app's key for the document it belongs to; unique per document. */
  readonly docKey: string;
  /** For the question "Restore the XML of <title>?". */
  readonly title: string;
  readonly text: string;
  /** The XML of the question this draft was started from. */
  readonly base: string;
  readonly savedAt: Date;
}

export interface RecoveryStore {
  /** Keeps a draft (replaces the one with the same `docKey`). */
  saveDraft(draft: Omit<XmlDraftEntry, 'savedAt'>): Promise<void>;
  /**
   * Drafts nobody is working on: after a crash or a closed window. Drafts of other live windows
   * are not listed; the ones of this window are. Newest first.
   */
  loadDrafts(): Promise<readonly XmlDraftEntry[]>;
  clearDraft(docKey: string): Promise<void>;
  /**
   * Entries nobody is working on: after a crash, a closed tab, or "Close, keep in browser".
   * Entries of other live windows are not listed. Newest first.
   */
  list(): Promise<readonly RecoverySummary[]>;
  /**
   * Entries of a window that may have just crashed: it gave a sign of life moments ago but does not
   * show that it runs. They cannot be opened yet; `list()` returns them once they count as left behind.
   */
  listPending(): Promise<readonly RecoverySummary[]>;
  load(id: string): Promise<RecoveryEntry | null>;
  discard(id: string): Promise<void>;
  /** Discards everything that `list()` returns. */
  discardAll(): Promise<void>;
}

// ---------------------------------------------------------------------------------------------
// Lifecycle, dialogs, menu, info
// ---------------------------------------------------------------------------------------------

export interface CloseGuard {
  /** Synchronous: used by `beforeunload` on the web, which cannot show our own dialog. */
  hasUnsavedWork(): boolean;
  /**
   * Asynchronous: show "Save changes?" / "Download before closing?" and resolve `true` to
   * go ahead with closing or `false` when the user cancelled. Used by Tauri's close request
   * and by `requestClose()`.
   */
  confirmClose(): Promise<boolean>;
  /**
   * The window is really going to close after `confirmClose` said yes: work the author did not
   * want is thrown away now, recovery copies included. Not called when the window stays open
   * (another window said Cancel to an exit).
   */
  discardUnsaved?(): Promise<void>;
}

export interface PlatformLifecycle {
  /** Window or tab title. `modified` adds the platform's "changed" marker. */
  setTitle(title: string, options?: { readonly modified?: boolean }): Promise<void>;
  /** Registers the guard for closing the window/tab. Returns the unregister function. */
  setCloseGuard(guard: CloseGuard): Unsubscribe;
  /** "Close window" / "Exit": runs `confirmClose` first when work is unsaved, then closes. */
  requestClose(): Promise<void>;
  /**
   * "Exit": closes the whole app. Every window with unsaved work asks in turn (its own close guard);
   * a Cancel anywhere stops the exit. On the web it closes the tab, like `requestClose`.
   */
  requestExit(): Promise<void>;
  /** "New window" (desktop) or a new browser tab (web). */
  openNewWindow(): Promise<void>;
  /** Opens a web address in the system browser (desktop) or a new tab (web). Only `https:` addresses. */
  openExternal(url: string): Promise<void>;
  /**
   * Shows a file the author chose in the system's file manager (desktop). Rejects with `unsupported`
   * on the web, where the browser decides where a file goes.
   */
  showInFolder(path: string): Promise<void>;
  /** Window blur / tab hidden / page about to unload: flush recovery copies. */
  onBackground(listener: () => void): Unsubscribe;
}

export interface PlatformDialogs {
  /** Native message for rare errors outside the app UI (web: `alert`). Labels come from i18n. */
  message(options: {
    readonly title: string;
    readonly message: string;
    readonly kind?: 'info' | 'warning' | 'error';
  }): Promise<void>;
  confirm(options: {
    readonly title: string;
    readonly message: string;
    readonly okLabel: string;
    readonly cancelLabel: string;
  }): Promise<boolean>;
}

/** The native menu on macOS (schil.md §4, ADR 0012): the app's own menus in the system menu bar. */
export interface PlatformMenu {
  /** True when the OS shows the app's menu (macOS desktop); the in-app menubar is hidden. */
  readonly native: boolean;
  /**
   * Shows a menu model as the app menu (macOS desktop); rejects elsewhere. Call it again with every
   * change: only what differs is updated.
   */
  install(model: readonly MenuItemModel[]): Promise<void>;
  /** Native menu item activated: gets the command id. */
  onCommand(listener: (commandId: string) => void): Unsubscribe;
}

/** An item the system carries out itself; its text still comes from the model. */
export type MenuRole =
  | 'separator'
  | 'about'
  | 'services'
  | 'hide'
  | 'hide-others'
  | 'show-all'
  | 'undo'
  | 'redo'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'select-all'
  | 'minimize'
  | 'maximize'
  | 'fullscreen';

export interface MenuItemModel {
  readonly id: string;
  readonly label: string;
  readonly accelerator?: string;
  readonly enabled?: boolean;
  readonly items?: readonly MenuItemModel[];
  readonly role?: MenuRole;
  /** Present: the item has a check mark, on or off. */
  readonly checked?: boolean;
}

export interface PlatformInfo {
  readonly os: OperatingSystem;
  readonly storageMode: StorageMode;
  /** Ctrl on Windows/Linux, Cmd on macOS; for shortcut labels. */
  readonly primaryModifier: 'ctrl' | 'meta';
  /**
   * Order of the buttons in "Save changes?" dialogs (schil.md §7):
   * `default-first`: [Save] [Don't save] [Cancel] (Windows);
   * `default-last`: [Don't save] [Cancel] [Save] (macOS, GNOME; also used on Linux).
   */
  readonly dialogButtonOrder: 'default-first' | 'default-last';
  /** App version (Tauri: from the app; web: `null` unless supplied). */
  readonly version: string | null;
}

/** A newer version of the desktop app that the updater found (ADR 0004, Tauri updater). */
export interface UpdateInfo {
  readonly version: string;
  /** The release notes, as the update manifest gives them; empty when there are none. */
  readonly notes: string;
}

/**
 * The updater of the desktop app. Only a build with the Cargo feature `updater` has it (see
 * docs/release.md); everywhere else `Platform.updates` is absent.
 */
export interface PlatformUpdates {
  /** A newer version, or null when this is the latest. Rejects when the check failed (offline, say). */
  check(): Promise<UpdateInfo | null>;
  /**
   * Downloads the newer version, asks every window about unsaved work as `requestExit` does, then
   * installs it and restarts the app. False when the author chose Cancel: nothing was installed.
   */
  install(): Promise<boolean>;
}

export interface Platform {
  readonly kind: PlatformKind;
  readonly info: PlatformInfo;
  readonly storage: PlatformStorage;
  readonly files: PlatformFiles;
  readonly recovery: RecoveryStore;
  readonly lifecycle: PlatformLifecycle;
  readonly dialogs: PlatformDialogs;
  readonly menu: PlatformMenu;
  /** Only a desktop build with the updater; absent on the web, which is always the latest version. */
  readonly updates?: PlatformUpdates;
}

/** Options shared by the platform factories. */
export interface PlatformOptions {
  /** Translates the labels of native pickers. Defaults to returning the key. */
  readonly translate?: (key: PlatformLabelKey) => string;
  /** App version for `info.version`. */
  readonly version?: string;
}
