// @vitest-environment jsdom
// ADR 0062 §2d: a step of the package that changes a question open in a tab is one step of that
// question's page, and the package step knows it by the page history it left behind.
import { closeHistory } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createTestRuntime } from './testing';

function setup() {
  const { runtime } = createTestRuntime();
  const { page } = runtime.controller;
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  page.mount(id, host);
  const view = () => {
    const editor = page.editor(id);
    if (!editor) throw new Error('no page');
    return editor.view;
  };
  const type = (text: string) => {
    const v = view();
    v.dispatch(closeHistory(v.state.tr.insertText(text, 2)));
  };
  return { runtime, page, id, host, view, type };
}

describe('the page history as a mark (ADR 0062 §2d)', () => {
  it('is another object after a step, an undo and a redo; the same after a selection only', () => {
    const { page, id, view, type } = setup();
    const first = page.historyMark(id);
    expect(first).not.toBeNull();
    type('a');
    const afterStep = page.historyMark(id);
    expect(afterStep).not.toBe(first);
    const v = view();
    v.dispatch(v.state.tr.setSelection(TextSelection.near(v.state.doc.resolve(1))));
    expect(page.historyMark(id)).toBe(afterStep);
    expect(page.stepItem(id, 'undo')).toBe(true);
    const afterUndo = page.historyMark(id);
    expect(afterUndo).not.toBe(afterStep);
    expect(page.stepItem(id, 'redo')).toBe(true);
    expect(page.historyMark(id)).not.toBe(afterUndo);
  });

  it('still names the last step after the history dropped its oldest ones (unlike undoDepth)', () => {
    const { page, id, type } = setup();
    for (let i = 0; i < 130; i += 1) type('x');
    const mark = page.historyMark(id);
    // 130 steps: prosemirror-history has dropped the first ones by now.
    type('y');
    expect(page.historyMark(id)).not.toBe(mark);
    expect(page.stepItem(id, 'undo')).toBe(true);
    expect(page.historyMark(id)).not.toBe(mark);
  });

  it('survives hiding and showing the page, and an undo on a hidden page', () => {
    const { runtime, page, id, host, type } = setup();
    type('a');
    const mark = page.historyMark(id);
    page.unmount(id);
    expect(page.historyMark(id)).toBe(mark);
    page.mount(id, host);
    expect(page.historyMark(id)).toBe(mark);
    page.unmount(id);
    const text = () => runtime.controller.page.currentItem(id);
    const before = JSON.stringify(text());
    expect(page.stepItem(id, 'undo')).toBe(true);
    expect(JSON.stringify(text())).not.toBe(before);
    expect(page.historyMark(id)).not.toBe(mark);
  });

  it('takes a change of the package on a page that keeps a state, shown or not', () => {
    const { runtime, page, id } = setup();
    expect(page.takesPackageChange(id)).toBe(true);
    page.unmount(id);
    // In front without its page (Scoring, XML): since ADR 0062 §2a it has one history all the same.
    expect(page.takesPackageChange(id)).toBe(true);
    runtime.store.getState().activate('start');
    expect(page.takesPackageChange(id)).toBe(true);
    expect(page.takesPackageChange('no-such-tab')).toBe(false);
  });
});
