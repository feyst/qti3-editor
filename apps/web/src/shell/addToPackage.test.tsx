// @vitest-environment jsdom
// "Add to package…" for a question that is in none (A4.1; cp-3.0.1 imscp:resource).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { StatusBarView } from './StatusBarView';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';
import { filesSince } from './undoJournal';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const xml = (id: string, src: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${id}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Question ${id}<img src="${src}" alt="A cat"/></p></qti-item-body></qti-assessment-item>`;
const CAT = new Uint8Array([1, 2, 3]);
const DOG = new Uint8Array([4, 5, 6]);
const text = (b: Uint8Array | undefined) => new TextDecoder().decode(b);

type Made = ReturnType<typeof createTestRuntime>;

/** Opens /Documents/quiz.zip: one question "q1" with images/cat.png. */
async function openPackage({ runtime, controller }: Made, item = 'q1') {
  const pkg = cp.createPackage({ identifier: 'quiz' });
  cp.addFile(pkg, 'images/cat.png', CAT);
  cp.addItem(pkg, parseItem(xml(item, 'images/cat.png')), { path: `${item}.xml` });
  controller.disk.set(
    '/Documents/quiz.zip',
    zipPackage(createPackageData(cp.toPackageData(pkg).data.files)),
  );
  controller.nextPick('/Documents/quiz.zip');
  await runtime.controller.openPackage('file');
}

/** Opens /Documents/items/loose.xml with its picture next to it. */
async function openLoose({ runtime, controller }: Made, picture = CAT) {
  controller.disk.set(
    '/Documents/items/loose.xml',
    new TextEncoder().encode(xml('loose', 'images/cat.png')),
  );
  controller.disk.set('/Documents/items/images/cat.png', picture);
  controller.nextPick('/Documents/items/loose.xml');
  await runtime.controller.openPackage('file');
  // With a loose.xml in the open package too, its tab gets an id of its own.
  await expect.poll(() => activeDoc(runtime.store.getState())?.id).toMatch(/^loose\.xml/);
  return activeDoc(runtime.store.getState())?.id ?? '';
}

async function savedQuiz({ runtime, controller }: Made) {
  await runtime.controller.save();
  const zip = controller.disk.get('/Documents/quiz.zip') ?? new Uint8Array();
  return new Map(unzipPackage(zip).files.map((f) => [f.path, f.bytes]));
}

const titles = ({ runtime }: Made) => runtime.store.getState().pkg?.items.map((i) => i.title);

describe('[cp-3.0.1:imscp:resource] Add to package', () => {
  it('copies a new question and its picture into the open package and moves the tab there', async () => {
    const made = createTestRuntime({ mode: 'native' });
    const { runtime } = made;
    await openPackage(made);
    // A loose question next to the open package: made before it was opened.
    runtime.controller.requestClosePackage();
    await expect.poll(() => runtime.store.getState().pkg).toBeNull();
    const id = runtime.controller.newItem({ title: 'Mine' });
    const host = document.body.appendChild(document.createElement('div'));
    runtime.controller.page.mount(id, host);
    const before = new Map(runtime.controller.mediaFiles(id));
    const src = await runtime.controller.addMedia(id, new File([DOG], 'dog.png'));
    runtime.controller.runPageWithFiles(
      id,
      'insert.image',
      { src, alt: 'A dog', decorative: false, width: '', height: '' },
      filesSince(before, new Map(runtime.controller.mediaFiles(id))),
    );
    await openPackage(made);
    runtime.store.getState().activate(id);

    expect(runtime.controller.canAddToPackage(id)).toBe(true);
    const targets = runtime.controller.packageTargets(id);
    expect(targets.map((t) => t.name)).toEqual(['quiz']);
    expect(await runtime.controller.addToPackage(id, { id: targets[0]?.id ?? '' })).toBe(true);

    expect(titles(made)).toEqual(['q1', 'Mine']);
    expect(activeDoc(runtime.store.getState())?.attrs.title).toBe('Mine');
    expect(runtime.store.getState().docs.filter((d) => d.attrs.title === 'Mine')).toHaveLength(1);
    const files = await savedQuiz(made);
    expect(files.get(src)).toEqual(DOG);
    expect(text(files.get('imsmanifest.xml'))).toContain(`href="${id}"`);
    expect(text(files.get('imsmanifest.xml'))).toContain(`<file href="${src}"`);
  });

  it('[ADR 0004] leaves a loose .xml as it is and gives its picture a name of its own', async () => {
    const made = createTestRuntime({ mode: 'native' });
    const { runtime, controller } = made;
    await openPackage(made, 'loose');
    const id = await openLoose(made, DOG);
    const onDisk = controller.disk.get('/Documents/items/loose.xml');

    const [target] = runtime.controller.packageTargets(id);
    expect(await runtime.controller.addToPackage(id, { id: target?.id ?? '' })).toBe(true);

    expect(titles(made)).toHaveLength(2);
    const files = await savedQuiz(made);
    // The package had another loose.xml and another images/cat.png: neither is overwritten.
    expect(files.get('images/cat.png')).toEqual(CAT);
    expect(files.get('images/cat-copy.png')).toEqual(DOG);
    expect(text(files.get('loose-copy.xml'))).toContain('src="images/cat-copy.png"');
    expect(controller.disk.get('/Documents/items/loose.xml')).toEqual(onDisk);
    expect(runtime.store.getState().docs.some((d) => d.id === id)).toBe(false);
  });

  it('[ADR 0013] is one step of the package: undo takes the question out again', async () => {
    const made = createTestRuntime({ mode: 'native' });
    const { runtime } = made;
    await openPackage(made);
    const id = await openLoose(made);
    const [target] = runtime.controller.packageTargets(id);
    await runtime.controller.addToPackage(id, { id: target?.id ?? '' });
    runtime.controller.requestClose(activeDoc(runtime.store.getState())?.id ?? '');
    await expect.poll(() => activeDoc(runtime.store.getState())?.view).toBe('package');
    runtime.controller.openPackageList();
    runtime.controller.undoRedo('undo');
    await expect.poll(() => titles(made)).toEqual(['q1']);
  });

  it('asks for the package file when none is open, and does nothing when that is cancelled', async () => {
    const made = createTestRuntime({ mode: 'native' });
    const { runtime, controller } = made;
    await openPackage(made);
    runtime.controller.requestClosePackage();
    await expect.poll(() => runtime.store.getState().pkg).toBeNull();
    const id = await openLoose(made);
    expect(runtime.controller.packageTargets(id)).toEqual([]);
    controller.nextPick(null);
    expect(await runtime.controller.addToPackage(id, 'file')).toBe(false);
    expect(activeDoc(runtime.store.getState())?.id).toBe(id);
    controller.nextPick('/Documents/quiz.zip');
    expect(await runtime.controller.addToPackage(id, 'file')).toBe(true);
    expect(titles(made)).toHaveLength(2);
    expect((await savedQuiz(made)).size).toBeGreaterThan(3);
  });

  it('[cp-3.0.1] is not offered for a question that is in a package', async () => {
    const made = createTestRuntime();
    await openPackage(made);
    const [summary] = made.runtime.store.getState().pkg?.items ?? [];
    if (!summary) throw new Error('no item');
    made.runtime.controller.openItem(summary);
    const id = activeDoc(made.runtime.store.getState())?.id ?? '';
    expect(made.runtime.controller.canAddToPackage(id)).toBe(false);
  });

  it('says that a chosen file is no package, and leaves it closed', async () => {
    const made = createTestRuntime({ mode: 'native' });
    const { runtime, controller } = made;
    const id = await openLoose(made);
    const tabs = runtime.store.getState().docs.length;
    controller.disk.set('/Documents/other.xml', new TextEncoder().encode(xml('other', 'x.png')));
    controller.nextPick('/Documents/other.xml');

    expect(await runtime.controller.addToPackage(id, 'file')).toBe(false);

    expect(controller.messages.map((m) => m.message).join()).toContain('other is not a package');
    expect(runtime.store.getState().docs).toHaveLength(tabs);
    expect(activeDoc(runtime.store.getState())?.id).toBe(id);
  });

  /** A new question next to the open package, with text typed into it. */
  async function typed(made: Made, title: string) {
    const { runtime } = made;
    await openPackage(made);
    runtime.controller.requestClosePackage();
    await expect.poll(() => runtime.store.getState().pkg).toBeNull();
    const id = runtime.controller.newItem({ title });
    const host = document.body.appendChild(document.createElement('div'));
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    editor.view.dispatch(editor.view.state.tr.insertText('Typed before adding.'));
    await openPackage(made);
    runtime.store.getState().activate(id);
    return { id, editor };
  }

  it('[ADR 0062] keeps the undo history of the page when nothing had to be renamed', async () => {
    const made = createTestRuntime({ mode: 'native' });
    const { runtime } = made;
    const { id, editor } = await typed(made, 'Mine');
    const [target] = runtime.controller.packageTargets(id);

    expect(await runtime.controller.addToPackage(id, { id: target?.id ?? '' })).toBe(true);

    expect(activeDoc(runtime.store.getState())?.id).toBe(id);
    expect(runtime.store.getState().statusNote).toBeNull();
    runtime.controller.undoRedo('undo');
    expect(editor.view.state.doc.textContent).not.toContain('Typed before adding.');
  });

  it('[ADR 0057] says in the status bar that undo starts again when names had to change', async () => {
    const made = createTestRuntime({ mode: 'native' });
    const { runtime, wrapper } = made;
    // The package has a question of the same name.
    const { id } = await typed(made, 'q1');
    const [target] = runtime.controller.packageTargets(id);
    expect(await runtime.controller.addToPackage(id, { id: target?.id ?? '' })).toBe(true);
    render(<StatusBarView />, { wrapper });
    expect(document.body.textContent).toContain('Undo does not go back to before');
  });
});
