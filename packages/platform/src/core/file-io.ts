import { PlatformError, type PackageData, type PackageFormat } from '../types';
import { BACKUP, JOURNAL, isSaveLeftover } from './save-leftover';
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
  /** Folder only: the folder held a save that was cut off, and it was undone while opening (ADR 0013). */
  readonly recoveredSave?: true;
  /**
   * Folder only: the folder held a save that was cut off and it could not be undone (no write permission, a full
   * disk). The files are read as they are, the backups and the journal stay as they are, and the package has no
   * place to save to: it can only be saved somewhere else.
   */
  readonly recoveryFailed?: true;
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
  let paths = await io.list();
  let recovered = false;
  let failed = false;
  // A save that was cut off (the machine stopped, the folder went away) left its journal: undo it, so the folder
  // is the package it was before that save (ADR 0013).
  if (paths.some(isSaveLeftover)) {
    try {
      recovered = await recoverFolder(io, paths);
    } catch {
      // The folder stays as it is, with its backups and its journal, so that the undo can be tried again later.
      failed = true;
    }
    paths = await io.list();
  }
  const files = [];
  const known = new Set<string>();
  for (const raw of paths) {
    // Files the OS file manager adds; they are not part of a package and stay on disk.
    if (/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(raw)) continue;
    if (isSaveLeftover(raw)) continue;
    const path = normalizePackagePath(raw);
    files.push({ path, bytes: await io.read(path) });
    known.add(path);
  }
  return {
    name,
    format: 'folder',
    data: createPackageData(files),
    knownPaths: known,
    ...(recovered ? { recoveredSave: true as const } : {}),
    ...(failed ? { recoveryFailed: true as const } : {}),
  };
}

// ---- saving to a folder: all of it or none of it --------------------------------------------------------
//
// A folder is saved file by file, and a folder has no rename that swaps all of it at once. So before anything
// is changed the old content of every file that changes goes to a backup file next to the package, and a journal
// (written last, in one piece) names what is to be done. The journal is removed once everything is written: that
// is the moment the new package exists. An error on the way undoes the changes from the backups; a crash leaves
// the journal, and `readFromDir` undoes it when the folder is opened again. The names are flat (no folder to
// clean up) and start with a dot.

