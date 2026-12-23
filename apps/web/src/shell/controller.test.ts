import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { zipPackage } from '@qti3-editor/platform';
import { redo, undo } from '@tiptap/pm/history';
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

  it('[ADR 0013] a new item stays a draft while it is edited, so its to-do notes stay calm', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    expect(activeDoc(runtime.store.getState())?.draft).toBe(true);
    type(mountPage(runtime, id), 'x');
    expect(activeDoc(runtime.store.getState())?.status.kind).toBe('dirty');
    expect(activeDoc(runtime.store.getState())?.draft).toBe(true);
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

/** UTF-16 little endian with a byte order mark: what Notepad calls "Unicode". */
function utf16le(text: string): Uint8Array {
  const out = new Uint8Array(2 + text.length * 2);
  out.set([0xff, 0xfe]);
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    out[2 + 2 * i] = unit & 0xff;
    out[3 + 2 * i] = unit >> 8;
  }
  return out;
}

describe('a package whose item is in UTF-16 (xml appendix F)', () => {
  const xml =
    '<?xml version="1.0" encoding="UTF-16"?>\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="Één vraag" adaptive="false" time-dependent="false"><qti-item-body><p>Zoë</p></qti-item-body></qti-assessment-item>';

  it('opens the item through the controller, not as an empty one', async () => {
    const { runtime, controller } = createTestRuntime();
    controller.disk.set(
      '/Documents/utf16.zip',
      zipPackage({
        files: [
          { path: 'imsmanifest.xml', bytes: new TextEncoder().encode('<manifest/>') },
          { path: 'items/q1.xml', bytes: utf16le(xml) },
        ],
      }),
    );
    controller.nextPick('/Documents/utf16.zip');
    await runtime.controller.openPackage('file');
    runtime.controller.openItem({ id: 'items/q1.xml', title: 'Q1', folder: '', draft: false });
    const opened = runtime.controller.page.currentItem('items/q1.xml');
    expect(opened).not.toBeNull();
    expect(activeDoc(runtime.store.getState())?.attrs.title).toBe('Één vraag');
  });
});

