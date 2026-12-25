import type {
  OpenedPackage,
  PackageFormat,
  SaveTextOutcome,
  SaveTextRequest,
  StorageCapabilities,
} from '../types';
import type { LoadedPackage, SaveTarget } from './file-io';

export interface PickedPackage {
  readonly loaded: LoadedPackage;
  /** See `OpenedPackage.beside`: only for one `.xml` whose folder the platform can look in. */
  readonly beside?: OpenedPackage['beside'];
  /** Where "Save" writes back to. `null` in download mode. */
  readonly target: SaveTarget | null;
}

export interface RecentRecord {
  readonly id: string;
  readonly name: string;
  readonly format: PackageFormat;
  readonly location: string;
  readonly lastOpenedAt: number;
}

/**
 * Environment-specific part of storage. The shared logic (sessions, save status, recovery,
 * zip/folder reading and writing) lives in `core` and is the same everywhere (ADR 0004).
 */
export interface StorageBackend {
  readonly capabilities: StorageCapabilities;
  /** File picker for `.zip` / `.xml`. `null` when cancelled. */
  pickPackage(): Promise<PickedPackage | null>;
  pickFolder(): Promise<PickedPackage | null>;
  /** `File` objects from drag-and-drop. */
  openFiles(files: readonly File[]): Promise<PickedPackage | null>;
  /** Save dialog (file or folder picker). `null` when cancelled. */
  pickSaveTarget(request: {
    readonly suggestedName: string;
    readonly format: PackageFormat;
    /**
     * The file the document already has: the dialog starts in the folder it is in, as Word does
     * (schil.md §7). Where a platform cannot start a dialog in a given folder it is ignored.
     */
    readonly near?: SaveTarget | null;
    /** A location to start in when there is no `near` target yet (a converted file's source). */
    readonly nearLocation?: string | null;
    /** A copy that is written next to the document: the window says so where it has a title. */
    readonly purpose?: 'export';
  }): Promise<SaveTarget | null>;
  listRecent(): Promise<readonly RecentRecord[]>;
  openRecent(id: string): Promise<PickedPackage>;
  forgetRecent(id: string): Promise<void>;
  /** Called after every successful open or save to a target. */
  rememberRecent(target: SaveTarget): Promise<void>;
  /** Re-resolves a `SaveTarget.ref` stored in a recovery entry. `null` when it is gone. */
  restoreTarget(ref: string): Promise<SaveTarget | null>;
  /** Download mode: hand a file to the browser. `type` defaults to a zip. */
  download(fileName: string, bytes: Uint8Array, type?: string): Promise<void>;
  /** A text file the author chooses where to put (`Platform.files.saveText`). */
  saveText(request: SaveTextRequest): Promise<SaveTextOutcome>;
  /**
   * Paths dropped on the window (desktop): each drop gives the package of its first path, as it
   * is read. Absent where the platform has no drop of its own.
   */
  onDrop?(listener: (picked: Promise<PickedPackage>) => void): () => void;
  /** A drag with files is over the window or is not any more (desktop). */
  onDragOver?(listener: (over: boolean) => void): () => void;
}
