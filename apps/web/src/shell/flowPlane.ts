import type { DialogRequest, PageEditor } from '@qti3-editor/editor';

/**
 * The open flow plane (ADR 0046 supplement 2026-12-05, ADR 0050): a page of flow content without
 * questions, such as the text of instructions, test feedback or a shared text. It is not the page
 * of a document, so the shell has to be told about it: while one is registered the Insert and
 * Format commands, their enabled state and their reasons go to its editor instead of the page of
 * the active document. The owner of the plane registers it when it opens and calls the returned
 * function when it closes.
 */
export interface FlowPlane {
  /** The page editor made with `use` (see `createPageEditor`). */
  editor: PageEditor;
  /**
   * Opens the dialog the plane itself shows for a command that needs one (a formula, a picture);
   * the dialogs of a document page belong to that page and are not used for the plane.
   */
  openDialog(request: DialogRequest): void;
  /**
   * The text is part of the item (a pop-up): with no step of its own left, Undo and Redo go on in
   * the history of the item. Its own history starts again after a change outside the text, such as
   * a card in the catalog.
   */
  thenPage?: boolean;
}

let current: FlowPlane | null = null;

export const flowPlane = {
  /** Registers the open plane; returns the function that unregisters it (only if still current). */
  register(plane: FlowPlane): () => void {
    current = plane;
    return () => {
      if (current === plane) current = null;
    };
  },
  /** The open plane, or `null`. */
  current: (): FlowPlane | null => current,
};
