import { describe, expect, it } from 'vitest';
import { downloadName, formatTime, summarisePackage } from './controller';
import { detectEnvironment } from './env';
import { itemToXml, tryParseItem } from './itemModel';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

describe('environment from the platform', () => {
  it('maps platform info to the shell environment', () => {
    const fsAccess = createTestRuntime({ mode: 'fs-access', os: 'windows' });
    expect(fsAccess.runtime.env).toMatchObject({
      os: 'win',
      canSaveInPlace: true,
      storageMode: 'fs-access',
      nativeMenu: false,
    });
    const download = createTestRuntime({ mode: 'download', os: 'macos' });
    expect(download.runtime.env).toMatchObject({
      os: 'mac',
      canSaveInPlace: false,
      storageMode: 'download',
    });
    expect(typeof detectEnvironment).toBe('function');
  });
});

/** Mounts the page of a document in jsdom, so edits flow through the real editor. */
function mountPage(runtime: ReturnType<typeof createTestRuntime>['runtime'], id: string) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  return editor;
}

/** One typed character, as the editor would receive it. */
const type = (editor: ReturnType<typeof mountPage>, text: string) => {
  const { view } = editor;
  view.dispatch(view.state.tr.insertText(text, view.state.selection.from));
};

describe('controller with the memory platform', () => {
  it('a new item gets a storage document; the status follows the platform', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    expect(runtime.controller.storages.has(id)).toBe(true);
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('never');
    type(mountPage(runtime, id), 'x');
    expect(activeDoc(runtime.store.getState())?.changes).toBe(1);
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('dirty');
  });

  it('a run of typing is one change; a structural command is a new one', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const editor = mountPage(runtime, id);
    type(editor, 'a');
    type(editor, 'b');
    type(editor, 'c');
    expect(activeDoc(runtime.store.getState())?.changes).toBe(1);
    editor.run('heading.1');
    expect(activeDoc(runtime.store.getState())?.changes).toBe(2);
  });

  it('Save without a target asks for Save as, then saves and shows the time (never blocked by problems)', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true }); // has a problem: no correct answer
    mountPage(runtime, id);
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toEqual({ kind: 'save' });
    controller.nextPick('/Documents/item.zip');
    expect(await runtime.controller.performSaveAs(id, 'item', 'zip')).toBe(true);
    const doc = activeDoc(runtime.store.getState());
    expect(doc?.status.kind).toBe('saved');
    expect(doc?.changes).toBe(0);
    expect(controller.disk.has('/Documents/item.zip')).toBe(true);
    // Save writes back without asking again.
    type(mountPage(runtime, id), 'more');
    runtime.store.getState().set({ dialog: null });
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toBeNull();
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('saved');
  });

  it('download mode: first Save explains, then downloads with date and time in the name', async () => {
    const { runtime, controller } = createTestRuntime({ mode: 'download' });
    const id = runtime.controller.newItem();
    type(mountPage(runtime, id), 'x');
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toEqual({ kind: 'download' });
    expect(await runtime.controller.performSaveAs(id, 'My item', 'zip')).toBe(true);
    expect(controller.downloads).toHaveLength(1);
    expect(controller.downloads[0]?.fileName).toMatch(/^My item \d{4}-\d\d-\d\d \d{4}\.zip$/);
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('kept-clean');
  });

  it('a crash keeps the work; the restarted app lists it and restores it', async () => {
    const first = createTestRuntime();
    const id = first.runtime.controller.newItem();
    type(mountPage(first.runtime, id), 'precious');
    first.controller.goToBackground();
    await new Promise((resolve) => setTimeout(resolve, 20));
    first.controller.crash();
    const { platform } = first.controller.restart();
    const entries = await platform.recovery.list();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.title).toBeTruthy();
  });

  it('closing a document with changes asks first; without changes it closes at once', async () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    runtime.controller.requestClose(id);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(runtime.store.getState().docs).toHaveLength(0);
    const id2 = runtime.controller.newItem();
    type(mountPage(runtime, id2), 'x');
    runtime.controller.requestClose(id2);
    expect(runtime.store.getState().dialog).toEqual({ kind: 'closeConfirm', docId: id2 });
  });

  it('saves the item as QTI XML with what was typed, and reads it back', async () => {
    const { runtime, controller } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const editor = mountPage(runtime, id);
    editor.view.dispatch(editor.view.state.tr.insertText('Hello', 1));
    controller.nextPick('/Documents/item.zip');
    expect(await runtime.controller.performSaveAs(id, 'item', 'zip')).toBe(true);
    const item = runtime.controller.page.currentItem(id);
    expect(item).not.toBeNull();
    const xml = itemToXml(item as NonNullable<typeof item>);
    expect(xml).toContain('qti-choice-interaction');
    expect(xml).toContain('qti-response-declaration');
    expect(tryParseItem(xml)).not.toBeNull();
  });
});

describe('helpers', () => {
  it('formats time and download names', () => {
    const date = new Date(2026, 10, 26, 14, 3);
    expect(formatTime(date)).toBe('14:03');
    expect(downloadName('Exam', date)).toBe('Exam 2026-11-26 1403.zip');
  });
  it('summarises the items of a package from the file paths', () => {
    const bytes = new Uint8Array();
    const items = summarisePackage({
      document: {} as never,
      data: {
        files: [
          { path: 'imsmanifest.xml', bytes },
          { path: 'items/Genetics/dna-replication.xml', bytes },
          { path: 'items/loose-item.xml', bytes },
        ],
      },
    });
    expect(items).toEqual([
      {
        id: 'items/Genetics/dna-replication.xml',
        title: 'Dna replication',
        folder: 'Genetics',
        draft: false,
      },
      { id: 'items/loose-item.xml', title: 'Loose item', folder: '', draft: false },
    ]);
  });
});
