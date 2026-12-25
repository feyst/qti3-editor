import { describe, expect, it } from 'vitest';
import { Zip, ZipPassThrough, zipSync } from 'fflate';
import {
  createPackageData,
  downloadFileName,
  normalizePackagePath,
  singleXmlBytes,
  textFile,
  unzipPackage,
  zipPackage,
} from './core/package-data';
import { readFromDir, writeToTarget } from './core/file-io';
import { PlatformError } from './types';

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe('zip round trip', () => {
  it('keeps paths and bytes', () => {
    const data = createPackageData([
      textFile('imsmanifest.xml', '<manifest/>'),
      textFile('items/q1.xml', '<qti-assessment-item/>'),
      { path: 'media/blob.bin', bytes: new Uint8Array([0, 255, 1, 2, 3]) },
    ]);
    const back = unzipPackage(zipPackage(data));
    expect(back.files.map((f) => f.path).toSorted()).toEqual([
      'imsmanifest.xml',
      'items/q1.xml',
      'media/blob.bin',
    ]);
    expect(text(back.files.find((f) => f.path === 'items/q1.xml')!.bytes)).toBe(
      '<qti-assessment-item/>',
    );
    expect([...back.files.find((f) => f.path === 'media/blob.bin')!.bytes]).toEqual([
      0, 255, 1, 2, 3,
    ]);
  });

  it('skips directory entries and macOS resource forks', () => {
    const bytes = zipSync({
      'a/': new Uint8Array(),
      'a/b.xml': new Uint8Array([1]),
      '__MACOSX/a/._b.xml': new Uint8Array([2]),
    });
    expect(unzipPackage(bytes).files.map((f) => f.path)).toEqual(['a/b.xml']);
  });

  const junk = [
    '.DS_Store',
    'a/.DS_Store',
    'a/Thumbs.db',
    'thumbs.db',
    'a/desktop.ini',
    '._imsmanifest.xml',
    'a/._b.xml',
  ];

  it('skips the files that a file manager adds', () => {
    const bytes = zipSync(
      Object.fromEntries(
        [...junk, 'a/b.xml', 'a/x._y.xml', 'a/my.DS_Store'].map((p) => [p, new Uint8Array([1])]),
      ),
    );
    expect(
      unzipPackage(bytes)
        .files.map((f) => f.path)
        .toSorted(),
    ).toEqual(['a/b.xml', 'a/my.DS_Store', 'a/x._y.xml']);
  });

  it('skips the same files in a folder', async () => {
    const paths = [...junk, 'a/b.xml'];
    const loaded = await readFromDir('pkg', {
      list: () => Promise.resolve(paths),
      read: () => Promise.resolve(new Uint8Array([1])),
    } as unknown as Parameters<typeof readFromDir>[1]);
    expect(loaded.data.files.map((f) => f.path)).toEqual(['a/b.xml']);
  });

  it('rejects bytes that are not a zip', () => {
    expect(() => unzipPackage(new Uint8Array([1, 2, 3]))).toThrow(PlatformError);
  });

  it('rejects zip-slip paths from a hostile archive', () => {
    const bytes = zipSync({ '../evil.xml': new Uint8Array([1]) });
    expect(() => unzipPackage(bytes)).toThrow(/Unsafe path/);
  });
});

