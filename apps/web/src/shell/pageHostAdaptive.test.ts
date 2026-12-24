// @vitest-environment jsdom
import { undo } from '@tiptap/pm/history';
import { TextSelection } from '@tiptap/pm/state';
import { beforeAll, describe, expect, it } from 'vitest';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

describe('hint buttons and the Item tab (overige.md section 4)', () => {
  it('inserting a hint button makes the item adaptive; undo puts it back', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem();
    const mount = document.createElement('div');
    document.body.append(mount);
    const editor = runtime.controller.page.mount(id, mount);
    if (!editor) throw new Error('no editor');
    editor.view.dispatch(editor.view.state.tr.insertText('Stuck?', 1));
    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 7)),
    );
    expect(activeDoc(runtime.store.getState())?.attrs.adaptive).toBe(false);
    editor.run('insert.interaction', { kind: 'end-attempt' });
    expect(activeDoc(runtime.store.getState())?.attrs.adaptive).toBe(true);
    undo(editor.view.state, editor.view.dispatch);
    expect(activeDoc(runtime.store.getState())?.attrs.adaptive).toBe(false);
    mount.remove();
  });
});
