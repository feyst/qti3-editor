// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-non-null-assertion */
// Insert with the cursor in the text of a pop-up (info§5.93 qti-modal-feedback, info§5.142 table):
// the commands that ask something show their dialog there, and write into the pop-up.
import { modalFeedback } from '@qti3-editor/editor';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useShellState } from '../context';
import { flowPlane } from '../flowPlane';
import { activeDoc } from '../store';
import { mountNewItem, stubLayout, xsdErrors } from '../testingPage';
import { ModalFeedbackPanel } from './ModalFeedbackPanel';

vi.setConfig({ testTimeout: 120_000 });
beforeAll(stubLayout);
const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const c of cleanups.splice(0)) c();
});

function Panel() {
  const doc = useShellState((s) => activeDoc(s));
  return doc ? <ModalFeedbackPanel doc={doc} /> : null;
}

const q = (selector: string) => document.querySelector<HTMLElement>(selector)!;

/** A pop-up with the cursor in the middle of a word of its text. */
function setup() {
  const s = mountNewItem();
  cleanups.push(s.unmount);
  s.runtime.controller.page.editItem(
    s.id,
    (item) =>
      modalFeedback.addModalFeedback(item, { outcome: 'FEEDBACK', identifier: 'RESPONSE_EMPTY' }),
    'modal-add',
  );
  render(<Panel />, { wrapper: s.wrapper });
  act(() => {
    fireEvent.focusIn(q('[data-modal-text] .ProseMirror'));
  });
  const view = flowPlane.current()!.editor.view;
  act(() => {
    view.dispatch(view.state.tr.insertText('Welldone'));
    const at = view.state.selection.from - 4;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)));
  });
  return s;
}

const run = (id: 'insert.table' | 'link.edit' | 'insert.ruby' | 'insert.object') => {
  act(() => {
    flowPlane.current()!.editor.run(id);
  });
};
const dialog = () => document.querySelector('[role="dialog"]');
const ok = () => {
  act(() => {
    fireEvent.click(q('[data-button-id="apply"]'));
  });
  act(() => {
    fireEvent.focusOut(q('[data-modal-text] .ProseMirror'));
  });
};

describe('[asi-3.0.1:qti-modal-feedback] Insert in the text of a pop-up', () => {
  it('[info§5.142] Table asks its size and splits the paragraph at the cursor', async () => {
    const s = setup();
    run('insert.table');
    expect(dialog()).not.toBeNull();
    ok();
    const xml = s.xml().replace(/>\s+</g, '><');
    expect(xml).toMatch(/<p>Well<\/p><table.*<\/table><p>done<\/p>/);
    expect(await xsdErrors(s.xml())).toEqual([]);
  });

  it('[info§2.3] Link asks its address and writes it there', async () => {
    const s = setup();
    run('link.edit');
    expect(dialog()).not.toBeNull();
    fireEvent.change(q('[data-control-id="page.own.a.href"]'), {
      target: { value: 'https://example.org' },
    });
    fireEvent.change(q('[data-control-id="format.link.text"]'), { target: { value: 'site' } });
    ok();
    expect(s.xml()).toContain('<a href="https://example.org">site</a>');
    expect(await xsdErrors(s.xml())).toEqual([]);
  });

  it.each(['insert.ruby', 'insert.object'] as const)(
    '[info§2.3] %s asks in a dialog there',
    (id) => {
      setup();
      run(id);
      expect(dialog()).not.toBeNull();
    },
  );
});
