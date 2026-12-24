// @vitest-environment jsdom
// What Find said belongs to the document it was said in (walkthrough web W-L4).
import '../editorTexts';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

describe('the find bar on another tab', () => {
  it('no longer says what was replaced in the other question', () => {
    const { runtime } = createTestRuntime();
    const open = () => {
      const id = runtime.controller.newItem();
      const host = document.createElement('div');
      document.body.appendChild(host);
      runtime.controller.page.mount(id, host);
      const editor = runtime.controller.page.editor(id);
      if (!editor) throw new Error('no editor');
      cleanups.push(() => {
        editor.destroy();
      });
      editor.view.dispatch(editor.view.state.tr.insertText('bee and bee', 1));
      return id;
    };
    const first = open();
    const second = open();
    runtime.store.getState().activate(first);
    const { find } = runtime.controller;
    find.open(true);
    find.change({ query: 'bee' });
    find.setReplacement('wasp');
    find.replace(true);
    expect(runtime.store.getState().find.said).toContain('2');
    find.follow();
    expect(runtime.store.getState().find.said).toContain('2');

    runtime.store.getState().activate(second);
    find.follow();
    expect(runtime.store.getState().find.said).toBe('');
    expect(runtime.store.getState().find.open).toBe(true);
  });
});
