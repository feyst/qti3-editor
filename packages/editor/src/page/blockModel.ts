import { type Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, type EditorState, type Transaction, TextSelection } from '@tiptap/pm/state';

/**
 * The keyboard block model (vlak.md section 3). Three states: text (a text selection), block
 * selected (a node selection on a top-level block) and in an object (a text selection inside it).
 * Every command takes the state and returns a transaction (or a result), so the app decides how
 * to dispatch and what to announce.
 */

export type BlockEdge = 'first' | 'last' | null;

/** Index and node of the top-level block around the selection. */
export function topBlock(state: EditorState): { index: number; node: PMNode; pos: number } | null {
  const { $from } = state.selection;
  if (state.selection instanceof NodeSelection && state.selection.$from.depth === 0) {
    const index = state.selection.$from.index(0);
    return { index, node: state.selection.node, pos: state.selection.from };
  }
  if ($from.depth < 1) return null;
  const index = $from.index(0);
  const node = state.doc.child(index);
  return { index, node, pos: $from.before(1) };
}

/** `Esc` in text: select the top-level block around the cursor (from an object: the object). */
export function selectBlock(state: EditorState): Transaction | null {
  const block = topBlock(state);
  if (!block || state.selection instanceof NodeSelection) return null;
  return state.tr.setSelection(NodeSelection.create(state.doc, block.pos)).scrollIntoView();
}

/** `Enter` or a letter on a selected block: back into the text, caret at the end of the first text field. */
export function enterBlock(state: EditorState): Transaction | null {
  if (!(state.selection instanceof NodeSelection)) return null;
  const { node, from } = state.selection;
  let target: number | null = null;
  node.descendants((child, offset) => {
    if (target !== null) return false;
    if (child.isTextblock) {
      target = from + 1 + offset + child.nodeSize - 1;
      return false;
    }
    return true;
  });
  if (node.isTextblock) target = from + node.nodeSize - 1;
  if (target === null) return null; // an atom: the app opens its edit dialog
  return state.tr.setSelection(TextSelection.create(state.doc, target)).scrollIntoView();
}

/** `↑`/`↓` on a selected block: the previous or next block; `edge` tells when there is none. */
export function neighbourBlock(
  state: EditorState,
  direction: -1 | 1,
): { tr: Transaction | null; edge: BlockEdge } {
  const block = topBlock(state);
  if (!block) return { tr: null, edge: null };
  const next = block.index + direction;
  if (next < 0) return { tr: null, edge: 'first' };
  if (next >= state.doc.childCount) return { tr: null, edge: 'last' };
  let pos = 0;
  for (let i = 0; i < next; i += 1) pos += state.doc.child(i).nodeSize;
  return {
    tr: state.tr.setSelection(NodeSelection.create(state.doc, pos)).scrollIntoView(),
    edge: null,
  };
}

export type MoveResult =
  | { moved: true; tr: Transaction; index: number; count: number }
  | { moved: false; edge: 'top' | 'bottom' };

/**
 * `Alt+Shift+↑/↓`: moves the top-level block as one transaction (delete plus insert). A caret stays
 * where it was in the block; a selected block stays selected.
 */
export function moveBlock(state: EditorState, direction: -1 | 1): MoveResult | null {
  const block = topBlock(state);
  if (!block) return null;
  const target = block.index + direction;
  if (target < 0) return { moved: false, edge: 'top' };
  if (target >= state.doc.childCount) return { moved: false, edge: 'bottom' };
  const other = state.doc.child(target);
  // rubric blocks may only be in the doc, every block may stand next to every other one
  const tr = state.tr;
  const selectionOffset = state.selection.from - block.pos;
  const wasNode = state.selection instanceof NodeSelection;
  const insertAt = direction < 0 ? block.pos - other.nodeSize : block.pos + other.nodeSize;
  tr.delete(block.pos, block.pos + block.node.nodeSize);
  tr.insert(insertAt, block.node);
  tr.setSelection(
    wasNode
      ? NodeSelection.create(tr.doc, insertAt)
      : TextSelection.create(tr.doc, Math.min(insertAt + selectionOffset, tr.doc.content.size)),
  );
  return { moved: true, tr: tr.scrollIntoView(), index: target, count: state.doc.childCount };
}

/** `Delete` on a selected block: removes it and selects the next one (or the previous one at the end). */
export function deleteBlock(state: EditorState): { tr: Transaction; node: PMNode } | null {
  if (!(state.selection instanceof NodeSelection) || state.selection.$from.depth !== 0) return null;
  const { node, from, to } = state.selection;
  if (state.doc.childCount === 1) return null; // the item body keeps at least one block
  const tr = state.tr.delete(from, to);
  const index = Math.min(state.selection.$from.index(0), tr.doc.childCount - 1);
  let pos = 0;
  for (let i = 0; i < index; i += 1) pos += tr.doc.child(i).nodeSize;
  tr.setSelection(NodeSelection.create(tr.doc, pos));
  return { tr: tr.scrollIntoView(), node };
}

/** The name announced for a block, as an i18n key with parameters (vlak.md section 4). */
export function blockLabel(node: PMNode): { key: string; params: Record<string, string | number> } {
  switch (node.type.name) {
    case 'paragraph':
      return { key: 'editor.page.block.paragraph', params: {} };
    case 'heading':
      return { key: 'editor.page.block.heading', params: { level: Number(node.attrs['level']) } };
    case 'bullet_list':
      return { key: 'editor.page.block.bulletList', params: {} };
    case 'ordered_list':
      return { key: 'editor.page.block.orderedList', params: {} };
    case 'table':
      return { key: 'editor.page.block.table', params: {} };
    case 'blockquote':
      return { key: 'editor.page.block.quote', params: {} };
    case 'code_block':
      return { key: 'editor.page.block.code', params: {} };
    case 'interaction':
    case 'gap_match_interaction':
    case 'hottext_interaction':
      return { key: 'editor.page.block.interaction', params: {} };
    case 'feedback_block':
      return { key: 'editor.page.block.feedback', params: {} };
    case 'rubric_block':
      return { key: 'editor.page.block.rubric', params: {} };
    case 'template_block':
      return { key: 'editor.page.block.template', params: {} };
    case 'media':
      return { key: 'editor.page.block.media', params: {} };
    case 'xinclude_block':
      return { key: 'editor.page.block.include', params: {} };
    default:
      return { key: 'editor.page.block.other', params: {} };
  }
}
