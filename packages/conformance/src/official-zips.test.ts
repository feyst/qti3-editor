import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { convertPackage } from '@qti3-editor/qti-import';
import { canonicalForm, cp, parseDocument } from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import { EXAMPLES_DIR, skipWithoutSpec, specTest, validateQtiAll } from './index';

// The zip files 1EdTech publishes with its examples, as a user opens them (package-test-save.test.ts reads the
// unpacked directories next to them): every zip opens, and saving it without a change keeps every file.

type Files = ReturnType<typeof unzipPackage>['files'];

/** The one zip that is still QTI 2.1 inside: the app converts it on opening. */
const QTI2 = 'qti-examples/qtiv3-examples/PCI/sample_pci.zip';

const zips = (): string[] =>
  readdirSync(EXAMPLES_DIR, { recursive: true, encoding: 'utf8' })
    .map((f) => f.split('\\').join('/'))
    .filter((f) => f.endsWith('.zip'))
    .sort();
const read = (name: string): Files =>
  unzipPackage(new Uint8Array(readFileSync(join(EXAMPLES_DIR, name)))).files;

/** Opens and saves the files as the editor does, through a new zip; `null` when they do not open. */
function save(files: Files): Files | null {
  const pkg = cp.openPackageData({ files }).opened?.package;
  if (!pkg) return null;
  return unzipPackage(zipPackage(createPackageData(cp.toPackageData(pkg).data.files))).files;
}

/** A document without the version in its schema location, which a save moves to 3.0.1 (ADR 0006). */
const meaning = (bytes: Uint8Array): string =>
  canonicalForm(parseDocument(cp.bytesToText(bytes))).replaceAll(
    'imsqti_asiv3p0_v1p0.xsd',
    'imsqti_asiv3p0p1_v1p0.xsd',
  );

function sameFile(path: string, a: Uint8Array, b: Uint8Array): boolean {
  if (Buffer.compare(a, b) === 0) return true;
  return path.endsWith('.xml') && meaning(a) === meaning(b);
}

describe.skipIf(skipWithoutSpec('examples'))('the official example zips', () => {
  specTest(
    'impl§6',
    'every zip opens, and a save without a change keeps every file',
    () => {
      const names = zips().filter((n) => n !== QTI2);
      expect(names.length).toBeGreaterThanOrEqual(26);
      const bad = names.flatMap((name) => {
        const before = read(name);
        const saved = save(before);
        if (!saved) return [`${name}: does not open`];
        const after = new Map(saved.map((f) => [f.path, f.bytes]));
        return before.flatMap((f) => {
          const now = after.get(f.path);
          if (!now) return [`${name}: ${f.path} is gone`];
          // The manifest follows the documents: package-test-save.test.ts checks what it keeps.
          if (f.path === cp.MANIFEST_PATH || sameFile(f.path, f.bytes, now)) return [];
          return [`${name}: ${f.path} changed`];
        });
      });
      expect(bad).toEqual([]);
    },
    120_000,
  );

  specTest('impl§6', 'the PCI example that is QTI 2.1 inside is converted, with every file', () => {
    const before = read(QTI2);
    const { files, report } = convertPackage(new Map(before.map((f) => [f.path, f.bytes])));
    expect(report.version).toBe('2.1');
    expect(report.omitted).toEqual([]);
    expect(report.counts.error).toBe(0);
    expect([...(files?.keys() ?? [])].sort()).toEqual(before.map((f) => f.path).sort());
    const saved = save([...(files ?? [])].map(([path, bytes]) => ({ path, bytes })));
    expect(saved?.map((f) => f.path).sort()).toEqual(before.map((f) => f.path).sort());
  });

  describe.skipIf(skipWithoutSpec('xsd'))('XSD validity', () => {
    specTest(
      ['impl§6', 'info§2.12'],
      'every saved manifest, and the converted PCI item, is XSD-valid',
      async () => {
        const documents = zips().flatMap((name) => {
          const source = read(name);
          const converted =
            name === QTI2
              ? [
                  ...(convertPackage(new Map(source.map((f) => [f.path, f.bytes]))).files ?? []),
                ].map(([path, bytes]) => ({ path, bytes }))
              : source;
          return (save(converted) ?? [])
            .filter(
              (f) => f.path === cp.MANIFEST_PATH || (name === QTI2 && f.path.endsWith('.xml')),
            )
            .map((f) => ({ name: `${name} ${f.path}`, xml: cp.bytesToText(f.bytes) }));
        });
        expect(documents.length).toBeGreaterThanOrEqual(28);
        const results = await validateQtiAll(documents.map((d) => d.xml));
        expect(
          results.flatMap((r, i) =>
            r.valid ? [] : [`${documents[i]?.name ?? '?'}: ${r.errors[0]?.message.trim() ?? ''}`],
          ),
        ).toEqual([]);
      },
      300_000,
    );
  });
});
