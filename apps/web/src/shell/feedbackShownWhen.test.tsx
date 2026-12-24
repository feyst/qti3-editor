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
const CHOICE = `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">Red</qti-simple-choice><qti-simple-choice identifier="B">Blue</qti-simple-choice></qti-choice-interaction>`;
const item = (body: string, extra = '') => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" adaptive="false" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
${extra}<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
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

function mount(
  feedback: string,
  showQtiNames = false,
  shape: { body?: string; extra?: string } = {},
) {
  const host = document.createElement('div');
  document.body.append(host);
  const editor: PageEditor = createPageEditor(host, {
    item: parseItem(item(shape.body ?? `${CHOICE}${feedback}`, shape.extra)),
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
    if (n.type.name === 'feedback_block') pos = p;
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

const BLOCK = (outcome: string, identifier: string, showHide = 'show') =>
  `<qti-feedback-block outcome-identifier="${outcome}" identifier="${identifier}" show-hide="${showHide}"><qti-content-body><p>Well</p></qti-content-body></qti-feedback-block>`;
const control = (id: string) =>
  document.querySelector<HTMLSelectElement | HTMLInputElement>(`[data-control-id="${id}"]`);

async function xsdErrors(xml: string): Promise<string[]> {
  const path = new URL('../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const r = (await mod.validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}

describe('Feedback: "Shown when" in teacher words (info§5.52, ADR 0029 section 2b)', () => {
  it('reads the marks as "The answer is right" and hides the free fields', () => {
    mount(BLOCK('FEEDBACK', 'RESPONSE_RIGHT'));
    const select = control('page.feedback.shownWhen') as HTMLSelectElement;
    expect(select.selectedOptions[0]?.textContent).toBe('The answer is right');
    expect(control('page.feedback.identifier')).toBeNull();
    expect(control('page.feedback.outcome')).toBeNull();
  });

  it('[asi-3.0.1:qti-feedback-block[FeedbackBlockDType]/@outcome-identifier | asi-3.0.1:qti-feedback-block[FeedbackBlockDType]/@identifier | asi-3.0.1:qti-feedback-block[FeedbackBlockDType]/@show-hide] writes outcome FEEDBACK and the mark of the question for wrong, empty and right', async () => {
    const { editor, rerender } = mount(BLOCK('FEEDBACK', 'RESPONSE_RIGHT'));
    const select = control('page.feedback.shownWhen') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'wrong' } });
    rerender();
    let xml = serializeItem(editor.currentItem());
    expect(xml).toMatch(/<qti-feedback-block[^>]*identifier="RESPONSE_WRONG"/);
    expect(xml).toMatch(/<qti-feedback-block[^>]*outcome-identifier="FEEDBACK"/);
    fireEvent.change(control('page.feedback.shownWhen') as HTMLSelectElement, {
      target: { value: 'empty' },
    });
    rerender();
    xml = serializeItem(editor.currentItem());
    expect(xml).toMatch(/identifier="RESPONSE_EMPTY"/);
    expect(xml).toMatch(/<qti-feedback-block[^>]*show-hide="show"/);
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('"A chosen answer" writes FEEDBACK_<question> and the identifier of the answer', async () => {
    const { editor, rerender } = mount(BLOCK('FEEDBACK', 'RESPONSE_RIGHT'));
    fireEvent.change(control('page.feedback.shownWhen') as HTMLSelectElement, {
      target: { value: 'chosen' },
    });
    rerender();
    let xml = serializeItem(editor.currentItem());
    expect(xml).toMatch(/outcome-identifier="FEEDBACK_RESPONSE"/);
    expect(xml).toMatch(/<qti-feedback-block[^>]*identifier="A"/);
    const answer = control('page.feedback.answer') as HTMLSelectElement;
    expect([...answer.options].map((o) => o.textContent)).toEqual(['Red', 'Blue']);
    fireEvent.change(answer, { target: { value: 'B' } });
    rerender();
    xml = serializeItem(editor.currentItem());
    expect(xml).toMatch(/<qti-feedback-block[^>]*identifier="B"/);
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('an own condition stays as written, with its free fields', () => {
    mount(BLOCK('FEEDBACK', 'HINT_3'));
    const select = control('page.feedback.shownWhen') as HTMLSelectElement;
    expect(select.selectedOptions[0]?.textContent).toBe('Own condition (set in the rules)');
    expect((control('page.feedback.identifier') as HTMLInputElement).value).toBe('HINT_3');
  });

  it('a block of a hint button says the button is its condition, not "Own condition" (ADR 0029 section 2a)', () => {
    const button = `<p>Stuck? <qti-end-attempt-interaction response-identifier="HINTREQUEST" title="Show hint" count-attempt="false"/></p>`;
    const extra = `<qti-response-declaration identifier="HINTREQUEST" cardinality="single" base-type="boolean"/>`;
    for (const mark of ['HINT_HINTREQUEST', 'END_HINTREQUEST']) {
      mount(BLOCK('FEEDBACK', mark), false, {
        body: `${CHOICE}${button}${BLOCK('FEEDBACK', mark)}`,
        extra,
      });
      const select = control('page.feedback.shownWhen') as HTMLSelectElement;
      expect(select.selectedOptions[0]?.textContent).toBe('The student presses “Show hint”');
      expect(select.options).toHaveLength(1);
      expect(document.body.textContent).toContain('Shown after the student presses “Show hint”.');
      expect(document.body.textContent).not.toContain('Own condition');
      expect(control('page.feedback.identifier')).toBeNull();
      cleanup();
      for (const c of cleanups.splice(0)) c();
    }
  });

  it('the free fields show with Show QTI names for every feedback', () => {
    mount(BLOCK('FEEDBACK', 'RESPONSE_WRONG'), true);
    expect((control('page.feedback.identifier') as HTMLInputElement).value).toBe('RESPONSE_WRONG');
    expect((control('page.feedback.outcome') as HTMLInputElement).value).toBe('FEEDBACK');
  });

  it('with show-hide="hide" the panel says when the block is hidden, not shown', () => {
    mount(BLOCK('FEEDBACK', 'RESPONSE_RIGHT', 'hide'));
    const text = document.body.textContent;
    expect(text).toContain('Hidden when');
    expect(text).not.toContain('Shown when');
  });

  it('on a page without questions no mark is written: only the free fields show', () => {
    mount(BLOCK('FEEDBACK', 'HINT_3'), false, { body: BLOCK('FEEDBACK', 'HINT_3') });
    expect(control('page.feedback.shownWhen')).toBeNull();
    expect((control('page.feedback.identifier') as HTMLInputElement).value).toBe('HINT_3');
  });

  it('switching to a question without answers while "A chosen answer" is on never writes an empty identifier', async () => {
    const TEXT = `<qti-text-entry-interaction response-identifier="WORD"/>`;
    const extra = `<qti-response-declaration identifier="WORD" cardinality="single" base-type="string"><qti-correct-response><qti-value>x</qti-value></qti-correct-response></qti-response-declaration>`;
    const { editor, rerender } = mount(BLOCK('FEEDBACK_RESPONSE', 'A'), false, {
      body: `${CHOICE}<p>${TEXT}</p>${BLOCK('FEEDBACK_RESPONSE', 'A')}`,
      extra,
    });
    fireEvent.change(control('page.feedback.about') as HTMLSelectElement, {
      target: { value: 'WORD' },
    });
    rerender();
    const xml = serializeItem(editor.currentItem());
    expect(xml).not.toMatch(/<qti-feedback-block[^>]*identifier=""/);
    expect(await xsdErrors(xml)).toEqual([]);
  });

  it('offers right and wrong only for a question with a right answer, as the Add feedback dialog does', () => {
    const OPEN = `<qti-text-entry-interaction response-identifier="FREE"/>`;
    const extra = `<qti-response-declaration identifier="FREE" cardinality="single" base-type="string"/>`;
    mount(BLOCK('FEEDBACK', 'FREE_EMPTY'), false, {
      body: `<p>${OPEN}</p>${BLOCK('FEEDBACK', 'FREE_EMPTY')}`,
      extra,
    });
    const select = control('page.feedback.shownWhen') as HTMLSelectElement;
    const off = [...select.options].filter((o) => o.disabled).map((o) => o.value);
    expect(off).toEqual(['right', 'wrong']);
  });
});
