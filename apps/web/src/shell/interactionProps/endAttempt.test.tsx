// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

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

function setup() {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
    t: editorT,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    mount.remove();
  });
  editor.view.dispatch(editor.view.state.tr.insertText('Stuck on the floor plan?', 1));
  editor.view.dispatch(
    editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 25)),
  );
  expect(editor.run('insert.interaction', { kind: 'end-attempt' }).ok).toBe(true);
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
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
  const control = (name: string) => {
    const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[data-control-id="${name}"]`,
    );
    if (!el) throw new Error(`no control ${name}`);
    return el;
  };
  const change = (name: string, value: string) => {
    fireEvent.change(control(name), { target: { value } });
    view.rerender(ui());
  };
  const click = (name: string) => {
    fireEvent.click(control(name));
    view.rerender(ui());
  };
  return { editor, change, click, control, xml: () => serializeItem(editor.currentItem()) };
}

describe('Hint button Properties set the XML', () => {
  it('the text, the attempt count and the purpose', () => {
    const t = setup();
    t.change('endAttempt.title', 'Need a hint');
    expect(t.xml()).toContain('title="Need a hint"');
    t.click('endAttempt.countAttempt');
    expect(t.xml()).toContain('count-attempt="true"');
    t.click('endAttempt.countAttempt');
    expect(t.xml()).toContain('count-attempt="false"');
    expect(t.xml()).toContain('<qti-feedback-block identifier="HINT_HINTREQUEST"');
    t.change('endAttempt.purpose', 'finish');
    expect(t.xml()).not.toContain('qti-feedback-block');
    expect(t.xml()).toContain('completionStatus');
    t.change('endAttempt.purpose', 'hint');
    expect(t.xml()).toContain('<qti-feedback-block identifier="HINT_HINTREQUEST"');
  });

  it('the adaptive mirror writes adaptive on the item and the scoring follows', () => {
    const t = setup();
    expect(t.xml()).toContain('adaptive="true"');
    expect(t.xml()).toContain('completionStatus');
    t.click('endAttempt.adaptive');
    expect(t.xml()).not.toContain('adaptive="true"');
    expect(t.xml()).not.toContain('completionStatus');
    t.click('endAttempt.adaptive');
    expect(t.xml()).toContain('adaptive="true"');
    expect(t.xml()).toContain('completionStatus');
  });

  it('renders every registered hint button control', () => {
    setup();
    for (const id of Object.keys(CONTROLS).filter((k) => k.startsWith('endAttempt.')))
      expect(document.querySelector(`[data-control-id="${id}"]`), id).not.toBeNull();
  });
});
