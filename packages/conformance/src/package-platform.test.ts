import {
  createPackageData,
  unzipPackage,
  zipPackage,
  type StorageMode,
} from '@qti3-editor/platform';
import { createMemoryPlatform } from '@qti3-editor/platform/testing';
import { cp, createElement, createItem, serializeItem, text } from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import { specTest } from './index';

/**
 * Opening and saving packages through the platform layer in every storage mode: what the shell
 * does with `platform.storage` and `cp.openPackageData` / `cp.toPackageData` (impl§6: a package is
 * a zip with `imsmanifest.xml`; a loose QTI file is opened as a package of one resource). The
 * adapters themselves have their own tests in packages/platform; this is the model and platform
 * together. Tauri and the web adapters run the same shared logic as the memory platform (see
 * packages/platform/src/contract.test.ts).
 */
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);

function sampleZip(): Uint8Array {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addFile(pkg, 'media/a.png', new Uint8Array([1, 2, 3]));
  const doc = createItem({ identifier: 'q1', title: 'Q1', lang: 'en' });
  doc.root.children.push(
    createElement('qti-item-body', {}, [
      createElement('p', {}, [
        text('x'),
        createElement('img', { src: '../media/a.png', alt: 'a' }),
      ]),
    ]),
  );
  cp.addItem(pkg, doc, { path: 'items/q1.xml' });
  const { data } = cp.toPackageData(pkg);
  return zipPackage(createPackageData(data.files));
}

const looseItem = (): string => {
  const doc = createItem({ identifier: 'solo', title: 'Solo', lang: 'nl' });
  doc.root.children.push(
    createElement('qti-item-body', {}, [createElement('p', {}, [text('hoi')])]),
  );
  return serializeItem(doc);
};

describe.each<StorageMode>(['native', 'fs-access'])('open and save in %s mode', (mode) => {
  specTest(['impl§6'], 'opens a zip, edits the package and writes it back as a zip', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    controller.disk.set('/in/Exam.zip', sampleZip());
    controller.nextPick('/in/Exam.zip');
    const opened = await platform.storage.openPackage();
    const r = cp.openPackageData(opened?.data ?? { files: [] });
    expect(r.messages.filter((m) => m.severity !== 'info')).toEqual([]);
    const pkg = (r.opened as cp.OpenedQtiPackage).package;
    expect(r.opened?.kind).toBe('package');
    cp.renameFile(pkg, 'media/a.png', 'media/b.png');
    cp.setLom(pkg, 'manifest', { title: { en: 'Exam' } });
    opened?.document.recordChange();
    const out = cp.toPackageData(pkg);
    expect(await opened?.document.save(out.data)).toMatchObject({ kind: 'saved' });
    const back = cp.openPackageData(
      unzipPackage(controller.disk.get('/in/Exam.zip') as Uint8Array),
    );
    expect(back.messages.filter((m) => m.severity !== 'info')).toEqual([]);
    const names = back.opened?.package.files.keys();
    expect([...(names ?? [])].sort()).toEqual(['items/q1.xml', 'media/b.png']);
    expect(dec(back.opened?.package.files.get('items/q1.xml'))).toContain('../media/b.png');
    expect(opened?.document.status).toMatchObject({ kind: 'saved' });
  });

  specTest(
    ['impl§6'],
    'opens a loose item and saves it as a zip (Save as) or back as the xml',
    async () => {
      const { platform, controller } = createMemoryPlatform({ mode });
      controller.disk.set('/in/solo.xml', enc(looseItem()));
      controller.nextPick('/in/solo.xml');
      const opened = await platform.storage.openPackage();
      const r = cp.openPackageData(opened?.data ?? { files: [] });
      expect(r.opened).toMatchObject({ kind: 'item', loosePath: 'solo.xml' });
      const pkg = (r.opened as cp.OpenedQtiPackage).package;
      expect(cp.getResources(pkg.manifest.root)).toHaveLength(1);

      // Back to the xml it came from: only the document, which is what `save` takes for format xml.
      const single = cp.singleDocumentData(pkg);
      expect(single?.files.map((f) => f.path)).toEqual(['solo.xml']);
      expect(await opened?.document.save(single ?? { files: [] })).toMatchObject({ kind: 'saved' });
      expect(dec(controller.disk.get('/in/solo.xml'))).toContain('identifier="solo"');
      // The zip data is not a single xml: the platform refuses it instead of writing a broken file.
      await expect(opened?.document.save(cp.toPackageData(pkg).data)).rejects.toMatchObject({
        code: 'invalid-package',
      });

      // Save as zip: manifest and item, readable again.
      controller.nextPick('/out/solo.zip');
      const doc = platform.storage.create('solo');
      expect(
        await doc.saveAs({ name: 'solo', format: 'zip' }, cp.toPackageData(pkg).data),
      ).toMatchObject({ kind: 'saved' });
      const zipped = unzipPackage(controller.disk.get('/out/solo.zip') as Uint8Array);
      expect(zipped.files.map((f) => f.path).sort()).toEqual(['imsmanifest.xml', 'solo.xml']);
      const again = cp.openPackageData(zipped);
      expect(again.opened?.kind).toBe('package');
      expect(cp.getResources(again.opened?.package.manifest.root as never)[0]?.type).toBe(
        'imsqti_item_xmlv3p0',
      );
    },
  );

  specTest(['impl§6'], 'a file that is not QTI opens as an error, not a package', async () => {
    const { platform, controller } = createMemoryPlatform({ mode });
    controller.disk.set('/in/x.xml', enc('<lom xmlns="http://ltsc.ieee.org/xsd/LOM"/>'));
    controller.nextPick('/in/x.xml');
    const opened = await platform.storage.openPackage();
    const r = cp.openPackageData(opened?.data ?? { files: [] });
    expect(r.opened).toBeUndefined();
    expect(r.messages[0]).toMatchObject({ code: 'cp.not-qti', severity: 'error' });
  });
});

describe('open and save in download mode (Firefox/Safari)', () => {
  specTest(['impl§6'], 'opens a zip and downloads the package as a zip', async () => {
    const { platform, controller } = createMemoryPlatform({ mode: 'download' });
    controller.disk.set('/in/Exam.zip', sampleZip());
    controller.nextPick('/in/Exam.zip');
    const opened = await platform.storage.openPackage();
    const pkg = (cp.openPackageData(opened?.data ?? { files: [] }).opened as cp.OpenedQtiPackage)
      .package;
    cp.renameFile(pkg, 'items/q1.xml', 'items/first.xml');
    opened?.document.recordChange();
    const outcome = await opened?.document.save(cp.toPackageData(pkg).data);
    expect(outcome).toMatchObject({ kind: 'downloaded' });
    const file = controller.downloads[0];
    expect(file?.fileName).toMatch(/^Exam \d{4}-\d\d-\d\d \d{4}\.zip$/);
    const back = cp.openPackageData(unzipPackage(file?.bytes as Uint8Array));
    expect([...(back.opened?.package.files.keys() ?? [])].sort()).toEqual([
      'items/first.xml',
      'media/a.png',
    ]);
    expect(back.messages.filter((m) => m.severity !== 'info')).toEqual([]);
  });
});