interface JournalOp {
  readonly path: string;
  /** The number of the backup of what the file held before; `null` when the file is new. */
  readonly backup: number | null;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const same = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Puts every file of the journal back as it was, and removes the journal and the backups. */
async function undoJournal(io: DirIO, ops: readonly JournalOp[]): Promise<void> {
  for (const op of [...ops].reverse()) {
    if (op.backup === null) {
      await io.remove(op.path);
      continue;
    }
    const old = await io.read(BACKUP(op.backup));
    // a file that is as it was needs no write (and a read-only one could not be written)
    const now = await io.read(op.path).catch(() => null);
    if (now === null || !same(now, old)) await io.write(op.path, old);
  }
  await io.remove(JOURNAL);
  for (const op of ops) if (op.backup !== null) await io.remove(BACKUP(op.backup));
}

/** Undoes a save that was cut off; `true` when something had been changed (a journal was there). */
async function recoverFolder(io: DirIO, paths: readonly string[]): Promise<boolean> {
  if (!paths.includes(JOURNAL)) {
    // backups without a journal: the journal is written last, so nothing was changed yet
    for (const p of paths) if (isSaveLeftover(p)) await io.remove(p);
    return false;
  }
  let ops: JournalOp[];
  try {
    ops = (JSON.parse(decoder.decode(await io.read(JOURNAL))) as { ops: JournalOp[] }).ops;
  } catch (cause) {
    throw new PlatformError(
      'invalid-package',
      'The folder holds the notes of a save that was cut off, and they cannot be read',
      { cause },
    );
  }
  await undoJournal(io, ops);
  // a backup that no operation names
  for (const p of paths) if (isSaveLeftover(p) && p !== JOURNAL) await io.remove(p);
  return true;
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
  const written = new Set<string>(data.files.map((f) => normalizePackagePath(f.path)));
  const bytesOf = new Map(data.files.map((f) => [normalizePackagePath(f.path), f.bytes]));

  let existing = await io.io.list();
  if (existing.some(isSaveLeftover)) {
    await recoverFolder(io.io, existing);
    existing = await io.io.list();
  }
  const there = new Set(existing);
  // A file of the folder that the editor never read and that differs from a new name only in capitals is one file
  // on Windows and macOS: writing would replace it without a word.
  const lowerThere = new Map(existing.map((e) => [e.toLowerCase(), e]));
  for (const path of written) {
    const other = lowerThere.get(path.toLowerCase());
    if (other !== undefined && other !== path && !target.knownPaths.has(other))
      throw new PlatformError(
        'invalid-package',
        `The folder already has "${other}", which differs from "${path}" only in capitals; a folder on Windows or macOS cannot hold both. Rename or move that file.`,
      );
  }

  // What changes: new and changed files (the packing list last), then the files that left the package. A removal
  // whose name differs from a new name only in capitals goes first: on Windows and macOS it is the same file.
  const removed = [...target.knownPaths].filter((p) => !written.has(p) && there.has(p));
  const lowerWritten = new Set([...written].map((p) => p.toLowerCase()));
  const clash = removed.filter((p) => lowerWritten.has(p.toLowerCase()));
  const later = removed.filter((p) => !lowerWritten.has(p.toLowerCase()));
  const writes = [...written].sort((a, b) => Number(isManifest(a)) - Number(isManifest(b)));
  const plan: Array<{ path: string; bytes: Uint8Array | null; old: Uint8Array | null }> = [];
  for (const path of clash) plan.push({ path, bytes: null, old: await io.io.read(path) });
  for (const path of writes) {
    const bytes = bytesOf.get(path) as Uint8Array;
    const old = there.has(path) ? await io.io.read(path) : null;
    // the same content: nothing to write, and nothing to undo
    if (old !== null && same(old, bytes)) continue;
    plan.push({ path, bytes, old });
  }
  for (const path of later) plan.push({ path, bytes: null, old: await io.io.read(path) });
  if (plan.length === 0) return written;

  // 1. the backups, 2. the journal
  const ops: JournalOp[] = [];
  const undo = async (): Promise<void> => {
    await undoJournal(io.io, ops);
  };
  try {
    for (const step of plan) {
      let backup: number | null = null;
      if (step.old !== null) {
        backup = ops.filter((o) => o.backup !== null).length;
        await io.io.write(BACKUP(backup), step.old);
      }
      ops.push({ path: step.path, backup });
    }
    await io.io.write(JOURNAL, encoder.encode(JSON.stringify({ version: 1, ops })));
  } catch (cause) {
    // nothing is changed yet: only the backups go
    await cleanBackups(io.io, ops);
    throw cause;
  }
  // 3. the changes; an error undoes them
  try {
    for (const step of plan) {
      if (step.bytes === null) await io.io.remove(step.path);
      else await io.io.write(step.path, step.bytes);
    }
    // 4. done: without the journal the new package is the one that exists
    await io.io.remove(JOURNAL);
  } catch (cause) {
    try {
      await undo();
    } catch (undoCause) {
      throw new PlatformError(
        'io',
        'The package could not be saved completely and the folder could not be put back as it was; open the folder again to undo the save',
        { cause: undoCause },
      );
    }
    throw cause;
  }
  await cleanBackups(io.io, ops);
  return written;
}

async function cleanBackups(io: DirIO, ops: readonly JournalOp[]): Promise<void> {
  for (const op of ops) {
    if (op.backup === null) continue;
    const backup = BACKUP(op.backup);
    // once more if it failed: a backup left behind is removed when the folder is opened, but it should not stay
    await io
      .remove(backup)
      .catch(() => io.remove(backup))
      .catch(() => undefined);
  }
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
