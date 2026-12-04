import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorView } from '@tiptap/pm/view';
import { nodeType } from '../../page/schemaAccess';

/**
 * The instructions for the scorer (AUTH-12, overige.md section 3): a `qti-rubric-block` with
 * `view="scorer"` directly after the interaction of a question that a person scores.
 */
const isScorerRubric = (n: PMNode | null | undefined): n is PMNode =>
  n?.type.name === 'rubric_block' &&
  String(n.attrs['view'] ?? '')
    .split(/\s+/)
    .includes('scorer');

export function hasScorerRubric(view: EditorView, pos: number): boolean {
  const node = view.state.doc.nodeAt(pos);
  return node ? isScorerRubric(view.state.doc.nodeAt(pos + node.nodeSize)) : false;
}

/** Adds or removes the scorer's instructions after the interaction at `pos` (one transaction). */
export function setScorerRubric(view: EditorView, pos: number, on: boolean): boolean {
  const { doc } = view.state;
  const node = doc.nodeAt(pos);
  if (!node) return false;
  const at = pos + node.nodeSize;
  const next = doc.nodeAt(at);
  if (on) {
    if (isScorerRubric(next)) return true;
    const rubric = nodeType('rubric_block').create(
      { view: 'scorer', use: 'scoring' },
      nodeType('paragraph').create(),
    );
    view.dispatch(view.state.tr.insert(at, rubric));
    return true;
  }
  if (!next || !isScorerRubric(next)) return false;
  view.dispatch(view.state.tr.delete(at, at + next.nodeSize));
  return true;
}
