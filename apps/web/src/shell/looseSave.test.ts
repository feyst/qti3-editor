// @vitest-environment jsdom
// A new item that is in no package is saved as Word saves a document: itself and its own files, to
// its own file. A package that is open next to it never goes along (ADR 0057, aanvulling 2026-12-24).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from './testing';
import { filesSince } from './undoJournal';

afterEach(() => {
  document.body.replaceChildren();
});

type Made = ReturnType<typeof createTestRuntime>;

const xml = (id: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${id}" adaptive="false" time-dependent="false"><qti-item-body><p>${id} of the package<img src="images/plant.png" alt="x"/></p></qti-item-body></qti-assessment-item>`;

/** A loose item with a picture and words, then a package with a picture of the same name next to it. */
async function looseNextToPackage(before2?: (made: Made) => void) {
  const made = createTestRuntime();
  const { runtime, controller } = made;
  const id = runtime.controller.newItem();
  const host = document.body.appendChild(document.createElement('div'));
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  editor.view.dispatch(editor.view.state.tr.insertText('My own question'));
  const before = new Map(runtime.controller.mediaFiles(id));
  const src = await runtime.controller.addMedia(id, new File([new Uint8Array([1])], 'plant.png'));
  runtime.controller.runPageWithFiles(
    id,
    'insert.image',
    { src, alt: 'A plant', decorative: false, width: '', height: '' },
    filesSince(before, new Map(runtime.controller.mediaFiles(id))),
  );

  before2?.(made);

  const pkg = cp.createPackage({ identifier: 'b' });
  cp.addFile(pkg, 'images/plant.png', new Uint8Array([9]));
  for (const n of ['b1', 'b2']) cp.addItem(pkg, parseItem(xml(n)), { path: `${n}.xml` });
  const original = zipPackage(createPackageData(cp.toPackageData(pkg).data.files));
  controller.disk.set('/Documents/b.zip', original);
  controller.nextPick('/Documents/b.zip');
  await runtime.controller.openPackage('file');
  runtime.store.getState().activate(id);
  return { ...made, id, original };
}

const saved = (controller: Made['controller'], path: string) =>
  new Map(
    unzipPackage(controller.disk.get(path) ?? new Uint8Array()).files.map((f) => [f.path, f.bytes]),
  );

describe('saving a new item while a package is open', () => {
  it('[cp-3.0.1:imscp:manifest] writes a package of that item and its picture, and nothing else', async () => {
    const { runtime, controller, id, original } = await looseNextToPackage();
    controller.nextPick('/Documents/mine.zip');
    expect(await runtime.controller.performSaveAs(id, 'mine', 'zip')).toBe(true);
    const files = saved(controller, '/Documents/mine.zip');
    expect([...files.keys()].sort()).toEqual(['images/plant.png', 'imsmanifest.xml', id]);
    expect(files.get('images/plant.png')?.[0]).toBe(1);
    expect(controller.disk.get('/Documents/b.zip')).toEqual(original);
    // The panel shows the package of the tab in front: the new one, with this item only.
    expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toEqual([id]);
    // Its own document now, as Word: saving again writes the same, without the other package.
    await runtime.controller.save();
    expect([...saved(controller, '/Documents/mine.zip').keys()].sort()).toEqual([
      'images/plant.png',
      'imsmanifest.xml',
      id,
    ]);
    expect(runtime.controller.hasUnsavedWork()).toBe(false);
  });

  it('[asi-3.0.1:qti-assessment-test] a new test made before the package opened takes none of its files', async () => {
    let test = '';
    const { runtime, controller } = await looseNextToPackage((made) => {
      test = made.runtime.controller.newTest();
    });
    runtime.store.getState().activate(test);
    controller.nextPick('/Documents/quiz.zip');
    expect(await runtime.controller.performSaveAs(test, 'quiz', 'zip')).toBe(true);
    const names = [...saved(controller, '/Documents/quiz.zip').keys()];
    expect(names).toContain(test);
    expect(names.filter((n) => /^b\d\.xml$|^images/.test(n))).toEqual([]);
  });

  it('[cp-3.0.1:imscp:resources] as one XML file, an item without pictures is that file alone', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem();
    const pkg = cp.createPackage({ identifier: 'b' });
    cp.addItem(pkg, parseItem(xml('b1')), { path: 'b1.xml' });
    cp.addItem(pkg, parseItem(xml('b2')), { path: 'b2.xml' });
    controller.disk.set(
      '/Documents/b.zip',
      zipPackage(createPackageData(cp.toPackageData(pkg).data.files)),
    );
    controller.nextPick('/Documents/b.zip');
    await runtime.controller.openPackage('file');
    controller.nextPick('/Documents/mine.xml');
    expect(await runtime.controller.performSaveAs(id, 'mine', 'xml')).toBe(true);
    const text = cp.bytesToText(controller.disk.get('/Documents/mine.xml') ?? new Uint8Array());
    expect(text).toContain('<qti-assessment-item');
    expect(text).not.toContain('of the package');
  });

  it('[ADR 0013] keeps a recovery copy of the item alone', async () => {
    const { runtime, id } = await looseNextToPackage();
    const storage = runtime.controller.storages.get(id);
    runtime.store.getState().update(id, (d) => {
      d.attrs.title = 'Mine';
    });
    storage?.recordLayout();
    await storage?.flushRecovery();
    const copy = await runtime.context.platform.recovery.load(storage?.id ?? '');
    expect(copy?.data.files.map((f) => f.path)).not.toContain('b1.xml');
    expect(copy?.data.files.map((f) => f.path)).not.toContain('b2.xml');
  });
});
