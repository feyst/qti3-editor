import type { Mark, Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { asDecorative, withDescription } from './imageAlt';
import { applySuppress } from './speechEdit';

/**
 * The fixes of the Accessibility check that change the page (ADR 0043). Each one is one
 * transaction (one undo step). The fixes that change the item (language) or open a field live in
 * the shell.
 */

const CATALOG_REF = 'data-catalog-idref';

/** Sets attributes on the node at `pos`; a selected picture stays selected. */
function setAttrsAt(view: EditorView, pos: number, attrs: Record<string, unknown>): boolean {
  const node = view.state.doc.nodeAt(pos);
  if (!node) return false;
  const wasSelected =
    view.state.selection instanceof NodeSelection && view.state.selection.from === pos;
  const tr = view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
  if (wasSelected) tr.setSelection(NodeSelection.create(tr.doc, pos));
  view.dispatch(tr);
  return true;
}

/** ALT-01: the picture is decorative (`alt=""`, no marker). Returns false when `pos` is no picture. */
export function markPictureDecorative(view: EditorView, pos: number): boolean {
  if (view.state.doc.nodeAt(pos)?.type.name !== 'image') return false;
  return setAttrsAt(view, pos, { ...asDecorative() });
}

/** The description of a picture as the author typed it; empty means "not described yet". */
export function describePicture(view: EditorView, pos: number, text: string): boolean {
  if (view.state.doc.nodeAt(pos)?.type.name !== 'image') return false;
  return setAttrsAt(view, pos, { ...withDescription(text) });
}

const withoutRef = (data: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(data).filter(([k]) => k !== CATALOG_REF));

const dataOf = (attrs: Readonly<Record<string, unknown>>): Record<string, string> =>
  (attrs['data'] as Record<string, string> | undefined) ?? {};

function stripFromMarks(tr: Transaction, node: PMNode, pos: number, catalogId: string): void {
  if (!node.isText) return;
  for (const mark of node.marks) {
    if (dataOf(mark.attrs)[CATALOG_REF] !== catalogId) continue;
    const next: Mark = mark.type.create({ ...mark.attrs, data: withoutRef(dataOf(mark.attrs)) });
    tr.removeMark(pos, pos + node.nodeSize, mark).addMark(pos, pos + node.nodeSize, next);
  }
}

/**
 * CAT-01: take the reference `data-catalog-idref="<catalogId>"` off the node at `pos` and off
 * everything inside it (a block can hold spans with the reference). Returns how many places changed.
 */
export function removeCatalogReference(view: EditorView, pos: number, catalogId: string): number {
  const root = view.state.doc.nodeAt(pos);
  if (!root) return 0;
  const tr = view.state.tr;
  let count = 0;
  const visit = (node: PMNode, at: number) => {
    if (node.isText) {
      const before = tr.steps.length;
      stripFromMarks(tr, node, tr.mapping.map(at), catalogId);
      if (tr.steps.length > before) count += 1;
      return;
    }
    if (dataOf(node.attrs)[CATALOG_REF] === catalogId) {
      tr.setNodeMarkup(tr.mapping.map(at), undefined, {
        ...node.attrs,
        data: withoutRef(dataOf(node.attrs)),
      });
      count += 1;
    }
  };
  visit(root, pos);
  root.descendants((node, offset) => {
    visit(node, pos + 1 + offset);
    return true;
  });
  if (count > 0) view.dispatch(tr);
  return count;
}

/** A formula the voice skips for read-aloud tools; screen readers keep it (ADR 0043 point 2). */
export function skipFormulaInReadAloud(view: EditorView, pos: number): boolean {
  const node = view.state.doc.nodeAt(pos);
  if (node?.type.name !== 'math') return false;
  view.dispatch(
    applySuppress(view.state, { from: pos, to: pos + node.nodeSize }, 'computer-read-aloud'),
  );
  return true;
}
