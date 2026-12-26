// @vitest-environment jsdom
// The walkthroughs of docs/testen.md (steps 9 to 12) and of the test flow (docs/team/walkthrough-toets-
// 2026-12-19) as state: what the e2e flows found once, kept here so the flows can stay short.
import { cp } from '@qti3-editor/qti-model';
import { testOutline } from '@qti3-editor/editor';
import { createPackageData, textFile, unzipPackage, zipPackage } from '@qti3-editor/platform';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PackagePanel } from './PackagePanel';
import { activeDoc, type Doc } from './store';
import { AddQuestionsDialog } from './test/AddQuestionsDialog';
import { plainTitle } from './test/format';
import { useTestStore } from './test/state';
import { createNewTest } from './test/testDocs';
import { createTestRuntime } from './testing';

afterEach(cleanup);

type Made = ReturnType<typeof createTestRuntime>;
type Runtime = Made['runtime'];

function mountPage(runtime: Runtime, id: string) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  return editor;
}
const type = (editor: ReturnType<typeof mountPage>, text: string) => {
  const { view } = editor;
  view.dispatch(view.state.tr.insertText(text, view.state.selection.to));
};
/** The tabs with the dot for unsaved changes (Shell.tsx: `dirty: d.changes > 0`). */
const dotted = (runtime: Runtime) =>
  runtime.store
    .getState()
    .docs.filter((d) => d.changes > 0)
    .map((d) => d.id);
const tabIds = (runtime: Runtime) => runtime.store.getState().docs.map((d) => d.id);
const announced = (runtime: Runtime) => runtime.store.getState().announcement.text;
const kinds = (runtime: Runtime) =>
  (runtime.store.getState().pkg?.items ?? []).map((i) => i.kind ?? 'item');

/** testen.md steps 2, 4 and 9: an item, a short answer by New in this package, then a new test. */
function twoItemsAndATest(made: Made) {
  const { runtime } = made;
  const item = runtime.controller.newItem();
  type(mountPage(runtime, item), 'Rivers of the Netherlands');
  const short = runtime.controller.newQuestion('shortAnswer');
  const test = runtime.controller.newTest();
  return { item, short, test };
}

describe('a test next to questions that have not been saved yet (testen.md steps 9 to 12)', () => {
  it('[impl§6.1] Add items offers the questions of a package that has not been saved yet', () => {
    const made = createTestRuntime();
    twoItemsAndATest(made);
    // AddQuestionsDialog: `pkg?.items ?? controller.looseItems()`.
    const offered =
      made.runtime.store.getState().pkg?.items ?? made.runtime.controller.looseItems();
    expect(offered.map((i) => i.title)).toEqual(['Rivers of the Netherlands', 'Short answer 1']);
  });

  for (const from of ['the item', 'the test'] as const) {
    it(`[impl§6.1] the first save from ${from} keeps the test in the package; Save of the test then asks nothing`, async () => {
      const made = createTestRuntime();
      const { runtime, controller } = made;
      const ids = twoItemsAndATest(made);
      made.controller.nextPick('/Documents/Rivers.zip');
      const first = from === 'the item' ? ids.item : ids.test;
      expect(await runtime.controller.performSaveAs(first, 'Rivers', 'zip')).toBe(true);
      expect(kinds(runtime).filter((k) => k === 'test')).toHaveLength(1);
      // The test is in the package now: Save on its tab writes there, without a dialog.
      runtime.controller.activate(ids.test);
      await runtime.controller.save();
      expect(runtime.store.getState().dialog).toBeNull();
      expect(runtime.store.getState().docs.find((d) => d.id === ids.test)?.status.kind).toBe(
        'saved',
      );
      // What is on disk, opened in a new start of the app: two items and the test.
      const bytes = controller.disk.get('/Documents/Rivers.zip');
      if (!bytes) throw new Error('not saved');
      const again = createTestRuntime();
      again.controller.disk.set('/Documents/Rivers.zip', bytes);
      again.controller.nextPick('/Documents/Rivers.zip');
      await again.runtime.controller.openPackage('file');
      expect(kinds(again.runtime).sort()).toEqual(['item', 'item', 'test']);
    });
  }

  it('[ADR 0013] opening a package that is open goes to its tab and opens nothing twice', async () => {
    const made = createTestRuntime();
    const { runtime, controller } = made;
    const item = runtime.controller.newItem();
    type(mountPage(runtime, item), 'Rivers of the Netherlands');
    runtime.controller.newQuestion('shortAnswer');
    controller.nextPick('/Documents/Rivers.zip');
    expect(await runtime.controller.performSaveAs(item, 'Rivers', 'zip')).toBe(true);
    const before = tabIds(runtime);
    controller.nextPick('/Documents/Rivers.zip');
    await runtime.controller.openPackage('file');
    expect(announced(runtime)).toBe('Rivers is already open.');
    expect(tabIds(runtime)).toEqual(before);
    expect(before).toContain(activeDoc(runtime.store.getState())?.id);
    // A double click on the question in the tree goes to its tab: still one tab for it.
    const short = runtime.store.getState().pkg?.items.find((i) => i.title === 'Short answer 1');
    if (!short) throw new Error('no short answer in the package');
    runtime.controller.openItem(short);
    expect(tabIds(runtime)).toEqual(before);
  });
});

