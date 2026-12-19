/**
 * The parts of the File System Access API that we use. Declared here because the TypeScript DOM
 * lib does not include the pickers and the permission methods, and so tests can pass fakes.
 */

export type FsPermissionMode = 'read' | 'readwrite';

export interface FsHandleBase {
  readonly name: string;
  queryPermission?(descriptor: { mode: FsPermissionMode }): Promise<PermissionState>;
  requestPermission?(descriptor: { mode: FsPermissionMode }): Promise<PermissionState>;
  isSameEntry?(other: FsHandleBase): Promise<boolean>;
}

export interface FsWritable {
  write(data: Uint8Array): Promise<void>;
  close(): Promise<void>;
  abort?(): Promise<void>;
}

export interface FsFileHandle extends FsHandleBase {
  readonly kind: 'file';
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
}

export interface FsDirectoryHandle extends FsHandleBase {
  readonly kind: 'directory';
  entries(): AsyncIterable<[string, FsFileHandle | FsDirectoryHandle]>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FsFileHandle>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FsDirectoryHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
}

export interface PickerType {
  description?: string;
  accept: Record<string, string[]>;
}

export interface FsPickers {
  showOpenFilePicker(options?: {
    multiple?: boolean;
    types?: PickerType[];
    excludeAcceptAllOption?: boolean;
  }): Promise<FsFileHandle[]>;
  showSaveFilePicker(options?: {
    suggestedName?: string;
    /** A file handle: the picker starts in the folder that file is in. */
    startIn?: FsFileHandle;
    types?: PickerType[];
    excludeAcceptAllOption?: boolean;
  }): Promise<FsFileHandle>;
  showDirectoryPicker(options?: { mode?: FsPermissionMode }): Promise<FsDirectoryHandle>;
}

export function hasFsAccess(scope: Partial<FsPickers>): scope is FsPickers {
  return (
    typeof scope.showOpenFilePicker === 'function' &&
    typeof scope.showSaveFilePicker === 'function' &&
    typeof scope.showDirectoryPicker === 'function'
  );
}
