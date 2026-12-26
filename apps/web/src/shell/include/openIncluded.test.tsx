// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-non-null-assertion */
// Open the included file (ADR 0019 point 3; info§2.12, impl§9.4.1): an xi:include fragment opens in a
// tab of its own, like a shared text, with undo and saving through the tab model.
import '../editorTexts';
import { cp, parseItem, parseXml } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { flowPlane } from '../flowPlane';
import { SharedTextView } from '../shared/SharedTextView';
import { createTestRuntime } from '../testing';
import { IncludeProperties } from './IncludeProperties';
import { PropertiesPanel } from '../PropertiesPanel';
import { StatusBarView } from '../StatusBarView';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const XI = 'http://www.w3.org/2001/XInclude';

async function setup(fragment: string) {
  const made = createTestRuntime();
  const { runtime, controller } = made;
  const p = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(
    p,
    parseItem(
      `<qti-assessment-item xmlns="${NS}" xmlns:xi="${XI}" identifier="q" title="Q" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Q</p><xi:include href="../fragments/note.xml"/></qti-item-body></qti-assessment-item>`,
    ),
    { path: 'items/q.xml' },
  );
  const imported = cp.importFile(p, {
    path: 'fragments/note.xml',
    bytes: cp.textToBytes(fragment),
  });
  expect(imported.ok).toBe(true);
  controller.disk.set('/D/p.zip', zipPackage(createPackageData(cp.toPackageData(p).data.files)));
  controller.nextPick('/D/p.zip');
  await runtime.controller.openPackage('file');
  const summary = runtime.store.getState().pkg!.items.find((i) => i.id === 'items/q.xml')!;
  runtime.controller.openItem(summary);
  const host = document.body.appendChild(document.createElement('div'));
  const editor = runtime.controller.page.mount('items/q.xml', host)!;
  let pos = -1;
  editor.view.state.doc.descendants((n, at) => {
    if (n.type.name === 'xinclude_block') pos = at;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
  );
  render(
    <IncludeProperties
      editor={editor}
      node={editor.view.state.doc.nodeAt(pos)!}
      pos={pos}
      docId="items/q.xml"
    />,
    { wrapper: made.wrapper },
  );
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Open the included file' }));
  });
  cleanup();
  const doc = runtime.store
    .getState()
    .docs.find((d) => d.id === runtime.store.getState().activeId)!;
  render(<SharedTextView doc={doc} />, { wrapper: made.wrapper });
  const file = () =>
    cp.bytesToText(
      runtime.controller.packageData()!.files.find((f) => f.path === 'fragments/note.xml')!.bytes,
    );
  const type = (text: string) => {
    const { view } = flowPlane.current()!.editor;
    act(() => {
      view.dispatch(view.state.tr.insertText(text, view.state.doc.content.size - 1));
    });
    cleanup(); // leaving the tab writes what was typed
  };
  return { ...made, doc, file, type };
}

describe('[info§2.12] Open the included file', () => {
  it('opens in a tab of its own; typing is written into the fragment and undone again', async () => {
    const s = await setup(`<p xmlns="${NS}" class="qti-note">Extra text.</p>`);
    expect(s.doc.id).toBe('fragments/note.xml');
    expect(flowPlane.current()!.editor.view.dom.textContent).toBe('Extra text.');
    s.type(' More.');
    expect(s.file()).toContain('Extra text. More.');
    const root = parseXml(s.file()).root;
    expect(root.name).toBe('p');
    expect(root.attributes['class']).toBe('qti-note');
    render(<SharedTextView doc={s.doc} />, { wrapper: s.wrapper });
    act(() => {
      s.runtime.controller.undoRedo('undo');
    });
    cleanup();
    expect(s.file()).not.toContain('More.');
  });

  it('a second block goes into a div: a fragment has one root element', async () => {
    const s = await setup(`<p xmlns="${NS}">Extra text.</p>`);
    const { view } = flowPlane.current()!.editor;
    act(() => {
      view.dispatch(
        view.state.tr.insert(
          view.state.doc.content.size,
          view.state.schema.nodes['paragraph']!.create(null, view.state.schema.text('Second.')),
        ),
      );
    });
    cleanup();
    const root = parseXml(s.file()).root;
    expect(root.name).toBe('div');
    expect(root.ns).toBe(NS);
    expect(s.file()).toContain('Second.');
  });

  it('speaks of an included file, not of a shared text (walkthrough 2026-12-25c, M2 and L3)', async () => {
    const s = await setup(`<p xmlns="${NS}">Extra text.</p>`);
    const usedBy = document.querySelector('[data-shared-text-used-by]')!;
    expect(usedBy.textContent).toBe('Included in 1 item: q.');
    expect(document.body.textContent).not.toContain('shared text');
    expect(document.body.textContent).not.toContain('Students read this text next to');
    render(
      <>
        <PropertiesPanel />
        <StatusBarView />
      </>,
      { wrapper: s.wrapper },
    );
    expect(screen.getByRole('tab', { name: 'Included file' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Shared text' })).toBeNull();
    // The status bar does not count it among the items.
    expect(document.body.textContent).not.toMatch(/Item \d+ of \d+/);
    // The path above the selection starts at the file, not at "Item text".
    expect(document.body.textContent).not.toContain('Item text');
    // Its language comes from the text it is included in, not from "the item" (walkthrough 2026-12-26c, L4).
    expect(document.body.textContent).toContain('Same as the text it is included in');
  });
});