describe('what a package may not be', () => {
  it('refuses two files with one path instead of dropping one', () => {
    expect(() => createPackageData([textFile('a\\x.xml', '1'), textFile('a/x.xml', '2')])).toThrow(
      /twice/,
    );
    expect(() =>
      zipPackage({ files: [textFile('a\\x.xml', '1'), textFile('a/x.xml', '2')] }),
    ).toThrow(/twice/);
  });

  it('refuses a zip that names an entry twice', () => {
    const chunks: Uint8Array[] = [];
    const zip = new Zip((err, chunk) => {
      if (err) throw err;
      chunks.push(chunk);
    });
    for (const byte of [1, 2]) {
      const entry = new ZipPassThrough('a.xml');
      zip.add(entry);
      entry.push(new Uint8Array([byte]), true);
    }
    zip.end();
    const total = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
    let at = 0;
    for (const c of chunks) {
      total.set(c, at);
      at += c.length;
    }
    expect(() => unzipPackage(total)).toThrow(/twice/);
  });

  it('refuses a zip over the limits before it inflates anything', () => {
    const bytes = zipSync({ 'a.xml': new Uint8Array(1000), 'b.xml': new Uint8Array(1000) });
    expect(() => unzipPackage(bytes, { entries: 1 })).toThrow(/too many entries/);
    expect(() => unzipPackage(bytes, { fileBytes: 999 })).toThrow(/too big/);
    expect(() => unzipPackage(bytes, { totalBytes: 1500 })).toThrow(/too much data/);
    expect(() => unzipPackage(bytes, { ratio: 2, ratioFloorBytes: 100 })).toThrow(
      /packed suspiciously/,
    );
    expect(unzipPackage(bytes).files).toHaveLength(2);
  });
});

describe('normalizePackagePath', () => {
  it.each([
    ['a/b.xml', 'a/b.xml'],
    ['a\\b.xml', 'a/b.xml'],
    ['./a//b.xml', 'a/b.xml'],
  ])('normalises %s', (input, expected) => {
    expect(normalizePackagePath(input)).toBe(expected);
  });

  it.each(['/etc/passwd', 'C:\\x.xml', 'a/../../b', '..', ''])('rejects %j', (input) => {
    expect(() => normalizePackagePath(input)).toThrow(PlatformError);
  });
});

describe('singleXmlBytes', () => {
  it('accepts exactly one xml file', () => {
    expect(singleXmlBytes(createPackageData([textFile('q.xml', '<a/>')]))).toBeInstanceOf(
      Uint8Array,
    );
  });
  it.each([[[]], [[textFile('a.xml', '1'), textFile('b.xml', '2')]], [[textFile('a.png', '1')]]])(
    'rejects %j',
    (files) => {
      expect(() => singleXmlBytes(createPackageData(files))).toThrow(PlatformError);
    },
  );
});

describe('downloadFileName', () => {
  it('appends local date and time (schil.md §7)', () => {
    expect(downloadFileName('Exam 1', new Date(2026, 10, 26, 14, 3))).toBe(
      'Exam 1 2026-11-26 1403.zip',
    );
  });
  it('cleans characters that a file system rejects', () => {
    expect(downloadFileName('a/b:c', new Date(2026, 0, 2, 3, 4))).toBe('a_b_c 2026-01-02 0304.zip');
    expect(downloadFileName('  ', new Date(2026, 0, 2, 3, 4))).toBe('package 2026-01-02 0304.zip');
  });
});

/** A zip of one entry with the given bytes, as fflate writes it. */
const oneEntryZip = (name: string, data: Uint8Array, level: 0 | 6 = 0): Uint8Array =>
  zipSync({ [name]: [data, { level }] });

/** Offsets of every central directory header (signature 0x02014b50) and local header (0x04034b50). */
function headers(zip: Uint8Array, signature: number): number[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const out: number[] = [];
  for (let i = 0; i + 4 <= zip.length; i++) if (view.getUint32(i, true) === signature) out.push(i);
  return out;
}

