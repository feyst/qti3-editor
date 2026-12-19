import { TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

/**
 * ProseMirror reads the DOM selection on the next `selectionchange` (or when its own key handler
 * starts). A guard that sits before it, such as a capture listener or a handler outside the
 * editor, can run first and then sees the caret where it was before the last arrow key. Call this
 * before such a guard decides something from `view.state.selection`. Inside a plugin
 * `handleKeyDown` it is not needed: ProseMirror has flushed by then.
 */
export function syncSelection(view: EditorView): void {
  // A selected block has no counterpart in the DOM (the caret stays where it was): it is the state's own.
  if (!(view.state.selection instanceof TextSelection)) return;
  const sel = (view.root as Document).getSelection();
  if (!sel?.anchorNode || !sel.focusNode || !view.dom.contains(sel.anchorNode)) return;
  try {
    const anchor = view.state.doc.resolve(view.posAtDOM(sel.anchorNode, sel.anchorOffset));
    const head = view.state.doc.resolve(view.posAtDOM(sel.focusNode, sel.focusOffset));
    const next = TextSelection.between(anchor, head);
    if (!next.eq(view.state.selection)) view.dispatch(view.state.tr.setSelection(next));
  } catch {
    // A position that is not in the text: the selection stays as the page has it.
  }
}
