// @vitest-environment jsdom
// Properties of instructions (qti-rubric-block) in an item: who sees them and what kind, in teacher's
// words (woordenlijst W16 "student", not "candidate"); the QTI values show only with Show QTI names.
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellContextProvider } from './context';
import { editorT } from './editorTexts';
import { PageProperties } from './PageProperties';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

vi.setConfig({ testTimeout: 120_000 });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

function mount(rubric: string, showQtiNames = false) {
  const host = document.createElement('div');
  document.body.append(host);
  const editor: PageEditor = createPageEditor(host, {
    item: parseItem(item(`<p>Text</p>${rubric}`)),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    host.remove();
  });
  let pos = -1;
  editor.view.state.doc.descendants((n, p) => {
    if (n.type.name === 'rubric_block') pos = p;
    return true;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, pos)),
  );
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  if (showQtiNames) runtime.store.getState().set({ showQtiNames: true });
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return (
      <ShellContextProvider value={context}>
        <PageProperties doc={doc} />
      </ShellContextProvider>
    );
  };
  const view = render(ui(), { wrapper: ({ children }) => wrapper({ children }) });
  return {
    editor,
    rerender: () => {
      view.rerender(ui());
    },
  };
}

const BLOCK = (view: string, use = 'instructions') =>
  `<qti-rubric-block view="${view}" use="${use}"><qti-content-body><p>Rule</p></qti-content-body></qti-rubric-block>`;
const checkbox = (role: string) =>
  document.querySelector<HTMLInputElement>(`[data-rubric-view="${role}"]`);

describe('Instructions in an item: Properties in teacher words (info§5.120, woordenlijst W16) [info§5.120 | asi-3.0.1:qti-rubric-block[RubricBlockDType]/@view | asi-3.0.1:qti-rubric-block[RubricBlockDType]/@use]', () => {
  it('names the roles "Students", "Scorers" and not the QTI values', () => {
    mount(BLOCK('candidate scorer'));
    const panel = document.body.textContent;
    expect(panel).toContain('Students');
    expect(panel).toContain('Scorers');
    expect(panel).not.toMatch(/\bcandidate\b/);
    expect(
      document.querySelector('input[type="text"][data-control-id="page.rubric.view"]'),
    ).toBeNull();
    expect(checkbox('candidate')?.checked).toBe(true);
    expect(checkbox('scorer')?.checked).toBe(true);
    expect(checkbox('tutor')?.checked).toBe(false);
  });

  it('info§5.120.1 qti-rubric-block view: ticking a role writes it into the view list', () => {
    const { editor, rerender } = mount(BLOCK('scorer'));
    const box = checkbox('candidate');
    if (!box) throw new Error('no checkbox');
    fireEvent.click(box);
    rerender();
    expect(serializeItem(editor.currentItem())).toMatch(
      /<qti-rubric-block[^>]*view="candidate scorer"/,
    );
    const off = checkbox('scorer');
    if (!off) throw new Error('no checkbox');
    fireEvent.click(off);
    expect(serializeItem(editor.currentItem())).toMatch(/<qti-rubric-block[^>]*view="candidate"/);
  });

  it('info§5.120.1 qti-rubric-block use: the choice writes the QTI value', () => {
    const { editor, rerender } = mount(BLOCK('scorer', 'instructions'));
    const select = document.querySelector<HTMLSelectElement>('[data-control-id="page.rubric.use"]');
    if (!select) throw new Error('no select');
    expect(select.selectedOptions[0]?.textContent).toBe('Instructions');
    fireEvent.change(select, { target: { value: 'scoring' } });
    rerender();
    expect(serializeItem(editor.currentItem())).toMatch(/<qti-rubric-block[^>]*use="scoring"/);
  });

  it('keeps a role the editor does not know and shows it as written', () => {
    const { editor } = mount(BLOCK('scorer ext:reviewer'));
    expect(document.body.textContent).toContain('ext:reviewer');
    const box = checkbox('candidate');
    if (!box) throw new Error('no checkbox');
    fireEvent.click(box);
    expect(serializeItem(editor.currentItem())).toMatch(/view="candidate scorer ext:reviewer"/);
  });

  // The XSD requires `view` (info§5.160): without a role nobody is shown the block.
  it('[info§5.120] the last role stays ticked: an empty view is never written', () => {
    const { editor, rerender } = mount(BLOCK('scorer'));
    const box = checkbox('scorer');
    if (!box) throw new Error('no checkbox');
    fireEvent.click(box);
    rerender();
    expect(serializeItem(editor.currentItem())).toMatch(/<qti-rubric-block[^>]*view="scorer"/);
    expect(checkbox('scorer')?.checked).toBe(true);
  });

  it('shows the QTI values only with Show QTI names', () => {
    mount(BLOCK('candidate'), true);
    const codes = [...document.querySelectorAll('code.qe-qtiname')].map((c) => c.textContent);
    expect(codes).toContain('candidate');
    expect(codes).toContain('view');
  });

  it('the frame label on the sheet says "students"', () => {
    const { editor } = mount(BLOCK('candidate'));
    expect(editor.view.dom.textContent).toContain('Instructions for students');
    expect(editor.view.dom.textContent).not.toContain('Instructions for candidate');
  });
});
