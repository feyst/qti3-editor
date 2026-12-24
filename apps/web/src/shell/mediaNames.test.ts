// @vitest-environment jsdom
// Two files with the same name never become one: a chosen, pasted or added file whose name is taken
// by another file gets a new name, so no question shows the picture of another (cp-3.0.1 resource
// files are addressed by their path in the package).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { afterEach, describe, expect, it } from 'vitest';
import { addFiles } from './package/fixes';
import { pasteIntoPackage } from './package/listClipboard';
import { copyQuestions, forgetClip } from './package/paste';
import { indexPackage } from './package/lines';
import { createTestRuntime } from './testing';
import { filesSince } from './undoJournal';

afterEach(() => {
  forgetClip();
  document.body.replaceChildren();
});

type Made = ReturnType<typeof createTestRuntime>;
type Runtime = Made['runtime'];

function mountPage(runtime: Runtime, id: string) {
  const host = document.body.appendChild(document.createElement('div'));
  if (!runtime.controller.page.mount(id, host)) throw new Error('no editor');
}

/** What the picture dialog does: choose a file called plant.png, then insert it. */
async function addPlant(runtime: Runtime, id: string, byte: number) {
  const { controller } = runtime;
  mountPage(runtime, id);
  const before = new Map(controller.mediaFiles(id));
  const src = await controller.addMedia(id, new File([new Uint8Array([byte])], 'plant.png'));
  controller.runPageWithFiles(
    id,
    'insert.image',
    { src, alt: 'A plant', decorative: false, width: '', height: '' },
    filesSince(before, new Map(controller.mediaFiles(id))),
  );
}

/** The first byte of the picture each question of the saved package shows. */
function pictures(controller: Made['controller'], path: string): number[] {
  const bytes = controller.disk.get(path);
  if (!bytes) throw new Error(`nothing at ${path}`);
  const files = new Map(unzipPackage(bytes).files.map((f) => [f.path, f.bytes]));
  return [...files]
    .filter(([name]) => name.endsWith('.xml') && name !== 'imsmanifest.xml')
    .flatMap(([name, xml]) => {
      const src = /<img[^>]*\ssrc="([^"]+)"/.exec(cp.bytesToText(xml))?.[1];
      if (src === undefined) return [];
      const folder = name.slice(0, name.lastIndexOf('/') + 1);
      const target = cp.normalisePackagePath(`${folder}${decodeURIComponent(src)}`) ?? src;
      return [files.get(target)?.[0] ?? -1];
    })
    .sort();
}

const xml = (id: string, src?: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${id}" adaptive="false" time-dependent="false"><qti-item-body><p>${id}${src ? `<img src="${src}" alt="x"/>` : ''}</p></qti-item-body></qti-assessment-item>`;

async function openPackage(made: Made, name: string, pictureByte?: number) {
  const pkg = cp.createPackage({ identifier: name });
  for (const n of ['1', '2']) {
    const withPicture = n === '1' && pictureByte !== undefined;
    if (withPicture) cp.addFile(pkg, 'images/plant.png', new Uint8Array([pictureByte]));
    cp.addItem(pkg, parseItem(xml(`${name}${n}`, withPicture ? 'images/plant.png' : undefined)), {
      path: `${name}${n}.xml`,
    });
  }
  made.controller.disk.set(
    `/Documents/${name}.zip`,
    zipPackage(createPackageData(cp.toPackageData(pkg).data.files)),
  );
  made.controller.nextPick(`/Documents/${name}.zip`);
  await made.runtime.controller.openPackage('file');
}

const open = (runtime: Runtime, id: string) => {
  runtime.controller.openItem({ id, title: id, folder: '', draft: false });
  return runtime.store.getState().activeId;
};

describe('[cp-3.0.1:imscp:resource] files with the same name', () => {
  it('two new items each keep their own picture at the first save', async () => {
    const made = createTestRuntime();
    const { runtime, controller } = made;
    const first = runtime.controller.newItem();
    await addPlant(runtime, first, 1);
    const second = runtime.controller.newItem();
    await addPlant(runtime, second, 9);
    controller.nextPick('/Documents/new.zip');
    await runtime.controller.performSaveAs(first, 'new', 'zip');
    expect(pictures(controller, '/Documents/new.zip')).toEqual([1, 9]);
  });

  it('two questions of an open package each keep their own picture', async () => {
    const made = createTestRuntime();
    const { runtime, controller } = made;
    await openPackage(made, 'a');
    await addPlant(runtime, open(runtime, 'a1.xml'), 1);
    await addPlant(runtime, open(runtime, 'a2.xml'), 9);
    await runtime.controller.save();
    expect(pictures(controller, '/Documents/a.zip')).toEqual([1, 9]);
  });

  it('a pasted question does not take the name of a picture that is not saved yet', async () => {
    const made = createTestRuntime();
    const { runtime, controller } = made;
    await openPackage(made, 'b', 9);
    const source = cp.openPackageData(runtime.controller.packageData() ?? createPackageData([]))
      .opened?.package;
    if (!source) throw new Error('no package');
    copyQuestions(source, indexPackage(source), ['b1.xml']);
    await openPackage(made, 'a');
    const tab = open(runtime, 'a2.xml');
    await addPlant(runtime, tab, 1);
    expect(
      pasteIntoPackage(runtime.controller, runtime.store.getState().docs, false),
    ).not.toBeNull();
    await runtime.controller.save();
    expect(pictures(controller, '/Documents/a.zip')).toEqual([1, 9]);
  });

  it('a file added to the images folder does not take the name of a picture that is not saved yet', () => {
    const pkg = cp.createPackage({ identifier: 'p' });
    const reserved = new Map([['images/plant.png', new Uint8Array([1])]]);
    const out = addFiles(
      pkg,
      [{ name: 'plant.png', bytes: new Uint8Array([9]) }],
      'images',
      reserved,
    );
    expect(out.added).toEqual(['images/plant-2.png']);
  });
});
