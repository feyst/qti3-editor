// @vitest-environment jsdom
// Add feedback (Ctrl+Shift+F, ADR 0042; info§5.49, info§5.52): what the dialog offers for the
// question at hand. The block, its mark and its rule: packages/editor (answerFeedback, feedback).
import { createPageEditor, type PageEditor, type PageEditorCallbacks } from '@qti3-editor/editor';
import { parseItem } from '@qti3-editor/qti-model';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShellContextProvider } from '../context';
import { editorT } from '../editorTexts';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { FeedbackDialog } from './FeedbackDialog';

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

function open(declaration: string, body: string): void {
  const item =
    parseItem(`<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">
${declaration}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`);
  const host = document.createElement('div');
  document.body.append(host);
  const editor: PageEditor = createPageEditor(host, {
    item,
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
  const { runtime, wrapper } = createTestRuntime();
  runtime.store.getState().newItem();
  const controller = {
    page: { editor: () => editor, currentItem: () => editor.currentItem() },
  };
  const context = { ...runtime.context, controller } as unknown as typeof runtime.context;
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  render(<FeedbackDialog doc={doc} request={{ kind: 'feedback' }} />, {
    wrapper: ({ children }) =>
      wrapper({
        children: <ShellContextProvider value={context}>{children}</ShellContextProvider>,
      }),
  });
}

const CHOICE = `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>`;
const everyAnswer = () =>
  screen.getByRole<HTMLInputElement>('radio', {
    name: new RegExp(editorT('feedback.add.where.every')),
  });
const option = (kind: string) =>
  screen.getByRole<HTMLOptionElement>('option', {
    name: new RegExp(editorT(`feedback.add.when.${kind}`, { n: '1' })),
  });

describe('Add feedback: what is offered (ADR 0042)', () => {
  it('a question without a right answer offers only "not answered", with the reason', () => {
    open(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>',
      CHOICE,
    );
    expect(option('right').disabled).toBe(true);
    expect(option('right').textContent).toContain(editorT('feedback.add.noKey', { n: '1' }));
    expect(option('wrong').disabled).toBe(true);
    expect(option('empty').disabled).toBe(false);
    expect(everyAnswer().disabled).toBe(false);
  });

  it('inside every answer is off for a question that is not multiple choice', () => {
    open(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>',
      '<qti-extended-text-interaction response-identifier="RESPONSE"/>',
    );
    expect(everyAnswer().disabled).toBe(true);
  });
});
