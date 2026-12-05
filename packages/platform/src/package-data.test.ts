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
