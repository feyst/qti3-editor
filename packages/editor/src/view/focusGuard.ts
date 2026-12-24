import { NodeSelection, Plugin, type EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { objectDom } from './nodeViews';

/**
 * Focus never falls to `body` (vlak.md section 4, R3, R8). After a selection change the focus goes
 * to the selected object (so that a screen reader reads it) or to the sheet itself. A guard puts
 * the focus back when an action inside the sheet (a click on a button in a node view, a removed
 * focused node) leaves it on `body`.
 */

/** Puts the DOM focus where the selection is: the selected object, else the sheet (R3). */
export function focusSelection(view: EditorView): void {
  const { selection } = view.state;
  if (selection instanceof NodeSelection) {
    const dom = objectDom(view, selection.from);
    if (dom) {
      dom.focus({ preventScroll: true });
      if (document.activeElement === dom) return;
    }
  }
  view.dom.focus({ preventScroll: true });
  // The caret's DOM can be gone while the sheet had no focus (a node view drawn again, say, after a
  // dialog inserted into a question): ProseMirror then has no selection to compare and leaves the
  // browser without one, so typing goes nowhere. Put the state's selection in the DOM.
  const anchor = view.dom.ownerDocument.getSelection()?.anchorNode ?? null;
  if (!anchor || !view.dom.contains(anchor)) view.focus();
}

/** Puts the focus on the sheet and the caret/selection in the editor state (R3). */
export function focusSheet(view: EditorView): void {
  view.dom.focus({ preventScroll: true });
}

const onBody = (doc: Document): boolean => {
  const el = doc.activeElement;
  return !el || el === doc.body || el === doc.documentElement;
};

export function createFocusGuard(): Plugin {
  return new Plugin({
    view(view) {
      let hadFocus = false;
      let pointerInside: boolean | null = null;
      const ensure = () => {
        if (!hadFocus || !view.dom.isConnected || !onBody(view.dom.ownerDocument)) return;
        if (pointerInside === false) return;
        view.dom.focus({ preventScroll: true });
      };
      const onFocusIn = (e: FocusEvent) => {
        hadFocus = e.target instanceof Node && view.dom.contains(e.target);
      };
      const onPointerDown = (e: Event) => {
        pointerInside = e.target instanceof Node && view.dom.contains(e.target);
      };
      const onFocusOut = (e: FocusEvent) => {
        if (e.relatedTarget === null) setTimeout(ensure, 0);
      };
      const root = view.dom.ownerDocument;
      root.addEventListener('focusin', onFocusIn);
      root.addEventListener('pointerdown', onPointerDown, true);
      view.dom.addEventListener('focusout', onFocusOut);
      return {
        update() {
          // A node that held the focus may just have been removed.
          setTimeout(ensure, 0);
        },
        destroy() {
          root.removeEventListener('focusin', onFocusIn);
          root.removeEventListener('pointerdown', onPointerDown, true);
          view.dom.removeEventListener('focusout', onFocusOut);
        },
      };
    },
  });
}

export const hasObjectSelection = (state: EditorState): boolean =>
  state.selection instanceof NodeSelection && state.selection.$from.depth === 0;