describe('helpers', () => {
  it('formats time and download names', () => {
    const date = new Date(2026, 10, 26, 14, 3);
    expect(formatTime(date)).toBe('14:03');
    expect(downloadName('Exam', date)).toBe('Exam 2026-11-26 1403.zip');
  });
  it('without a readable manifest: the root element and the title of each file (ux P1-2)', () => {
    const bytes = (xml: string) => new TextEncoder().encode(xml);
    const items = summarisePackage({
      document: {} as never,
      data: {
        files: [
          { path: 'imsmanifest.xml', bytes: bytes('<manifest/>') },
          {
            path: 'items/Genetics/dna-replication.xml',
            bytes: bytes('<qti-assessment-item identifier="d" title="DNA replication"/>'),
          },
          { path: 'items/loose-item.xml', bytes: bytes('<qti-assessment-item identifier="l"/>') },
          { path: 'tests/exam.xml', bytes: bytes('<qti-assessment-test identifier="t"/>') },
          { path: 'notes.xml', bytes: bytes('<notes/>') },
        ],
      },
    });
    expect(items).toEqual([
      {
        id: 'items/Genetics/dna-replication.xml',
        title: 'DNA replication',
        folder: 'Genetics',
        draft: false,
        identifier: 'd',
        kind: 'item',
      },
      {
        id: 'items/loose-item.xml',
        title: '',
        folder: '',
        draft: false,
        identifier: 'l',
        kind: 'item',
      },
      {
        id: 'tests/exam.xml',
        title: 'Exam',
        folder: '',
        draft: false,
        identifier: 't',
        kind: 'test',
      },
    ]);
  });
  it('sorts the documents of a package by what they are, not by folder, each with its name (ux P1-2)', () => {
    const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
    const p = cp.createPackage({ identifier: 'PKG' });
    cp.addStimulus(
      p,
      parseStimulus(
        `<qti-assessment-stimulus xmlns="${NS}" identifier="tide" title="Tide table"><qti-stimulus-body><p>High tide</p></qti-stimulus-body></qti-assessment-stimulus>`,
      ),
      { path: 'stimuli/tide-table.xml' },
    );
    cp.addItem(
      p,
      parseItem(
        `<qti-assessment-item xmlns="${NS}" identifier="q1" title="Q 1" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
      ),
      { path: 'items/q1.xml' },
    );
    cp.addItem(
      p,
      parseItem(
        `<qti-assessment-item xmlns="${NS}" identifier="q2" adaptive="false" time-dependent="false"><qti-item-body><p>Which planet is the largest?</p><p>Pick one.</p></qti-item-body></qti-assessment-item>`,
      ),
      { path: 'items/q2.xml' },
    );
    cp.addItem(
      p,
      parseItem(
        `<qti-assessment-item xmlns="${NS}" identifier="q3" adaptive="false" time-dependent="false"><qti-item-body/></qti-assessment-item>`,
      ),
      { path: 'items/q3.xml' },
    );
    cp.addTest(
      p,
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="T"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true"/></qti-test-part></qti-assessment-test>`,
      { path: 'tests/exam.xml' },
    );
    const items = summarisePackage({ data: cp.toPackageData(p).data });
    // Each by its title (woordenlijst, rule 4), not its file name; an item without one by its
    // first line of text, else "Untitled item" (documentTitle.ts, as in the test outline).
    expect(items.map((i) => i.title)).toEqual([
      'Tide table',
      'Q 1',
      'Which planet is the largest?',
      'Untitled item',
      'T',
    ]);
    expect(items.map((i) => [i.id, i.kind, i.folder])).toEqual([
      ['stimuli/tide-table.xml', 'stimulus', ''],
      ['items/q1.xml', 'item', ''],
      ['items/q2.xml', 'item', ''],
      ['items/q3.xml', 'item', ''],
      ['tests/exam.xml', 'test', ''],
    ]);
  });
});

describe('replaceItem is one step of the page', () => {
  /** The item with an extra declaration, and the text when `text` is given. */
  const withExtra = (xml: string, text?: string): string =>
    xml
      .replace(
        '<qti-item-body>',
        '<qti-outcome-declaration identifier="EXTRA" cardinality="single" base-type="float"/><qti-item-body>',
      )
      .replace(/<p\/>|<p><\/p>/, text === undefined ? '<p/>' : `<p>${text}</p>`);

  it('a change of the text and of the declarations goes back and forth with Ctrl+Z and Ctrl+Y', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const editor = mountPage(runtime, id);
    const xml = () => itemToXml(editor.currentItem());
    const start = xml();
    const done = runtime.controller.page.replaceItem(
      id,
      () => tryParseItem(withExtra(start, 'Fixed')),
      'fix-1',
    );
    expect(done).toBe(true);
    expect(xml()).toContain('identifier="EXTRA"');
    expect(xml()).toContain('Fixed');
    const { view } = editor;
    undo(view.state, view.dispatch);
    expect(xml()).not.toContain('EXTRA');
    expect(xml()).not.toContain('Fixed');
    redo(view.state, view.dispatch);
    expect(xml()).toContain('identifier="EXTRA"');
    expect(xml()).toContain('Fixed');
  });

  it('a change of the declarations alone is a step too, and so is an edit of the item from a dialog', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const editor = mountPage(runtime, id);
    const xml = () => itemToXml(editor.currentItem());
    const start = xml();
    expect(
      runtime.controller.page.replaceItem(id, () => tryParseItem(withExtra(start)), 'fix-2'),
    ).toBe(true);
    expect(xml()).toContain('identifier="EXTRA"');
    // another view adds a second declaration in the meantime
    runtime.controller.page.editItem(
      id,
      () =>
        tryParseItem(
          xml().replace(
            '<qti-item-body>',
            '<qti-outcome-declaration identifier="OTHER" cardinality="single" base-type="float"/><qti-item-body>',
          ),
        ),
      'other',
    );
    const { view } = editor;
    // Each is a step of its own; undoing the later one leaves the earlier one.
    undo(view.state, view.dispatch);
    expect(xml()).toContain('identifier="EXTRA"');
    expect(xml()).not.toContain('identifier="OTHER"');
    undo(view.state, view.dispatch);
    expect(xml()).not.toContain('identifier="EXTRA"');
    redo(view.state, view.dispatch);
    redo(view.state, view.dispatch);
    expect(xml()).toContain('identifier="EXTRA"');
    expect(xml()).toContain('identifier="OTHER"');
  });
});