describe('a converted QTI 2.x document (ADR 0063)', () => {
  const NS2 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
  const enc = new TextEncoder();

  it('[ADR 0063] a converted item is saved as the single file Save offers, also the second time', async () => {
    const { runtime, controller } = createTestRuntime();
    controller.disk.set(
      '/Documents/river.xml',
      enc.encode(`<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${NS2}" identifier="q1" title="River" adaptive="false" timeDependent="false">
  <itemBody><p>Name a river.</p></itemBody>
</assessmentItem>`),
    );
    controller.nextPick('/Documents/river.xml');
    await runtime.controller.openPackage('file');
    const id = activeDoc(runtime.store.getState())?.id ?? '';
    expect(runtime.store.getState().docs.find((d) => d.id === id)?.attrs.title).toBe('River');
    // The Save dialog offers "This item only" (one .xml).
    expect(runtime.controller.suggestedFormat(id)).toBe('xml');
    controller.nextPick('/Documents/river-3.xml');
    expect(await runtime.controller.performSaveAs(id, 'river-3', 'xml')).toBe(true);
    const written = () =>
      cp.bytesToText(controller.disk.get('/Documents/river-3.xml') ?? new Uint8Array());
    expect(written()).toContain('<qti-assessment-item');
    // The second Save writes the same file, without asking and without a message.
    type(mountPage(runtime, id), ' Any river.');
    await runtime.controller.save();
    expect(runtime.store.getState().dialog).toBeNull();
    expect(written()).toContain('Any river.');
    expect(controller.messages).toEqual([]);
    // The original stays as it was.
    expect(
      cp.bytesToText(controller.disk.get('/Documents/river.xml') ?? new Uint8Array()),
    ).toContain('imsqti_v2p2');
  });

  // Without a language the items get a tip (ADR 0038); with one there is nothing to report at all.
  it.each([
    ['a tip', ''],
    ['nothing', ' xml:lang="en"'],
  ])(
    '[ADR 0063] opening a 2.x package with %s to report again while its conversion is unsaved goes to it: one packing list',
    async (_, language) => {
      const { runtime, controller } = createTestRuntime();
      const item = (id: string) =>
        `<assessmentItem xmlns="${NS2}" identifier="${id}" title="Old ${id}" adaptive="false" timeDependent="false"${language}><itemBody><p>Words ${id}</p></itemBody></assessmentItem>`;
      const resources = ['a', 'b']
        .map(
          (n) =>
            `<resource identifier="R${n}" type="imsqti_item_xmlv2p2" href="${n}.xml"><file href="${n}.xml"/></resource>`,
        )
        .join('');
      const zip = zipPackage({
        files: [
          {
            path: 'imsmanifest.xml',
            bytes: enc.encode(
              `<manifest xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" identifier="M1"><metadata><schema>QTIv2.2 Package</schema><schemaversion>1.0.0</schemaversion></metadata><organizations/><resources>${resources}</resources></manifest>`,
            ),
          },
          { path: 'a.xml', bytes: enc.encode(item('a')) },
          { path: 'b.xml', bytes: enc.encode(item('b')) },
        ],
      });
      controller.disk.set('/Documents/old.zip', zip);
      controller.nextPick('/Documents/old.zip');
      await runtime.controller.openPackage('file');
      const lists = () => runtime.store.getState().docs.filter((d) => d.view === 'package');
      expect(lists()).toHaveLength(1);
      const before = tabIds(runtime);
      controller.nextPick('/Documents/old.zip');
      await runtime.controller.openPackage('file');
      expect(announced(runtime)).toMatch(/is already open\.$/);
      expect(tabIds(runtime)).toEqual(before);
    },
  );
});

