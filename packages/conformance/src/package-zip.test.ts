import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cp, createElement, createItem, text, writePackage } from '@qti3-editor/qti-model';
import { unzipPackage, zipPackage } from '@qti3-editor/platform';
import { describe, expect } from 'vitest';
import { expectValidQti, skipWithoutSpec, specTest } from './index';

/**
 * A package built with the model, edited (rename, LOM, CSM), written, zipped, unzipped and read
 * again: the model survives the zip unchanged and every document stays XSD-valid (impl§6: a
 * content package is a zip with `imsmanifest.xml` at the root).
 */
describe.skipIf(skipWithoutSpec('xsd'))('package through a zip file (impl§6)', () => {
  specTest(
    ['impl§6', 'impl§6.3', 'impl§6.4'],
    'write, zip, unzip and read gives the same package',
    async () => {
      const pkg = cp.createPackage({ identifier: 'PKG' });
      cp.addFile(pkg, 'media/s.png', new Uint8Array([1, 2, 3]));
      for (const id of ['q1', 'q2']) {
        const d = createItem({ identifier: id, title: id, lang: 'nl' });
        d.root.children.push(
          createElement('qti-item-body', {}, [
            createElement('p', {}, [
              text('x'),
              createElement('img', { src: '../media/s.png', alt: 'a' }),
            ]),
          ]),
        );
        cp.addItem(pkg, d, { path: `items/${id}.xml` });
      }
      cp.finalizePackage(pkg);
      cp.renameFile(pkg, 'media/s.png', 'images/sleutel één.png');
      cp.setLom(pkg, 'manifest', { title: { nl: 'Pakket', en: 'Pack' }, languages: ['nl', 'en'] });
      cp.setCurriculumStandards(
        pkg,
        { resource: 'RES-q1' },
        { goals: [{ guid: 'g', provider: 'p' }] },
      );
      cp.finalizePackage(pkg);

      const written = writePackage(pkg, { pretty: true });
      expect(written.messages.filter((m) => m.severity !== 'info')).toEqual([]);
      const zip = zipPackage({
        files: [...written.files].map(([path, bytes]) => ({ path, bytes })),
      });
      const back = unzipPackage(zip);
      const read = cp.readPackage(new Map(back.files.map((f) => [f.path, f.bytes])));
      expect(read.messages.filter((m) => m.severity !== 'info')).toEqual([]);
      const again = writePackage(read.package as cp.QtiPackage, { pretty: true });
      expect([...again.files.keys()]).toEqual([...written.files.keys()]);
      for (const [path, bytes] of written.files)
        expect(cp.bytesToText(again.files.get(path) as Uint8Array)).toBe(cp.bytesToText(bytes));
      expect(cp.readLomRecords(read.package as cp.QtiPackage, 'manifest')[0]?.fields.title).toEqual(
        {
          nl: 'Pakket',
          en: 'Pack',
        },
      );
      for (const [path, bytes] of again.files)
        if (path.endsWith('.xml')) await expectValidQti(cp.bytesToText(bytes));
      // For the Xerces job (see roundtrip.test.ts): the written manifest and items.
      const out = process.env['QTI_ROUNDTRIP_OUT'];
      if (out !== undefined) {
        for (const [sub, pred] of [
          ['cp', (p: string) => p === 'imsmanifest.xml'],
          ['asi', (p: string) => p.startsWith('items/')],
        ] as const) {
          mkdirSync(join(out, sub), { recursive: true });
          for (const [path, bytes] of again.files)
            if (pred(path))
              writeFileSync(join(out, sub, `package-zip__${path.replaceAll('/', '__')}`), bytes);
        }
      }
    },
  );
});
