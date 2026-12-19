import type { ItemDocument, ModelPath, XmlElement, XmlNode } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { applyDocToItem } from './mapping';

/** Page nodes that are edited as a whole in Edit XML of selection (ADR 0059, question 1). */
const WHOLE = new Set([
  'interaction',
  'interaction_inline',
  'gap_match_interaction',
  'hottext_interaction',
  'opaque_block',
  'opaque_inline',
  'xinclude_block',
  'xinclude_inline',
  'math',
]);

const qualified = (el: XmlElement): string => (el.prefix ? `${el.prefix}:${el.name}` : el.name);

/** The steps from `root` to `target` (by identity), or `null` when it is not below `root`. */
export function elementPath(root: XmlElement, target: XmlElement): ModelPath | null {
  const steps: { name: string; index: number }[] = [{ name: qualified(root), index: 0 }];
  const walk = (el: XmlElement): boolean => {
    if (el === target) return true;
    const seen = new Map<string, number>();
    for (const child of el.children as readonly XmlNode[]) {
      if (child.kind !== 'element') continue;
      const name = qualified(child);
      const index = seen.get(name) ?? 0;
      seen.set(name, index + 1);
      steps.push({ name, index });
      if (walk(child)) return true;
      steps.pop();
    }
    return false;
  };
  return walk(root) ? { steps } : null;
}

/**
 * The element Edit XML of selection works on, for the selection `from`..`to` of the page (ADR 0059):
 * an interaction, opaque node, include or formula that is selected or holds the selection; else the
 * nearest block or inline node around it. `null` when the selection is only in the body.
 * The path is in the item as the page writes it, the same tree `checkXmlEdit` resolves it in.
 */
export function xmlTargetAt(
  item: ItemDocument,
  doc: PMNode,
  from: number,
  to: number,
): ModelPath | null {
  const entries: { el: XmlElement; pos: number; end: number; whole: boolean }[] = [];
  const written = applyDocToItem(item, doc, {
    onElement: (el, pos, node) => {
      if (pos === 0 && node === doc) return; // the body itself
      if (node.isText) return; // a mark (strong, em ...) belongs to its block
      entries.push({ el, pos, end: pos + node.nodeSize, whole: WHOLE.has(node.type.name) });
    },
  });
  const holds = (e: { pos: number; end: number }) =>
    e.pos <= from && to <= e.end && (from !== to || (e.pos < from && from < e.end));
  const containing = entries.filter(holds);
  // The smallest range is the nearest element; of equal ranges the one written last is the outer one.
  const smallest = (list: typeof entries) =>
    list.reduce<(typeof entries)[number] | null>(
      (best, e) => (best === null || e.end - e.pos <= best.end - best.pos ? e : best),
      null,
    );
  const choice = smallest(containing.filter((e) => e.whole)) ?? smallest(containing);
  return choice ? elementPath(written.root, choice.el) : null;
}
