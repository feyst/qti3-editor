import { PlatformError, type PackageData, type PackageFormat } from '../types';
import {
  createPackageData,
  extensionFor,
  normalizePackagePath,
  singleXmlBytes,
  stripExtension,
  unzipPackage,
  xmlPackage,
  zipPackage,
} from './package-data';

/** Reads and writes one file (zip or xml). Implemented per environment. */
export interface FileIO {
  read(): Promise<Uint8Array>;
  write(bytes: Uint8Array): Promise<void>;
}

/** Reads and writes a folder tree. Paths are relative and POSIX-style. */
export interface DirIO {
  /** All files below the folder, recursively. */
  list(): Promise<readonly string[]>;
  read(path: string): Promise<Uint8Array>;
  /** Creates missing parent folders. */
  write(path: string, bytes: Uint8Array): Promise<void>;
  remove(path: string): Promise<void>;
}

/** Where a document is saved to. */
export type TargetIO =
  | { readonly kind: 'file'; readonly format: 'zip' | 'xml'; readonly io: FileIO }
  | { readonly kind: 'folder'; readonly io: DirIO };

export interface SaveTarget {
  /** Stable reference that `StorageBackend.restoreTarget` can resolve again (handle id, path). */
  readonly ref: string;
  /** File or folder name including extension. */
  readonly fileName: string;
  /** For display: a path (Tauri) or the file/folder name (web). */
  readonly location: string;
  readonly format: PackageFormat;
  readonly target: TargetIO;
  /**
   * Folder only: the paths read or written last. Only these are removed when a file is no
   * longer part of the package, so files the user put there themselves are never deleted.
   */
  knownPaths: ReadonlySet<string>;
}

export interface LoadedPackage {
  readonly name: string;
  readonly format: PackageFormat;
  readonly data: PackageData;
  readonly knownPaths: ReadonlySet<string>;
}

export async function readFromFile(
  fileName: string,
  format: 'zip' | 'xml',
  io: FileIO,
): Promise<LoadedPackage> {
  const bytes = await io.read();
  return {
    name: stripExtension(fileName),
    format,
    data: format === 'zip' ? unzipPackage(bytes) : xmlPackage(fileName, bytes),
    knownPaths: new Set(),
  };
}

export async function readFromDir(name: string, io: DirIO): Promise<LoadedPackage> {
  const paths = await io.list();
  const files = [];
  const known = new Set<string>();
  for (const raw of paths) {
    // Files the OS file manager adds; they are not part of a package and stay on disk.
    if (/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(raw)) continue;
    const path = normalizePackagePath(raw);
    files.push({ path, bytes: await io.read(path) });
    known.add(path);
  }
  return { name, format: 'folder', data: createPackageData(files), knownPaths: known };
}

const isManifest = (path: string): boolean => normalizePackagePath(path) === 'imsmanifest.xml';

/** Writes `data` to the target and returns the paths that were written (folder) or `[]`. */
export async function writeToTarget(
  target: SaveTarget,
  data: PackageData,
): Promise<ReadonlySet<string>> {
  const io = target.target;
  if (io.kind === 'file') {
    // Encode first: a failure here must not leave a half-written file.
    const bytes = io.format === 'zip' ? zipPackage(data) : singleXmlBytes(data);
    await io.io.write(bytes);
    return new Set();
  }
  // Two names that differ only in capitals are two files in a zip and one file on Windows and
  // macOS: the second would replace the first without a word (ADR 0013). Checked before anything is written.
  const byLower = new Map<string, string>();
  for (const file of data.files) {
    const path = normalizePackagePath(file.path);
    const other = byLower.get(path.toLowerCase());
    if (other !== undefined && other !== path)
      throw new PlatformError(
        'invalid-package',
        `"${other}" and "${path}" differ only in capitals; a folder on Windows or macOS cannot hold both. Rename one, or save as a zip.`,
      );
    byLower.set(path.toLowerCase(), path);
  }
  const written = new Set<string>();
  // The manifest goes last: until it is written the old one still describes the old files, and a
  // crash in between does not leave a manifest that lists files that are not there yet.
  const ordered = [...data.files].sort(
    (a, b) => Number(isManifest(a.path)) - Number(isManifest(b.path)),
  );
  for (const file of ordered) {
    const path = normalizePackagePath(file.path);
    await io.io.write(path, file.bytes);
    written.add(path);
  }
  for (const previous of target.knownPaths) {
    if (!written.has(previous)) await io.io.remove(previous);
  }
  return written;
}

/** File name that a "Save as" picker should propose. */
export function suggestedFileName(name: string, format: PackageFormat): string {
  return `${name}${extensionFor(format)}`;
}

export function toPlatformError(cause: unknown, fallback: string): PlatformError {
  if (cause instanceof PlatformError) return cause;
  const name = cause instanceof Error ? cause.name : '';
  const message = cause instanceof Error ? cause.message : String(cause);
  if (
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    /permission|not allowed|forbidden/i.test(message)
  ) {
    return new PlatformError('permission-denied', fallback, { cause });
  }
  if (name === 'NotFoundError' || /not found|no such file|ENOENT|os error 2/i.test(message)) {
    return new PlatformError('not-found', fallback, { cause });
  }
  return new PlatformError('io', fallback, { cause });
}
