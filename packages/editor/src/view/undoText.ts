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
  // The top-level blocks the step touched, on both sides: when there are as many, the ones that are
  // the same before and after did not change (a table between two lines of Replace all).
  const touched = (doc: PMNode, from: number, to: number): PMNode[] => {
    const out: PMNode[] = [];
    doc.forEach((node, offset) => {
      if (offset + node.nodeSize > from && offset < Math.max(to, from + 1)) out.push(node);
    });
    return out;
  };
  const was = touched(before, start, endBefore);
  const is = touched(after, start, endAfter);
  if (was.length === is.length && was.length > 1) {
    const changed = was.flatMap((old, i) => {
      const now = is[i];
      return now && !now.eq(old) ? [{ old, now }] : [];
    });
    if (
      changed.length > 0 &&
      changed.every(({ old, now }) => old.isTextblock && now.isTextblock && old.type === now.type)
    )
      return t('editor.page.undo.typing', { head });
    const [one] = changed;
    if (changed.length === 1 && one)
      return t('editor.page.undo.changedNamed', { head, label: nodeLabel(t, one.now) });
    if (changed.length > 1)
      return t('editor.page.undo.changedMany', { head, count: changed.length });
  }
  const gone = named(before, start, endBefore);
  const came = named(after, start, endAfter);
  if (came.count > 0 && gone.count === 0)
    return t('editor.page.undo.backNamed', { head, label: came.label });
  if (gone.count > 0 && came.count === 0)
    return t('editor.page.undo.goneNamed', { head, label: gone.label });
  const label = came.label || gone.label;
  return label ? t('editor.page.undo.changedNamed', { head, label }) : head;
}
