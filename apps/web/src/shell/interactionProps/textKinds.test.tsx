// @vitest-environment jsdom
import {
  createPageEditor,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection } from '@tiptap/pm/state';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CONTROLS } from '../controls';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { PageProperties } from '../PageProperties';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const GAP = `<qti-gap-match-interaction response-identifier="RESPONSE" shuffle="false">
<qti-gap-text identifier="A" match-max="1">one</qti-gap-text><qti-gap-text identifier="B" match-max="1">two</qti-gap-text>
<p>It is <qti-gap identifier="G1"/> and <qti-gap identifier="G2"/>.</p></qti-gap-match-interaction>`;
const HOT = `<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1">
<p>Pick <qti-hottext identifier="A">this</qti-hottext> or <qti-hottext identifier="B">that</qti-hottext>.</p></qti-hottext-interaction>`;
const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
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

function setup(body: string, type: string) {
  const mount = document.createElement('div');
  document.body.append(mount);
  const editor: PageEditor = createPageEditor(mount, {
    item: parseItem(item(body)),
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
  let at = -1;
  editor.view.state.doc.forEach((n, offset) => {
    if (n.type.name === type) at = offset;
  });
  editor.view.dispatch(
    editor.view.state.tr.setSelection(NodeSelection.create(editor.view.state.doc, at)),
  );
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const context = {
    ...runtime.context,
    controller: { page: { editor: () => editor } },
  } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: ReactNode }) =>
    wrapper({ children: <ShellContextProvider value={context}>{children}</ShellContextProvider> });
  const ui = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const doc = activeDoc(runtime.store.getState());
    if (!doc) throw new Error('no doc');
    return <PageProperties doc={doc} />;
  };
  const r = render(ui(), { wrapper: Wrapper });
  return {
    editor,
    xml: () => serializeItem(editor.currentItem()),
    again: () => {
      r.rerender(ui());
    },
  };
}

const control = (id: string, nth = 0) =>
  document.querySelectorAll<HTMLElement>(`[data-control-id="${id}"]`)[nth] as HTMLInputElement;

describe('gap match Properties: UI to XML', () => {
  it('max-associations, min-associations, shuffle, reuse, correct word and required write their XML', () => {
    const s = setup(GAP, 'gap_match_interaction');
    fireEvent.change(control('gapMatch.maxAssociations'), { target: { value: '5' } });
    s.again();
    expect(s.xml()).toContain('max-associations="5"');
    fireEvent.change(control('gapMatch.minAssociations'), { target: { value: '1' } });
    s.again();
    expect(s.xml()).toContain('min-associations="1"');
    fireEvent.click(control('gapMatch.shuffle'));
    s.again();
    expect(s.xml()).toContain('shuffle="true"');
    fireEvent.change(control('gapMatch.correct', 0), { target: { value: 'A' } });
    s.again();
    fireEvent.change(control('gapMatch.correct', 1), { target: { value: 'B' } });
    s.again();
    const xml = s.xml();
    expect(xml).toContain('<qti-value>A G1</qti-value>');
    expect(xml).toContain('<qti-value>B G2</qti-value>');
    expect(xml).toContain('base-type="directedPair"');
    fireEvent.click(control('gapMatch.required', 0));
    s.again();
    expect(s.xml()).toContain('<qti-gap identifier="G1" required="true"/>');
    fireEvent.click(control('gapMatch.reuse'));
    s.again();
    expect(s.xml()).toContain('match-max="0"');
  });

  it('every control id that is rendered is in the registry', () => {
    setup(GAP, 'gap_match_interaction');
    for (const el of document.querySelectorAll<HTMLElement>('[data-control-id]')) {
      expect(Object.keys(CONTROLS)).toContain(el.dataset['controlId']);
    }
  });
});

describe('hottext Properties: UI to XML', () => {
  it('students pick, correct words and the classes write their XML', () => {
    const s = setup(HOT, 'hottext_interaction');
    fireEvent.change(control('hottext.pick'), { target: { value: 'upto' } });
    s.again();
    expect(s.xml()).toContain('max-choices="2"');
    fireEvent.click(control('hottext.correct', 0));
    s.again();
    fireEvent.click(control('hottext.correct', 1));
    s.again();
    const xml = s.xml();
    expect(xml).toContain('<qti-value>A</qti-value>');
    expect(xml).toContain('<qti-value>B</qti-value>');
    expect(xml).toContain('cardinality="multiple"');
    fireEvent.click(control('hottext.hideControls'));
    s.again();
    expect(s.xml()).toContain('class="qti-input-control-hidden"');
    fireEvent.click(control('hottext.unselectedHidden'));
    s.again();
    expect(s.xml()).toContain('class="qti-input-control-hidden qti-unselected-hidden"');
  });

  it('every control id that is rendered is in the registry', () => {
    setup(HOT, 'hottext_interaction');
    for (const el of document.querySelectorAll<HTMLElement>('[data-control-id]')) {
      expect(Object.keys(CONTROLS)).toContain(el.dataset['controlId']);
    }
  });
});
