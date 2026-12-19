import { cp } from '@qti3-editor/qti-model';
import { unzipPackage } from '@qti3-editor/platform';
import { undo } from '@tiptap/pm/history';
import { describe, expect, it, vi } from 'vitest';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

// ADR 0057, aanvulling 2026-12-12: after the first save of an item that is in no package, the
// saved package is the open package (ux P1-2 point 3; ontwerper-a fault 6).

type Runtime = ReturnType<typeof createTestRuntime>['runtime'];

function mountPage(runtime: Runtime, id: string) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  return editor;
}
const type = (editor: ReturnType<typeof mountPage>, text: string) => {
  const { view } = editor;
  view.dispatch(view.state.tr.insertText(text, view.state.selection.from));
};
const docOf = (runtime: Runtime, id: string) =>
  runtime.store.getState().docs.find((d) => d.id === id);
const filesOn = (controller: ReturnType<typeof createTestRuntime>['controller'], path: string) => {
  const bytes = controller.disk.get(path);
  if (!bytes) throw new Error(`nothing at ${path}`);
  return new Map(unzipPackage(bytes).files.map((f) => [f.path, cp.bytesToText(f.bytes)]));
};

describe('the first save of a new item opens the saved package (ADR 0057)', () => {
  it('the package sheet, the tree and New › Shared text work after the first save', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem();
    type(mountPage(runtime, id), 'Bees');
    expect(runtime.controller.packageData()).toBeNull();
    controller.nextPick('/Documents/bees.zip');
    expect(await runtime.controller.performSaveAs(id, 'bees', 'zip')).toBe(true);

    const data = runtime.controller.packageData();
    expect(data?.files.map((f) => f.path).sort()).toEqual(['imsmanifest.xml', id]);
    const pkg = runtime.store.getState().pkg;
    expect(pkg?.name).toBe('bees');
    expect(pkg?.items.map((i) => [i.id, i.kind])).toEqual([[id, 'item']]);
    // Saved, nothing dirty, the document keeps its page and id.
    expect(docOf(runtime, id)?.status.kind).toBe('saved');
    expect(docOf(runtime, id)?.changes).toBe(0);
    expect(runtime.controller.page.currentItem(id)).not.toBeNull();
    // The disk has the package with a manifest that lists the item.
    const saved = filesOn(controller, '/Documents/bees.zip');
    expect(saved.get('imsmanifest.xml')).toContain(`href="${id}"`);
    expect(saved.get(id)).toContain('Bees');

    runtime.controller.openSharedSheet();
    expect(activeDoc(runtime.store.getState())?.view).toBe('shared');
  });

  it('every open new item joins the package of the first save', async () => {
    const { runtime, controller } = createTestRuntime();
    const first = runtime.controller.newItem();
    const one = mountPage(runtime, first);
    type(one, 'One');
    const second = runtime.controller.newItem();
    type(mountPage(runtime, second), 'Two');
    expect(first).not.toBe(second);
    controller.nextPick('/Documents/two.zip');
    expect(await runtime.controller.performSaveAs(second, 'two', 'zip')).toBe(true);

    const saved = filesOn(controller, '/Documents/two.zip');
    expect(saved.get(first)).toContain('One');
    expect(saved.get(second)).toContain('Two');
    expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toEqual([first, second]);
    for (const id of [first, second]) {
      expect(docOf(runtime, id)?.status.kind).toBe('saved');
      expect(docOf(runtime, id)?.changes).toBe(0);
    }
    // One storage for the package: Save of the first writes the same file.
    type(one, ' more');
    runtime.store.getState().activate(first);
    await runtime.controller.save();
    expect(filesOn(controller, '/Documents/two.zip').get(first)).toContain('One more');
  });

  it('a save of one item keeps what was saved of the others', async () => {
    const { runtime, controller } = createTestRuntime();
    const a = runtime.controller.newItem();
    const pageA = mountPage(runtime, a);
    type(pageA, 'A');
    const b = runtime.controller.newItem();
    const pageB = mountPage(runtime, b);
    type(pageB, 'B');
    controller.nextPick('/Documents/ab.zip');
    expect(await runtime.controller.performSaveAs(a, 'ab', 'zip')).toBe(true);
    type(pageA, '1');
    runtime.store.getState().activate(a);
    await runtime.controller.save();
    type(pageB, '2');
    runtime.store.getState().activate(b);
    await runtime.controller.save();
    const saved = filesOn(controller, '/Documents/ab.zip');
    expect(saved.get(a)).toContain('A1');
    expect(saved.get(b)).toContain('B2');
  });

  it('undo still works after the save, and makes the item dirty again', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem();
    const editor = mountPage(runtime, id);
    type(editor, 'x');
    controller.nextPick('/Documents/x.zip');
    expect(await runtime.controller.performSaveAs(id, 'x', 'zip')).toBe(true);
    expect(docOf(runtime, id)?.status.kind).toBe('saved');
    const view = runtime.controller.page.editor(id)?.view;
    if (!view) throw new Error('no view');
    expect(undo(view.state, view.dispatch)).toBe(true);
    expect(view.state.doc.textContent).not.toContain('x');
    expect(docOf(runtime, id)?.status.kind).toBe('dirty');
  });

  it('close and open again: the saved package has the item', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem();
    type(mountPage(runtime, id), 'Kept');
    controller.nextPick('/Documents/kept.zip');
    expect(await runtime.controller.performSaveAs(id, 'kept', 'zip')).toBe(true);
    runtime.controller.requestClose(id);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(runtime.store.getState().docs).toHaveLength(0);
    controller.nextPick('/Documents/kept.zip');
    await runtime.controller.openPackage('file');
    expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toEqual([id]);
    runtime.controller.openItem({ id, title: 'x', folder: '', draft: false });
    expect(
      cp.bytesToText(
        runtime.controller.packageData()?.files.find((f) => f.path === id)?.bytes ??
          new Uint8Array(),
      ),
    ).toContain('Kept');
  });

  it('a loose XML file is no package: nothing is opened', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem();
    type(mountPage(runtime, id), 'x');
    controller.nextPick('/Documents/x.xml');
    expect(await runtime.controller.performSaveAs(id, 'x', 'xml')).toBe(true);
    expect(runtime.controller.packageData()).toBeNull();
    expect(runtime.store.getState().pkg).toBeNull();
  });

  it('New in this package: the item joins the open package; Save writes it there and keeps the rest', async () => {
    const { runtime, controller } = createTestRuntime();
    const first = runtime.controller.newItem();
    type(mountPage(runtime, first), 'One');
    controller.nextPick('/Documents/pkg.zip');
    expect(await runtime.controller.performSaveAs(first, 'pkg', 'zip')).toBe(true);

    const second = runtime.controller.newItem();
    expect(second).not.toBe(first);
    // In the package at once: its file, its resource, the package storage, dirty.
    expect(runtime.controller.packageData()?.files.some((f) => f.path === second)).toBe(true);
    expect(runtime.controller.storages.get(second)).toBe(runtime.controller.storages.get(first));
    expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toEqual([first, second]);
    type(mountPage(runtime, second), 'Two');
    runtime.store.getState().activate(second);
    // The first save of an item without a title asks for one (walkthrough H8).
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toEqual({ kind: 'saveTitle' });
    runtime.store.getState().set({ dialog: null }); // the dialog closes itself
    runtime.controller.saveItemTitled('Second item');
    await vi.waitFor(() => {
      expect(runtime.store.getState().dialog).toBeNull();
      expect(filesOn(controller, '/Documents/pkg.zip').get(second)).toContain('Two');
    });
    const saved = filesOn(controller, '/Documents/pkg.zip');
    expect(saved.get(first)).toContain('One');
    expect(saved.get(second)).toContain('Two');
    expect(saved.get('imsmanifest.xml')).toContain(`href="${second}"`);
  });
  it('New in this package with a kind: a title from the kind, never the file name (toetsflow 13)', async () => {
    const { runtime, controller } = createTestRuntime();
    const first = runtime.controller.newItem();
    type(mountPage(runtime, first), 'One');
    controller.nextPick('/Documents/pkg.zip');
    expect(await runtime.controller.performSaveAs(first, 'pkg', 'zip')).toBe(true);

    const a = runtime.controller.newQuestion('shortAnswer');
    const b = runtime.controller.newQuestion('shortAnswer');
    const c = runtime.controller.newQuestion('multipleChoice');
    expect([a, b, c].map((id) => docOf(runtime, id)?.attrs.title)).toEqual([
      'Short answer 1',
      'Short answer 2',
      'Multiple choice 1',
    ]);
    // In the package with that title; the item itself has it too.
    const xml = cp.bytesToText(
      runtime.controller.packageData()?.files.find((f) => f.path === a)?.bytes ?? new Uint8Array(),
    );
    expect(xml).toContain('title="Short answer 1"');
    expect(runtime.store.getState().pkg?.items.find((i) => i.id === b)?.title).toBe(
      'Short answer 2',
    );
  });
  it('New test with a package open: the test joins it; Save writes it there without a dialog (doorloop 4.8)', async () => {
    const { runtime, controller } = createTestRuntime();
    const item = runtime.controller.newItem();
    type(mountPage(runtime, item), 'One');
    controller.nextPick('/Documents/pkg.zip');
    expect(await runtime.controller.performSaveAs(item, 'pkg', 'zip')).toBe(true);

    const first = runtime.controller.newTest();
    const second = runtime.controller.newTest();
    expect(second).not.toBe(first);
    for (const id of [first, second]) {
      expect(runtime.controller.packageData()?.files.some((f) => f.path === id)).toBe(true);
      expect(runtime.controller.storages.get(id)).toBe(runtime.controller.storages.get(item));
    }
    runtime.store.getState().activate(second);
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toBeNull();
    const saved = filesOn(controller, '/Documents/pkg.zip');
    expect(saved.get(item)).toContain('One');
    expect(saved.get(first)).toContain('qti-assessment-test');
    expect(saved.get(second)).toContain('qti-assessment-test');
    expect(saved.get(first)).not.toBe(saved.get(second));
    expect(saved.get('imsmanifest.xml')).toContain('imsqti_test_xmlv3p0');
    expect(saved.get('imsmanifest.xml')).toContain(`href="${second}"`);
  });
});
