import type { Node as PMNode } from '@tiptap/pm/model';

/**
 * Whether what starts at `pos` runs from right to left: the nearest `dir` on the node or around it
 * (the item body is the document). In a right-to-left table column 0 is at the right, so "left" and
 * "right" of the keys and commands turn around.
 */
export function isRtlAt(doc: PMNode, pos: number): boolean {
  const $pos = doc.resolve(pos);
  const nodes = [doc.nodeAt(pos)];
  for (let d = $pos.depth; d >= 0; d -= 1) nodes.push($pos.node(d));
  for (const node of nodes) {
    const dir: unknown = node?.attrs['dir'];
    if (dir === 'rtl' || dir === 'ltr') return dir === 'rtl';
  }
  return false;
}
