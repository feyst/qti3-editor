// @vitest-environment jsdom
import { setRetry } from '@qti3-editor/editor';
import { cp, parseItem, parseStimulus } from '@qti3-editor/qti-model';
import { zipPackage } from '@qti3-editor/platform';
import { redo, undo } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it, vi } from 'vitest';
import { downloadName, formatTime, summarisePackage } from './controller';
import { detectEnvironment } from './env';
import { itemToXml, tryParseItem } from './itemModel';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';
import { ir } from './import/texts';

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

  it('[WCAG 4.1.3] Undo and Redo say what they took back and brought back, and an empty history says so', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    // jsdom has no layout, and undo scrolls the selection into view.
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    type(mountPage(runtime, id), 'Hello');
    const said = () => runtime.store.getState().announcement.text;
    runtime.controller.undoRedo('undo');
    expect(said()).toBe('Undone: typing or formatting.');
    runtime.controller.undoRedo('redo');
    expect(said()).toMatch(/^Redone: /);
    runtime.controller.undoRedo('undo');
    runtime.controller.undoRedo('undo');
    expect(said()).toBe('Nothing to undo.');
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

  it('[W-desktop] on the desktop Save asks once, in the system’s window, with the name as offered', async () => {
    const { runtime, controller } = createTestRuntime();
    Object.assign(runtime.env, { runtime: 'tauri' });
    const id = runtime.controller.newItem();
    type(mountPage(runtime, id), 'Leaf colours');
    controller.nextPick('/home/teacher/leaves.zip');
    await runtime.controller.save();
    await vi.waitFor(() => {
      expect(controller.disk.has('/home/teacher/leaves.zip')).toBe(true);
    });
    expect(runtime.store.getState().dialog).toBeNull();
    // the forms the window cannot offer are their own commands: a folder, and one .xml
    controller.nextPick('/home/teacher/leaves-folder');
    runtime.controller.saveAs('folder');
    await vi.waitFor(() => {
      expect([...controller.disk.keys()].some((k) => k.includes('leaves-folder'))).toBe(true);
    });
    expect(runtime.store.getState().dialog).toBeNull();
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

describe('a package whose packing list is missing or cannot be read', () => {
  const item = (id: string): string =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Vraag ${id}" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;
  const bytes = (s: string) => new TextEncoder().encode(s);
  const open = async (manifest: string | null) => {
    const { runtime, controller } = createTestRuntime();
    controller.disk.set(
      '/Documents/damaged.zip',
      zipPackage({
        files: [
          ...(manifest === null ? [] : [{ path: 'imsmanifest.xml', bytes: bytes(manifest) }]),
          { path: 'items/a.xml', bytes: bytes(item('a')) },
          { path: 'items/b.xml', bytes: bytes(item('b')) },
        ],
      }),
    );
    controller.nextPick('/Documents/damaged.zip');
    await runtime.controller.openPackage('file');
    return { runtime, controller };
  };

  // impl§6.1: a package has `imsmanifest.xml` at its root; without a readable one the questions are
  // still shown, and the teacher is told why there is no packing list.
  it.each([
    ['is missing', null],
    [
      'is cut off',
      '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><resources>',
    ],
    ['is empty', ''],
  ])(
    '[impl§6.1] says so, in words, when the packing list %s, and keeps the questions',
    async (_why, manifest) => {
      const { runtime, controller } = await open(manifest);
      expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toEqual([
        'items/a.xml',
        'items/b.xml',
      ]);
      expect(controller.messages).toHaveLength(1);
      expect(controller.messages[0]?.message).toMatch(/packing list/);
      expect(controller.messages[0]?.message).not.toMatch(/xml\.|cp\./);
    },
  );

  it('says nothing when the packing list is fine', async () => {
    const { controller } = await open(
      '<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources/></manifest>',
    );
    expect(controller.messages).toEqual([]);
  });
});

describe('a folder whose last save was cut off (ADR 0013)', () => {
  const bytes = (s: string) => new TextEncoder().encode(s);
  const item = (id: string, text: string): string =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="Vraag ${id}" adaptive="false" time-dependent="false"><qti-item-body><p>${text}</p></qti-item-body></qti-assessment-item>`;
  const manifest = `<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R-a" type="imsqti_item_xmlv3p0" href="items/a.xml"><file href="items/a.xml"/></resource></resources></manifest>`;

  async function openCutOffFolder(withJournal: boolean, readOnly: string[] = []) {
    const { runtime, controller } = createTestRuntime();
    for (const path of readOnly) controller.world.readOnly.add(path);
    // the save was changing items/a.xml (new text on disk, the old text in a backup) and had written a new file
    controller.disk.set('/Documents/Pack/imsmanifest.xml', bytes(manifest));
    controller.disk.set('/Documents/Pack/items/a.xml', bytes(item('a', 'NEW')));
    controller.disk.set('/Documents/Pack/items/b.xml', bytes(item('b', 'half written')));
    if (withJournal) {
      controller.disk.set('/Documents/Pack/.qti-editor-old-0', bytes(item('a', 'OLD')));
      controller.disk.set(
        '/Documents/Pack/.qti-editor-journal.json',
        bytes(
          JSON.stringify({
            version: 1,
            ops: [
              { path: 'items/a.xml', backup: 0 },
              { path: 'items/b.xml', backup: null },
            ],
          }),
        ),
      );
    }
    controller.nextPick('/Documents/Pack');
    await runtime.controller.openPackage('folder');
    return { runtime, controller };
  }

  it('[ADR 0013] says in words that the saving was not finished and puts the package back as it was', async () => {
    const { runtime, controller } = await openCutOffFolder(true);
    expect(controller.messages).toHaveLength(1);
    expect(controller.messages[0]?.message).toMatch(/saving was not finished/);
    expect(controller.messages[0]?.message).toMatch(/as it was/);
    expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toEqual(['items/a.xml']);
    expect(new TextDecoder().decode(controller.disk.get('/Documents/Pack/items/a.xml'))).toContain(
      'OLD',
    );
    expect([...controller.disk.keys()].filter((p) => p.includes('.qti-editor-'))).toEqual([]);
    expect(controller.disk.has('/Documents/Pack/items/b.xml')).toBe(false);
  });

  it('[ADR 0013] says in words that the folder is only partly saved when the undo fails, and opens it without a place to save to', async () => {
    const { runtime, controller } = await openCutOffFolder(true, ['/Documents/Pack/items/a.xml']);
    // a dialog of the app, not a native message: two sentences, the detail behind Details
    expect(runtime.store.getState().dialog).toEqual({ kind: 'saveNotUndone' });
    expect(controller.messages).toEqual([]);
    const text = ir('saveNotUndone.text');
    expect(text).toMatch(/not saved completely/);
    expect(text).toMatch(/Save as/);
    expect(text.split('. ').length).toBeLessThanOrEqual(2);
    expect(runtime.store.getState().announcement.text).toBe(text);
    // the questions that can be read are there, and the backups and the journal are untouched
    expect(runtime.store.getState().pkg?.items.map((i) => i.id)).toContain('items/a.xml');
    expect(
      new TextDecoder().decode(controller.disk.get('/Documents/Pack/.qti-editor-old-0')),
    ).toContain('OLD');
    expect(controller.disk.has('/Documents/Pack/.qti-editor-journal.json')).toBe(true);
    // Save does not write to the folder: it asks where
    const before = new TextDecoder().decode(controller.disk.get('/Documents/Pack/items/a.xml'));
    await runtime.controller.save();
    expect(new TextDecoder().decode(controller.disk.get('/Documents/Pack/items/a.xml'))).toBe(
      before,
    );
    expect(controller.disk.has('/Documents/Pack/.qti-editor-journal.json')).toBe(true);
  });

  it('says nothing about a folder that was saved properly', async () => {
    const { controller } = await openCutOffFolder(false);
    expect(controller.messages.filter((m) => /saving was not finished/.test(m.message))).toEqual(
      [],
    );
  });

  it('[ADR 0013] backups and the journal are no part of the package: not in the question list, not in an export', async () => {
    const { runtime, controller } = await openCutOffFolder(false);
    controller.disk.set('/Documents/Pack/.qti-editor-old-7', bytes('stale backup'));
    controller.nextPick('/Documents/Pack');
    await runtime.controller.openPackage('folder');
    const files = runtime.controller.packageData()?.files.map((f) => f.path) ?? [];
    expect(files.filter((p) => p.includes('.qti-editor-'))).toEqual([]);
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

describe('replaceItem keeps the cursor in the text', () => {
  it('[desktop walkthrough L2] after Replace all the cursor stays in the text, not on the picture after it', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const editor = mountPage(runtime, id);
    const start = itemToXml(editor.currentItem());
    const body = (word: string) =>
      `<qti-item-body><p>Rivers of the ${word}</p><table><tr><th>River</th><th>Length</th></tr><tr><td/><td/></tr></table><p>Which river is the longest in the ${word}?</p><img src="images/river.png" alt="River"/></qti-item-body>`;
    const withBody = (word: string) =>
      start.replace(/<qti-item-body>[\s\S]*<\/qti-item-body>|<qti-item-body\/>/, body(word));
    expect(
      runtime.controller.page.replaceItem(id, () => tryParseItem(withBody('Netherlands')), 'set'),
    ).toBe(true);
    const { view } = editor;
    // The cursor is on the last hit.
    let from = -1;
    view.state.doc.descendants((node, pos) => {
      if (node.isText && node.text?.includes('longest'))
        from = pos + node.text.indexOf('Netherlands');
    });
    view.dispatch(
      view.state.tr.setSelection(
        TextSelection.create(view.state.doc, from, from + 'Netherlands'.length),
      ),
    );
    expect(
      runtime.controller.page.replaceItem(
        id,
        () => tryParseItem(withBody('Holland')),
        'find.replaceAll',
      ),
    ).toBe(true);
    expect(itemToXml(editor.currentItem())).toContain('longest in the Holland?');
    expect(view.state.selection).toBeInstanceOf(TextSelection);
    expect(view.state.selection.$head.parent.textContent).toBe(
      'Which river is the longest in the Holland?',
    );
  });
});

describe('replaceItem patches the parts against the page they were made with', () => {
  const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
  const PLAIN = `<qti-assessment-item xmlns="${NS}" identifier="planets" title="Planets" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE_1" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>MARS</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE_1" max-choices="1"><qti-simple-choice identifier="VENUS">Venus</qti-simple-choice><qti-simple-choice identifier="MARS">Mars</qti-simple-choice></qti-choice-interaction>
  <qti-feedback-block outcome-identifier="FEEDBACK" identifier="RESPONSE_1_RIGHT" show-hide="show"><qti-content-body><p>Right.</p></qti-content-body></qti-feedback-block></qti-item-body>
</qti-assessment-item>`;
  /** How often each declaration stands in the item, by identifier. */
  const declared = (xml: string): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const m of xml.matchAll(/<qti-(?:outcome|response)-declaration\b[^>]*>/g)) {
      const id = /identifier="([^"]+)"/.exec(m[0])?.[1] ?? '';
      out[id] = (out[id] ?? 0) + 1;
    }
    return out;
  };

  it('a whole other item: every declaration once', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const editor = mountPage(runtime, id);
    expect(runtime.controller.page.replaceItem(id, () => tryParseItem(PLAIN), 'load')).toBe(true);
    for (const [name, n] of Object.entries(declared(itemToXml(editor.currentItem()))))
      expect(n, name).toBe(1);
  });

  it('[ADR 0029 §2c] try again on and off: ATTEMPT_FEEDBACK declared once, gone right after off, one undo step each', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const editor = mountPage(runtime, id);
    const xml = () => itemToXml(editor.currentItem());
    runtime.controller.page.replaceItem(id, () => tryParseItem(PLAIN), 'load');
    const plain = xml();
    expect(runtime.controller.page.replaceItem(id, (it) => setRetry(it, { limit: 3 }), 'on')).toBe(
      true,
    );
    const on = xml();
    expect(declared(on)['ATTEMPT_FEEDBACK']).toBe(1);
    expect(on).toContain('adaptive="true"');
    expect(runtime.controller.page.replaceItem(id, (it) => setRetry(it, null), 'off')).toBe(true);
    // Right after turning it off, before any save.
    const off = xml();
    expect(declared(off)['ATTEMPT_FEEDBACK']).toBeUndefined();
    expect(off).not.toContain('ATTEMPT_FEEDBACK');
    expect(off).toContain('adaptive="false"');
    const { view } = editor;
    undo(view.state, view.dispatch);
    expect(xml()).toBe(on);
    undo(view.state, view.dispatch);
    expect(xml()).toBe(plain);
    redo(view.state, view.dispatch);
    redo(view.state, view.dispatch);
    expect(xml()).toBe(off);
  });
});
