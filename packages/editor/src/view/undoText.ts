import type { Node as PMNode } from '@tiptap/pm/model';
import { nodeLabel } from './nodeViews';
import type { Translate } from './types';

/**
 * What Undo or Redo changed, in a few words for the live region (WCAG 4.1.3): "Undone: typing",
 * "Undone: a Multiple choice question came back", "Redone: removed Picture". The words come from
 * comparing the page before and after; a step that left the page alone (a change of the item
 * outside the text) is named so.
 */
export function describeUndo(
  t: Translate,
  direction: 'undo' | 'redo',
  before: PMNode,
  after: PMNode,
  /** The step changed the item outside the text (declarations, rules, catalog). */
  itemChanged: boolean,
): string {
  const head = t(direction === 'undo' ? 'editor.page.undo.undone' : 'editor.page.undo.redone');
  const start = before.content.findDiffStart(after.content);
  if (start === null)
    return itemChanged
      ? t('editor.page.undo.item', { head })
      : t('editor.page.undo.nothing', { head });
  const end = before.content.findDiffEnd(after.content);
  if (!end) return head;
  const endBefore = Math.max(start, end.a);
  const endAfter = Math.max(start, end.b);
  const $before = before.resolve(start);
  const $after = after.resolve(start);
  // Inside one text block: typing and formatting.
  const same =
    $before.parent.isTextblock &&
    $after.parent.isTextblock &&
    before.resolve(endBefore).parent === $before.parent &&
    after.resolve(endAfter).parent === $after.parent;
  if (same) return t('editor.page.undo.typing', { head });
  const named = (doc: PMNode, from: number, to: number): { label: string; count: number } => {
    let label = '';
    let count = 0;
    doc.nodesBetween(from, to, (node, pos, parent) => {
      if (parent === doc && pos >= from && pos + node.nodeSize <= to) {
        count += 1;
        if (label === '') label = nodeLabel(t, node);
        return false;
      }
      return true;
    });
    return { label, count };
  };
  const gone = named(before, start, endBefore);
  const came = named(after, start, endAfter);
  if (came.count > 0 && gone.count === 0)
    return t('editor.page.undo.came', { head, label: came.label });
  if (gone.count > 0 && came.count === 0)
    return t('editor.page.undo.went', { head, label: gone.label });
  const label = came.label || gone.label;
  return label ? t('editor.page.undo.changed', { head, label }) : head;
}