describe('opening a zip from outside (robustness)', () => {
  it.each([
    ['an absolute path', '/etc/cron.d/evil'],
    ['a drive letter', 'C:\\Windows\\evil.xml'],
    ['a drive letter with forward slashes', 'c:/evil.xml'],
    ['backslashes that climb out', 'a\\..\\..\\evil.xml'],
    ['a parent folder', '../evil.xml'],
    ['a parent folder in the middle', 'items/../../evil.xml'],
    ['a UNC path', '\\\\server\\share\\evil.xml'],
    ['a NUL character', 'a\0b.xml'],
  ])('refuses an entry with %s and says which', (_what, name) => {
    const bytes = zipSync({ 'imsmanifest.xml': new Uint8Array([1]), [name]: new Uint8Array([2]) });
    let caught: unknown;
    try {
      unzipPackage(bytes);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(PlatformError);
    expect((caught as PlatformError).code).toBe('invalid-package');
  });

  it('refuses an encrypted zip with a message that says so', () => {
    const zip = oneEntryZip('a.xml', new Uint8Array([1, 2, 3]));
    for (const at of [...headers(zip, 0x04034b50), ...headers(zip, 0x02014b50)]) {
      const flagsAt = at + (zip[at + 3] === 0x04 && zip[at + 2] === 0x03 ? 6 : 8);
      zip[flagsAt] = (zip[flagsAt] ?? 0) | 1;
    }
    expect(() => unzipPackage(zip)).toThrow(/encrypted|password/i);
  });

  it('refuses a truncated zip and a zip whose data is damaged, never returns half a package', () => {
    const zip = oneEntryZip('a.xml', new Uint8Array(2000).fill(65), 6);
    expect(() => unzipPackage(zip.subarray(0, zip.length - 10))).toThrow(PlatformError);
    expect(() => unzipPackage(zip.subarray(0, 40))).toThrow(PlatformError);
    const damaged = zip.slice();
    const local = headers(damaged, 0x04034b50)[0] as number;
    for (let i = local + 40; i < local + 60; i++) damaged[i] = 0xff;
    expect(() => unzipPackage(damaged)).toThrow(PlatformError);
  });

  it('does not trust a size that the zip directory understates', () => {
    const big = new Uint8Array(3_000_000); // zeros: packs to a few KB
    const zip = oneEntryZip('a.xml', big, 6);
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    for (const at of headers(zip, 0x02014b50)) view.setUint32(at + 24, 10, true);
    for (const at of headers(zip, 0x04034b50)) view.setUint32(at + 22, 10, true);
    let result: ReturnType<typeof unzipPackage> | undefined;
    try {
      result = unzipPackage(zip);
    } catch (e) {
      expect(e).toBeInstanceOf(PlatformError);
    }
    // either it refuses, or what it returns is the whole file: never a file cut at the false size
    if (result) expect(result.files[0]?.bytes.length).toBe(big.length);
  });
});

describe('writing a folder: names that differ only in capitals', () => {
  const memoryDir = () => {
    const written: string[] = [];
    const io = {
      list: () => Promise.resolve([] as string[]),
      read: () => Promise.resolve(new Uint8Array()),
      write: (path: string) => {
        written.push(path);
        return Promise.resolve();
      },
      remove: () => Promise.resolve(),
    };
    return { io, written };
  };
  const target = (io: ReturnType<typeof memoryDir>['io']) => ({
    ref: 'folder:x',
    fileName: 'x',
    location: 'x',
    format: 'folder' as const,
    target: { kind: 'folder' as const, io },
    knownPaths: new Set<string>(),
  });

  it('refuses before writing anything: on Windows and macOS the second file would replace the first', async () => {
    const { io, written } = memoryDir();
    const data = createPackageData([
      textFile('imsmanifest.xml', '<m/>'),
      textFile('Img/a.png', '1'),
      textFile('img/A.png', '2'),
    ]);
    await expect(writeToTarget(target(io), data)).rejects.toThrow(/capitals/);
    expect(written).toEqual([]);
  });

  it('a zip may hold such names: it keeps both', () => {
    const data = createPackageData([textFile('Img/a.png', '1'), textFile('img/A.png', '2')]);
    expect(unzipPackage(zipPackage(data)).files).toHaveLength(2);
  });
});

describe('the files of a save to a folder are no part of a package (ADR 0013)', () => {
  it('createPackageData and unzipPackage leave them out', () => {
    const files = [
      textFile('imsmanifest.xml', '<m/>'),
      textFile('.qti-editor-journal.json', '{}'),
      textFile('.qti-editor-old-0', 'x'),
      textFile('.qti-editor-old-12', 'x'),
      textFile('items/.qti-editor-old-0', 'keeps: not at the root'),
    ];
    const expected = ['imsmanifest.xml', 'items/.qti-editor-old-0'];
    expect(createPackageData(files).files.map((f) => f.path)).toEqual(expected);
    const zip = zipPackage({ files: files.map((f) => ({ ...f, path: f.path })) });
    expect(unzipPackage(zip).files.map((f) => f.path)).toEqual(expected);
  });
});
