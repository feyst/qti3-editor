import type { PackageFormat, StorageCapabilities } from '../types';
import type { LoadedPackage, SaveTarget } from './file-io';

export interface PickedPackage {
  readonly loaded: LoadedPackage;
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
  }): Promise<SaveTarget | null>;
  listRecent(): Promise<readonly RecentRecord[]>;
  openRecent(id: string): Promise<PickedPackage>;
  forgetRecent(id: string): Promise<void>;
  /** Called after every successful open or save to a target. */
  rememberRecent(target: SaveTarget): Promise<void>;
  /** Re-resolves a `SaveTarget.ref` stored in a recovery entry. `null` when it is gone. */
  restoreTarget(ref: string): Promise<SaveTarget | null>;
  /** Download mode: hand a file to the browser. */
  download(fileName: string, bytes: Uint8Array): Promise<void>;
}
