// @vitest-environment jsdom
// "When is each answer shown?" and "Text shown only when" (ADR 0045 point 2): from the UI to the
// XML, for every kind of answer. The page editor is real; the XML is checked against the XSD.
import {
  addVariable,
  applyItemStep,
  createPageEditor,
  isItemStep,
  selectionInfo,
  type PageEditor,
  type PageEditorCallbacks,
} from '@qti3-editor/editor';
import { parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PageProperties } from '../PageProperties';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { ShowWhenDialog } from './ShowWhenDialog';

vi.setConfig({ testTimeout: 120_000 });

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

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

/** An item with `body` and the template variable `a` (2 to 9). */
function withVariable(body: string, responses: string): ItemDocument {
  const plain =
    parseItem(`<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">
${responses}<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`);
  const made = addVariable(plain, 'a', { kind: 'integer', min: 2, max: 9, step: 1 });
  if (!made.ok) throw new Error('no variable');
  return made.item;
}

function setup(item: ItemDocument) {
  const host = document.createElement('div');
  document.body.append(host);
  const editor: PageEditor = createPageEditor(host, {
    item,
    t: editorT,
    itemLanguage: 'en',
    // As the page host does: a step about the item changes the item under the page.
    callbacks: {
      ...callbacks,
      onChange: (_, tr) => {
        for (const step of tr.steps) {
          if (!isItemStep(step)) continue;
          const next = applyItemStep(editor.currentItem(), step);
          if (next) editor.setBaseItem(next);
        }
      },
    },
    label: 'Item text',
    describedBy: 'help',
  });
  cleanups.push(() => {
    editor.destroy();
    host.remove();
  });
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.store.getState().newItem();
  const page = {
    editor: () => editor,
    currentItem: () => editor.currentItem(),
    closeDialog: () => undefined,
    editItem: (_: string, edit: (i: ItemDocument) => ItemDocument | null) => {
      const next = edit(editor.currentItem());
      if (next) editor.setBaseItem(next);
      return next !== null;
    },
  };
  const controller = { page, focusDocument: () => undefined };
  const context = { ...runtime.context, controller } as unknown as typeof runtime.context;
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    wrapper({
      children: <ShellContextProvider value={context}>{children}</ShellContextProvider>,
    });
  const doc = () => {
    runtime.store.getState().update(id, (d) => {
      d.page.selection = selectionInfo(editor.view.state);
    });
    const d = activeDoc(runtime.store.getState());
    if (!d) throw new Error('no doc');
    return d;
  };
  const xml = () => serializeItem(editor.currentItem(), { pretty: true });
  return { editor, Wrapper, doc, xml };
}