describe('the dot for unsaved changes (walkthrough toets #4)', () => {
  it('[ADR 0013] a new test does not mark the saved question; typing marks it; Save clears every dot', async () => {
    const { runtime, controller } = createTestRuntime();
    const item = runtime.controller.newItem();
    const page = mountPage(runtime, item);
    type(page, 'Closest planet');
    controller.nextPick('/Documents/Space test.zip');
    expect(await runtime.controller.performSaveAs(item, 'Space test', 'zip')).toBe(true);
    expect(dotted(runtime)).toEqual([]);
    const test = runtime.controller.newTest();
    // The new test is not saved yet; the question is as it was saved.
    expect(dotted(runtime)).toEqual([test]);
    type(page, ' now');
    expect(dotted(runtime)).toEqual([item, test]);
    runtime.controller.activate(item);
    await runtime.controller.save();
    expect(dotted(runtime)).toEqual([]);
  });

  it('[ADR 0013] opening a saved package and its question and test marks no tab', async () => {
    const first = createTestRuntime();
    const item = first.runtime.controller.newItem();
    type(mountPage(first.runtime, item), 'Closest planet');
    first.runtime.controller.newTest();
    first.controller.nextPick('/Documents/Space test.zip');
    expect(await first.runtime.controller.performSaveAs(item, 'Space test', 'zip')).toBe(true);
    const bytes = first.controller.disk.get('/Documents/Space test.zip');
    if (!bytes) throw new Error('not saved');

    const { runtime, controller } = createTestRuntime();
    controller.disk.set('/Documents/Space test.zip', bytes);
    controller.nextPick('/Documents/Space test.zip');
    await runtime.controller.openPackage('file');
    for (const summary of runtime.store.getState().pkg?.items ?? []) {
      runtime.controller.openItem(summary);
      if (summary.kind !== 'test')
        mountPage(runtime, activeDoc(runtime.store.getState())?.id ?? '');
    }
    expect(runtime.store.getState().docs.some((d) => d.view === 'test')).toBe(true);
    expect(dotted(runtime)).toEqual([]);
  });
});

