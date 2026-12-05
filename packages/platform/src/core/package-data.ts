import { unzipSync, zipSync, type Zippable } from 'fflate';
import { PlatformError, type PackageData, type PackageFile, type PackageFormat } from '../types';

const encoder = new TextEncoder();

/**
 * Normalises a package path: POSIX separators, no leading slash, no `.`/empty segments.
 * Rejects `..` segments and absolute/drive paths (zip-slip), so a hostile archive cannot
 * make a folder write land outside the chosen folder.
 */
export function normalizePackagePath(path: string): string {
  const unified = path.replaceAll('\\', '/');
  if (unified.startsWith('/') || /^[a-zA-Z]:/.test(unified)) {
    throw new PlatformError('invalid-package', `Absolute path in package: ${path}`);
  }
  const segments: string[] = [];
  for (const segment of unified.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..' || segment.includes('\0')) {
      throw new PlatformError('invalid-package', `Unsafe path in package: ${path}`);
    }
    segments.push(segment);
  }
  if (segments.length === 0) throw new PlatformError('invalid-package', 'Empty path in package');
  return segments.join('/');
}

/**
 * Builds `PackageData` with normalised paths. Two files that end up with the same path (`a\\x` and
 * `a/x`, or a zip that names an entry twice) are refused, not merged: one of them would be lost
 * without a word (ADR 0013).
 */
export function createPackageData(files: Iterable<PackageFile>): PackageData {
  const byPath = new Map<string, Uint8Array>();
  for (const file of files) {
    const path = normalizePackagePath(file.path);
    if (byPath.has(path))
      throw new PlatformError('invalid-package', `The package has the path "${path}" twice`);
    byPath.set(path, file.bytes);
  }
  return {
    files: [...byPath].map(([path, bytes]) => ({ path, bytes })),
  };
}

/**
 * What a zip may hold before it is opened (a zip bomb would fill the memory of the editor). The
 * sizes are those of the unpacked entries (`originalSize` of fflate), read from the zip directory before anything is inflated.
 */
export const ZIP_LIMITS = {
  /** Number of entries. */
  entries: 50_000,
  /** One entry, unpacked. */
  fileBytes: 512 * 1024 * 1024,
  /** All entries together, unpacked. */
  totalBytes: 2 * 1024 * 1024 * 1024,
  /** Unpacked size over packed size, for an entry of at least `ratioFloorBytes`. */
  ratio: 1000,
  ratioFloorBytes: 50 * 1024 * 1024,
} as const;

export function textFile(path: string, text: string): PackageFile {
  return { path, bytes: encoder.encode(text) };
}

export function zipPackage(data: PackageData): Uint8Array {
  const entries: Zippable = {};
  for (const file of data.files) {
    const path = normalizePackagePath(file.path);
    if (path in entries)
      throw new PlatformError('invalid-package', `The package has the path "${path}" twice`);
    entries[path] = file.bytes;
  }
  // Level 6 is fflate's default; XML compresses well, media is usually already compressed.
  return zipSync(entries, { level: 6 });
}

export function unzipPackage(
  bytes: Uint8Array,
  limits: { -readonly [K in keyof typeof ZIP_LIMITS]?: number } = {},
): PackageData {
  const max = { ...ZIP_LIMITS, ...limits };
  let entries: Record<string, Uint8Array>;
  const names = new Set<string>();
  let count = 0;
  let total = 0;
  try {
    entries = unzipSync(bytes, {
      // Called for every entry before it is inflated: refuse on what the directory says.
      filter(file) {
        const tooBig = (why: string): never => {
          throw new PlatformError('invalid-package', `The zip is too large to open (${why})`);
        };
        if (++count > max.entries) tooBig('too many entries');
        if (file.originalSize > max.fileBytes) tooBig(`"${file.name}" is too big`);
        total += file.originalSize;
        if (total > max.totalBytes) tooBig('too much data');
        if (file.originalSize >= max.ratioFloorBytes && file.originalSize > file.size * max.ratio)
          tooBig(`"${file.name}" is packed suspiciously well`);
        // fflate keeps only the last of two entries with one name; say so instead
        if (!file.name.endsWith('/')) {
          const key = file.name.replaceAll('\\', '/');
          if (names.has(key))
            throw new PlatformError('invalid-package', `The zip has the entry "${key}" twice`);
          names.add(key);
        }
        return true;
      },
    });
  } catch (cause) {
    if (cause instanceof PlatformError) throw cause;
    throw new PlatformError('invalid-package', 'Not a readable zip file', { cause });
  }
  const files: PackageFile[] = [];
  for (const [path, fileBytes] of Object.entries(entries)) {
    // Directory entries end with a slash and carry no content.
    if (path.endsWith('/')) continue;
    // macOS resource forks added by Finder are not part of the package.
    if (path.startsWith('__MACOSX/')) continue;
    files.push({ path, bytes: fileBytes });
  }
  return createPackageData(files);
}

/** File name without extension (`Exam 1.zip` becomes `Exam 1`). */
export function stripExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

export function formatFromFileName(fileName: string): PackageFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.zip')) return 'zip';
  if (lower.endsWith('.xml')) return 'xml';
  return null;
}

export function extensionFor(format: PackageFormat): string {
  return format === 'zip' ? '.zip' : format === 'xml' ? '.xml' : '';
}

/** A single xml: the bytes of one `.xml` file. */
export function xmlPackage(fileName: string, bytes: Uint8Array): PackageData {
  return createPackageData([{ path: fileName, bytes }]);
}

/** The bytes for a single-xml save. Only valid when the package holds exactly one `.xml` file. */
export function singleXmlBytes(data: PackageData): Uint8Array {
  const [only, ...rest] = data.files;
  if (only === undefined || rest.length > 0 || !only.path.toLowerCase().endsWith('.xml')) {
    throw new PlatformError(
      'invalid-package',
      'A single xml can only hold exactly one .xml file; save as a zip or folder instead',
    );
  }
  return only.bytes;
}

/** Name for a downloaded zip: `<name> YYYY-MM-DD HHMM.zip`, local time (schil.md §7). */
export function downloadFileName(name: string, at: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${String(at.getFullYear())}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}` +
    ` ${pad(at.getHours())}${pad(at.getMinutes())}`;
  return `${sanitizeFileName(name)} ${stamp}.zip`;
}

/** Removes characters that no major file system accepts in a file name. */
export function sanitizeFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
  return cleaned === '' ? 'package' : cleaned;
}
