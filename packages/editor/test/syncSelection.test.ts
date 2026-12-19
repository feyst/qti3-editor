// @vitest-environment jsdom
// A caret moved in the DOM that ProseMirror has not read yet is taken over before a guard decides.
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { syncSelection } from '../src/view/syncSelection';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s" title="S" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Bees live in a hive.</p></qti-item-body>
</qti-assessment-item>`;

const callbacks = (): PageEditorCallbacks => ({
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
});

describe('syncSelection', () => {
  it('takes a DOM caret that ProseMirror has not read yet into the state', async () => {
    const { parseItem } = await import('@qti3-editor/qti-model');
    const mount = document.createElement('div');
    document.body.append(mount);
    const editor = createPageEditor(mount, {
      item: parseItem(ITEM),
      t: (key: string) => key,
      itemLanguage: 'en',
      callbacks: callbacks(),
      label: 'x',
      describedBy: 'x',
    });
    const { view } = editor;
    const text = Array.from(view.dom.querySelectorAll('p'))
      .map((p) => p.firstChild)
      .find((n): n is Text => n instanceof Text && n.data.startsWith('Bees'));
    if (!text) throw new Error('no text');
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1)));
    const before = view.state.selection.from;
    const range = document.createRange();
    range.setStart(text, text.data.length);
    range.collapse(true);
    const sel = document.getSelection();
    if (!sel) throw new Error('no selection');
    sel.removeAllRanges();
    sel.addRange(range);
    syncSelection(view);
    expect(view.state.selection.from).toBeGreaterThan(before);
    expect(view.state.selection.empty).toBe(true);
    // Already in step: nothing is dispatched.
    const state = view.state;
    syncSelection(view);
    expect(view.state).toBe(state);
    // A selected block is the state's own; the DOM caret does not replace it.
    const block = NodeSelection.create(view.state.doc, 0);
    view.dispatch(view.state.tr.setSelection(block));
    syncSelection(view);
    expect(view.state.selection.eq(block)).toBe(true);
    editor.destroy();
  });
});