async function xsdErrors(source: string): Promise<string[]> {
  const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const r = (await mod.validateXsd({ x: source }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}

const field = () =>
  document.querySelector<HTMLInputElement>('input[data-control-id="template.show.condition"]');

function type(value: string): void {
  const input = field();
  if (!input) throw new Error('no condition field');
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

const DIRECTED =
  '<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"/>';
const SINGLE =
  '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>';

const SIMPLE: Kind = [
  'qti-simple-choice',
  SINGLE,
  '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">even</qti-simple-choice><qti-simple-choice identifier="B">odd</qti-simple-choice></qti-choice-interaction>',
];
const INLINE: Kind = [
  'qti-inline-choice',
  SINGLE,
  '<p>It is <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-inline-choice identifier="A">even</qti-inline-choice><qti-inline-choice identifier="B">odd</qti-inline-choice></qti-inline-choice-interaction>.</p>',
];
const PAIRS: Kind = [
  'qti-simple-associable-choice',
  DIRECTED,
  '<qti-match-interaction response-identifier="RESPONSE" max-associations="2"><qti-simple-match-set><qti-simple-associable-choice identifier="A" match-max="1">one</qti-simple-associable-choice><qti-simple-associable-choice identifier="B" match-max="1">two</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="C" match-max="1">odd</qti-simple-associable-choice><qti-simple-associable-choice identifier="D" match-max="1">even</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>',
];
const GAPS: Kind = [
  'qti-gap-text',
  DIRECTED,
  '<qti-gap-match-interaction response-identifier="RESPONSE" max-associations="1"><qti-gap-text identifier="W1" match-max="1">green</qti-gap-text><p>The leaves are <qti-gap identifier="G1"/> in spring</p></qti-gap-match-interaction>',
];
const HOTTEXT: Kind = [
  'qti-hottext',
  SINGLE,
  '<qti-hottext-interaction response-identifier="RESPONSE" max-choices="1"><p>The <qti-hottext identifier="A">leaves</qti-hottext> are <qti-hottext identifier="B">green</qti-hottext>.</p></qti-hottext-interaction>',
];
type Kind = [element: string, responses: string, body: string];

async function shownWhen([element, responses, body]: Kind): Promise<void> {
  const s = setup(withVariable(body, responses));
  let at = -1;
  s.editor.view.state.doc.descendants((n, p) => {
    if (at < 0 && /interaction|inline_choice/.test(n.type.name)) at = p;
    return at < 0;
  });
  s.editor.view.dispatch(
    s.editor.view.state.tr.setSelection(NodeSelection.create(s.editor.view.state.doc, at)),
  );
  const ui = () => <PageProperties doc={s.doc()} />;
  const r = render(ui(), { wrapper: s.Wrapper });
  // Not a condition: refused with the reason, nothing is written.
  type('a +');
  expect(document.body.textContent).toContain('This is not a condition yet');
  expect(s.xml()).not.toContain('template-identifier');
  type('a >= 5');
  r.rerender(ui());
  const written = s.xml();
  expect(written).toMatch(new RegExp(`<${element} [^>]*template-identifier="SHOW_[^"]+"`));
  expect(written).toMatch(new RegExp(`<${element} [^>]*show-hide="show"`));
  expect(written).toMatch(/<qti-template-declaration[^>]*identifier="SHOW_/);
  expect(written).toMatch(/<qti-set-template-value identifier="SHOW_/);
  expect(await xsdErrors(written)).toEqual([]);
  type('');
  expect(s.xml()).not.toContain('SHOW_');
  expect(s.xml()).not.toContain('template-identifier');
}

describe('"Shown only when" on every kind of answer (ADR 0045 point 2; info§5.132.4)', () => {
  it('[asi-3.0.1:qti-simple-choice/@template-identifier | asi-3.0.1:qti-simple-choice/@show-hide] qti-simple-choice: SHOW_<id>, its rule and the attributes, XSD-valid; emptied, all go', () =>
    shownWhen(SIMPLE));

  it('[asi-3.0.1:qti-inline-choice/@template-identifier | asi-3.0.1:qti-inline-choice/@show-hide] qti-inline-choice: SHOW_<id>, its rule and the attributes, XSD-valid; emptied, all go', () =>
    shownWhen(INLINE));

  it('[asi-3.0.1:qti-simple-associable-choice/@template-identifier | asi-3.0.1:qti-simple-associable-choice/@show-hide] qti-simple-associable-choice: SHOW_<id>, its rule and the attributes, XSD-valid; emptied, all go', () =>
    shownWhen(PAIRS));

  it('[asi-3.0.1:qti-gap-text/@template-identifier | asi-3.0.1:qti-gap-text/@show-hide] qti-gap-text: SHOW_<id>, its rule and the attributes, XSD-valid; emptied, all go', () =>
    shownWhen(GAPS));

  it('[asi-3.0.1:qti-hottext/@template-identifier | asi-3.0.1:qti-hottext/@show-hide] qti-hottext: SHOW_<id>, its rule and the attributes, XSD-valid; emptied, all go', () =>
    shownWhen(HOTTEXT));

  const dialog = (mode: 'block' | 'inline') => {
    const s = setup(withVariable('<p>What a day.</p>', ''));
    const from = mode === 'inline' ? 1 : 3;
    s.editor.view.dispatch(
      s.editor.view.state.tr.setSelection(TextSelection.create(s.editor.view.state.doc, from)),
    );
    const request = {
      kind: 'templateText' as const,
      mode,
      from,
      to: mode === 'inline' ? 5 : 3,
      text: mode === 'inline' ? 'What' : '',
    };
    render(<ShowWhenDialog doc={s.doc()} request={request} />, { wrapper: s.Wrapper });
    const input = document.querySelector<HTMLInputElement>(
      '[data-control-id="template.text.dialogCondition"]',
    );
    if (!input) throw new Error('no dialog field');
    fireEvent.change(input, { target: { value: 'a >= 5' } });
    const insert = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent === editorT('template.text.insert'),
    );
    if (!insert) throw new Error('no insert button');
    fireEvent.click(insert);
    return s;
  };

  it('[asi-3.0.1:qti-template-block[TemplateBlockDType]/@template-identifier | asi-3.0.1:qti-template-block[TemplateBlockDType]/@show-hide] a text shown only when is a template block with its rule, XSD-valid (info§5.145)', async () => {
    const written = dialog('block').xml();
    expect(written).toMatch(
      /<qti-template-block [^>]*show-hide="show" [^>]*template-identifier="SHOW_text1"/,
    );
    expect(written).toMatch(/<qti-set-template-value identifier="SHOW_text1">/);
    expect(await xsdErrors(written)).toEqual([]);
  });

  it('[asi-3.0.1:qti-template-inline[TemplateInlineDType]/@template-identifier | asi-3.0.1:qti-template-inline[TemplateInlineDType]/@show-hide] words shown only when are a template inline with its rule, XSD-valid (info§5.148)', async () => {
    const written = dialog('inline').xml();
    expect(written).toMatch(
      /<qti-template-inline [^>]*template-identifier="SHOW_text1"[^>]*>What<\/qti-template-inline>/,
    );
    expect(written).toMatch(/show-hide="show"/);
    expect(await xsdErrors(written)).toEqual([]);
  });
});
