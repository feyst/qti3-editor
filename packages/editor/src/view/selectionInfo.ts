import { marksAtSelection } from '../format/more';
import { NodeSelection, type EditorState } from '@tiptap/pm/state';
import type { PageSelectionInfo } from './types';

/** What the selection is on, for Properties, the breadcrumb and the callbacks. */
export function selectionInfo(state: EditorState): PageSelectionInfo {
  const { selection, doc } = state;
  const { $from } = selection;
  const blockCount = doc.childCount;
  const blockIndex =
    $from.depth === 0 && !(selection instanceof NodeSelection) ? 0 : $from.index(0);
  const path: string[] = [];
  for (let d = 1; d <= $from.depth; d += 1) path.push($from.node(d).type.name);
  if (selection instanceof NodeSelection) {
    const node = selection.node;
    path.push(node.type.name);
    return {
      kind: node.isInline ? 'atom' : 'block',
      nodeType: node.type.name,
      pos: selection.from,
      path,
      blockIndex,
      blockCount,
    };
  }
  return {
    kind: 'text',
    marks: marksAtSelection(state),
    nodeType: $from.parent.type.name,
    pos: $from.depth > 0 ? $from.before() : 0,
    path,
    blockIndex,
    blockCount,
  };
}