describe('the package panel (walkthrough toets #3 and #11)', () => {
  it('a new package is called by the name it was saved under, at once', async () => {
    const { runtime, controller, wrapper } = createTestRuntime();
    const item = runtime.controller.newItem();
    type(mountPage(runtime, item), 'Closest planet');
    const view = render(<PackagePanel />, { wrapper });
    expect(view.container.textContent).toContain('Untitled package');
    controller.nextPick('/Documents/Space test.zip');
    await act(async () => {
      expect(await runtime.controller.performSaveAs(item, 'Space test', 'zip')).toBe(true);
    });
    expect(view.container.textContent).toContain('Space test');
    expect(view.container.textContent).not.toContain('Untitled');
    expect(view.container.textContent).toContain('/Documents/Space test.zip');
  });

  it('the tree follows the title of an open test before it is saved', async () => {
    const { runtime, controller, wrapper } = createTestRuntime();
    const item = runtime.controller.newItem();
    type(mountPage(runtime, item), 'Closest planet');
    controller.nextPick('/Documents/Space test.zip');
    expect(await runtime.controller.performSaveAs(item, 'Space test', 'zip')).toBe(true);
    const test = runtime.controller.newTest();
    render(<PackagePanel />, { wrapper });
    expect(screen.getByRole('treeitem', { name: /New test/ })).toBeTruthy();
    // What useTest does on an edit of the title in Properties: the tab gets the title.
    act(() => {
      runtime.store.getState().update(test, (d) => {
        d.attrs.title = 'Space quiz';
      });
    });
    expect(screen.getByRole('treeitem', { name: /Space quiz/ })).toBeTruthy();
    expect(screen.queryByRole('treeitem', { name: /New test/ })).toBeNull();
  });
});

describe('the words of a new test (walkthrough toets #10)', () => {
  it('[asi-3.0.1:qti-test-part] the list For of a feedback names a part in words, never by its identifier', () => {
    const doc = createNewTest(1);
    const parts = testOutline
      .outlineChildren(doc.root)
      .filter((c) => testOutline.kindOf(c.el) === 'part');
    expect(parts.length).toBeGreaterThan(0);
    for (const p of parts) {
      const title = plainTitle(doc, p.el);
      expect(title).toMatch(/^Part \d+$/);
      expect(title).not.toMatch(/part-\d|^p\d+$/i);
    }
  });
});

describe('[ADR 0057 | impl§6.1] a new test next to an open package', () => {
  it('[ADR 0057 | info§4.4 | asi-3.0.1] Add items puts the questions in the order ticked; Save writes the test into the package without a dialog', async () => {
    const { runtime, controller, wrapper } = createTestRuntime();
    const item = (n: number) =>
      `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`;
    controller.disk.set(
      '/Documents/Exam.zip',
      zipPackage(
        createPackageData([
          textFile('imsmanifest.xml', '<manifest/>'),
          textFile('items/q1.xml', item(1)),
          textFile('items/q2.xml', item(2)),
        ]),
      ),
    );
    controller.nextPick('/Documents/Exam.zip');
    await runtime.controller.openPackage('file');
    const id = runtime.controller.newTest();
    expect(runtime.store.getState().docs.find((d) => d.id === id)?.attrs.title).toBe('New test');
    const doc = () => {
      const found = useTestStore.getState().docs[id]?.doc;
      if (!found) throw new Error('no test');
      return found;
    };
    const rows = () => testOutline.outlineRows(doc(), { show: 'all', collapsed: new Set() });
    const section = rows().find((r) => r.kind === 'section');
    if (!section) throw new Error('no section');
    render(<AddQuestionsDialog doc={{ id } as Doc} at={section.path} onClose={() => undefined} />, {
      wrapper,
    });
    // An item is called by its title; its file name only with Show QTI names (woordenlijst W1).
    expect(screen.getByRole('dialog').textContent).not.toContain('items/q1.xml');
    fireEvent.click(screen.getByRole('checkbox', { name: /Question 2/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Question 1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(rows().flatMap((r) => (r.href ? [r.href] : []))).toEqual([
      'items/q2.xml',
      'items/q1.xml',
    ]);

    await act(() => runtime.controller.save());
    expect(runtime.store.getState().dialog).toBeNull();
    const written = unzipPackage(controller.disk.get('/Documents/Exam.zip') ?? new Uint8Array());
    const file = written.files.find((f) => f.path === 'new-test.xml');
    expect(new TextDecoder().decode(file?.bytes)).toMatch(/identifier="q2"[\s\S]*identifier="q1"/);
  });
});
