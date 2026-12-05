import { COMPLEX_TYPES, ELEMENTS, PARTICLES } from './generated/schema';
import type { XmlElement } from './xml/nodes';

/**
 * The order of the child elements of a QTI element, read from the XSD content model
 * (`xs:sequence` in `PARTICLES`), so that test, part, section, item and every other element share
 * one source (info§4.1, XSD of QTI 3.0 ASI).
 *
 * The rank of a child name is its position in the sequence. The branches of a `xs:choice` share a
 * rank, except that a sequence inside a branch counts on (section: `qti-selection` before
 * `qti-ordering`, both as alternatives to `qti-adaptive-selection`). Children with equal rank may
 * stand in any order (the unbounded choice of items and sections), and an element that is only
 * allowed after another one (feedback after outcome processing) has a higher rank.
 */
export type ChildRanks = ReadonlyMap<string, number>;

const cache = new Map<string, ChildRanks>();

function visit(id: string, from: number, out: Map<string, number>): number {
  const p = PARTICLES[id];
  if (!p) return from;
  switch (p[0]) {
    case 'el': {
      if (!out.has(p[1])) out.set(p[1], from);
      return from + 1;
    }
    case 'any':
      return from;
    case 'seq': {
      let at = from;
      for (const item of p[3]) at = visit(item, at, out);
      return at;
    }
    case 'all':
    case 'choice': {
      // One rank per branch start; sequences inside a branch may need more.
      let end = from;
      for (const item of p[3]) end = Math.max(end, visit(item, from, out));
      return end;
    }
  }
}

/**
 * The ranks of the children of an element, by the qualified name (`qti-test-part`).
 * Undefined for an element without element content or an unknown one.
 */
export function childRanks(elementName: string): ChildRanks | undefined {
  const hit = cache.get(elementName);
  if (hit) return hit;
  const info = (ELEMENTS as Readonly<Record<string, { types: readonly string[] } | undefined>>)[
    elementName
  ];
  const type = info?.types[0];
  if (!type) return undefined;
  const chain: string[] = [];
  for (let cur: string | undefined = type; cur; cur = COMPLEX_TYPES[cur]?.base) chain.unshift(cur);
  const out = new Map<string, number>();
  let at = 0;
  for (const t of chain) {
    const content = COMPLEX_TYPES[t]?.content;
    if (content) at = visit(content, at, out);
  }
  if (out.size === 0) return undefined;
  cache.set(elementName, out);
  return out;
}

/** The child names of an element in XSD order (equal rank in the order the XSD names them). */
export function childOrder(elementName: string): readonly string[] {
  const ranks = childRanks(elementName);
  return ranks ? [...ranks.entries()].sort((a, b) => a[1] - b[1]).map(([n]) => n) : [];
}

/**
 * Inserts `child` into `parent.children` at its XSD place: after the last child of the same or a
 * lower rank, so that a new rubric block goes behind the existing ones and before the parts.
 * Children the XSD does not know (foreign, comments) never move the place. Mutates `parent`;
 * returns the index.
 */
export function insertInOrder(parent: XmlElement, child: XmlElement): number {
  const ranks = childRanks(parent.name);
  if (!ranks) {
    parent.children.push(child);
    return parent.children.length - 1;
  }
  const mine = ranks.get(child.name);
  if (mine === undefined) {
    parent.children.push(child);
    return parent.children.length - 1;
  }
  let at = 0;
  parent.children.forEach((c, i) => {
    if (c.kind === 'element') {
      const r = ranks.get(c.name);
      if (r !== undefined && r <= mine) at = i + 1;
    }
  });
  parent.children.splice(at, 0, child);
  return at;
}

/** Whether the element children of `parent` stand in XSD order. */
export function isInOrder(parent: XmlElement): boolean {
  const ranks = childRanks(parent.name);
  if (!ranks) return true;
  let last = -1;
  for (const c of parent.children) {
    if (c.kind !== 'element') continue;
    const r = ranks.get(c.name);
    if (r === undefined) continue;
    if (r < last) return false;
    last = r;
  }
  return true;
}
