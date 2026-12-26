import { CHILD_TYPES, COMPLEX_TYPES, ELEMENTS, PARTICLES } from './generated/schema';
import { QTI_ASI_NAMESPACE } from './namespaces';
import type { XmlElement } from './xml/nodes';

/**
 * Which elements the schema allows inside which element: the content models of the XSD of QTI 3.0
 * ASI (3.0.1) read from the generated tables (`PARTICLES`, `CHILD_TYPES`), so the editor, the
 * validator and the menus ask one source.
 *
 * Two levels:
 * - by name: {@link allowsChild}, {@link allowedChildren}, {@link allowsText} say whether an
 *   element may occur in the content model of a parent at all (order and number ignored);
 * - by place: {@link acceptsChildren} and {@link canInsert} check a whole list of children
 *   against the content model (order, `minOccurs`, `maxOccurs`), the way the XSD validator does.
 *
 * The parent is an element name (`qti-item-body`, `p`) or the path of names from the root to the
 * parent. The path decides which XSD type a child has when that depends on the parent
 * (`CHILD_TYPES`: a `qti-feedback-block` in the item body is another type than in a rubric
 * block); with a bare name every type of that name counts and the answer is "yes if any type of it
 * allows". The substitution groups and the restrictions of `qti-item-body` (no inline
 * interactions among the blocks, interactions only in the places the XSD names) are already
 * resolved in the generated content models: a type's content is its base types' content followed
 * by its own, as in an XSD extension.
 *
 * Limits: a wildcard (`xs:any`) accepts any element of the namespace it names (the XSD makes
 * foreign elements `strict`, which needs their own declaration; that is not known here). Names
 * are compared as the QTI/HTML name without prefix, plus the namespace (`null` is the QTI
 * namespace).
 */
export interface ChildName {
  readonly name: string;
  /** Namespace URI; absent is the QTI ASI namespace (also for the HTML5 elements). */
  readonly ns?: string | null;
}

export type ParentRef = string | readonly string[];
type ChildRef = string | ChildName;

const elements: Readonly<Record<string, { types: readonly string[] } | undefined>> = ELEMENTS;
const childTypes: Readonly<Record<string, Readonly<Record<string, string>> | undefined>> =
  CHILD_TYPES;

const ns = (c: ChildRef): { name: string; ns: string } =>
  typeof c === 'string'
    ? { name: c, ns: QTI_ASI_NAMESPACE }
    : { name: c.name, ns: c.ns ?? QTI_ASI_NAMESPACE };

/** The XSD types a parent can have: by path (exact) or by name (every type of the name). */
function typesOf(parent: ParentRef): readonly string[] {
  if (typeof parent === 'string') return elements[parent]?.types ?? [];
  let types: readonly string[] = [];
  parent.forEach((name, i) => {
    if (i === 0) {
      types = elements[name]?.types ?? [];
      return;
    }
    const next = new Set<string>();
    for (const t of types) {
      const own = childTypes[t]?.[name];
      if (own !== undefined) next.add(own);
      else for (const x of elements[name]?.types ?? []) next.add(x);
    }
    types = [...next];
  });
  return types;
}

/** The content particles of a type: its bases' content first, then its own. */
function contents(type: string): string[] {
  const chain: string[] = [];
  for (let cur: string | undefined = type; cur; cur = COMPLEX_TYPES[cur]?.base) {
    const c = COMPLEX_TYPES[cur]?.content;
    if (c) chain.unshift(c);
  }
  return chain;
}

const bounds = (id: string, loose: boolean): [number, number | null] => {
  const p = PARTICLES[id];
  if (!p) return [1, 1];
  const [min, max] = p[0] === 'el' ? [p[2], p[3]] : p[0] === 'any' ? [p[3], p[4]] : [p[1], p[2]];
  return [loose ? 0 : min, max];
};

function matchesWildcard(wildcard: string, namespace: string): boolean {
  if (wildcard === '##any') return true;
  if (wildcard === '##other') return namespace !== QTI_ASI_NAMESPACE;
  return wildcard.split(/\s+/).includes(namespace);
}

/** Whether the element of an `el` particle is next at one of the starts. */
function nextAt(
  name: string,
  namespace: string,
  starts: ReadonlySet<number>,
  names: Names,
): boolean {
  for (const s of starts) {
    const n = names[s];
    if (n?.name === name && n.ns === namespace) return true;
  }
  return false;
}

/** Every position `names` can reach after one occurrence of the particle from each start. */
type Names = readonly { name: string; ns: string }[];

function once(id: string, starts: ReadonlySet<number>, names: Names, loose: boolean): Set<number> {
  const p = PARTICLES[id];
  const out = new Set<number>();
  if (!p) return out;
  switch (p[0]) {
    case 'el':
      for (const s of starts) {
        const n = names[s];
        if (n && n.name === p[1] && n.ns === (p[4] ?? QTI_ASI_NAMESPACE)) out.add(s + 1);
      }
      return out;
    case 'any':
      for (const s of starts) {
        const n = names[s];
        if (n && matchesWildcard(p[1], n.ns)) out.add(s + 1);
      }
      return out;
    case 'seq': {
      let cur: ReadonlySet<number> = starts;
      for (const item of p[3]) cur = repeat(item, cur, names, loose);
      return new Set(cur);
    }
    case 'choice':
    case 'all':
      // The XSD has no xs:all in QTI 3.0 ASI; if one appears it is read as a choice.
      for (const item of p[3]) {
        // A choice of the flow has dozens of elements: one that is not next adds what it started
        // with (when it may be left out) or nothing, without counting.
        const q = PARTICLES[item];
        if (q?.[0] === 'el' && !nextAt(q[1], q[4] ?? QTI_ASI_NAMESPACE, starts, names)) {
          if (loose || q[2] === 0) for (const s of starts) out.add(s);
          continue;
        }
        for (const e of repeat(item, starts, names, loose)) out.add(e);
      }
      return out;
  }
}

/** The positions reached after `minOccurs` to `maxOccurs` occurrences of the particle. */
function repeat(
  id: string,
  starts: ReadonlySet<number>,
  names: Names,
  loose: boolean,
): Set<number> {
  const [min, max] = bounds(id, loose);
  const result = new Set<number>(min === 0 ? starts : []);
  // An element that is next at none of the positions occurs nowhere: nothing to count.
  const p = PARTICLES[id];
  if (p?.[0] === 'el' && !nextAt(p[1], p[4] ?? QTI_ASI_NAMESPACE, starts, names)) return result;
  let cur: ReadonlySet<number> = starts;
  for (let k = 1; cur.size > 0 && (max === null || k <= max) && k <= names.length + min + 1; k++) {
    cur = once(id, cur, names, loose);
    if (k >= min) for (const c of cur) result.add(c);
  }
  return result;
}

function fits(type: string, names: Names, loose = false): boolean {
  let cur: ReadonlySet<number> = new Set([0]);
  for (const c of contents(type)) cur = repeat(c, cur, names, loose);
  return cur.has(names.length);
}

/** The element names (with namespace) that appear anywhere in a content model. */
function collect(id: string, out: Map<string, ChildName>, wild: string[]): void {
  const p = PARTICLES[id];
  if (!p) return;
  if (p[0] === 'el') {
    const namespace = p[4] ?? QTI_ASI_NAMESPACE;
    out.set(`${namespace} ${p[1]}`, { name: p[1], ns: p[4] ?? null });
  } else if (p[0] === 'any') wild.push(p[1]);
  else for (const item of p[3]) collect(item, out, wild);
}

/**
 * Whether `child` may occur among the children of `parent` at all: it is named in the content
 * model of (one of) the parent's types, or a wildcard there takes its namespace.
 */
export function allowsChild(parent: ParentRef, child: ChildRef): boolean {
  const c = ns(child);
  return typesOf(parent).some((t) => {
    const named = new Map<string, ChildName>();
    const wild: string[] = [];
    for (const id of contents(t)) collect(id, named, wild);
    return named.has(`${c.ns} ${c.name}`) || wild.some((w) => matchesWildcard(w, c.ns));
  });
}

/**
 * The elements named in the content model of the parent, in XSD order, without duplicates.
 * Wildcards are not listed ({@link allowsChild} answers for a given foreign element).
 */
export function allowedChildren(parent: ParentRef): ChildName[] {
  const named = new Map<string, ChildName>();
  for (const t of typesOf(parent)) for (const id of contents(t)) collect(id, named, []);
  return [...named.values()];
}

/** Whether text may stand between the children (mixed content) or is the content (text type). */
export function allowsText(parent: ParentRef): boolean {
  return typesOf(parent).some((t) => {
    for (let cur: string | undefined = t; cur; cur = COMPLEX_TYPES[cur]?.base) {
      const info = COMPLEX_TYPES[cur];
      if (info?.mixed || info?.text) return true;
    }
    return false;
  });
}

/**
 * Whether this list of children, in this order, fits the content model of the parent: the same
 * question as the XSD validator for the element's content (order, `minOccurs`, `maxOccurs`; not
 * the attributes, not what the children contain).
 */
export function acceptsChildren(parent: ParentRef, children: readonly ChildRef[]): boolean {
  const names = children.map(ns);
  return typesOf(parent).some((t) => fits(t, names));
}

/**
 * Whether the order and the maximum numbers of `children` fit the content model of `parent`, leaving
 * out what is still missing (`minOccurs`). A row that fits this but not {@link acceptsChildren} is
 * incomplete, not out of order; a prefix of a valid row always fits.
 */
export function acceptsOrder(parent: ParentRef, children: readonly ChildRef[]): boolean {
  const names = children.map(ns);
  return typesOf(parent).some((t) => fits(t, names, true));
}

/**
 * Whether `child` can be inserted into `parent` at `index` (an index in `parent.children`, text
 * and comments included; default at the end) and leave the order and the maximum numbers valid.
 * What is still missing for the content to be complete (`minOccurs`) does not count: an item body
 * with no children yet takes a first one. `ancestors` is the path from the root to the parent's
 * own parent, for the exact type; without it every type of the name counts.
 */
export function canInsert(
  parent: XmlElement,
  child: ChildRef,
  index?: number,
  ancestors?: readonly string[],
): boolean {
  const at = Math.min(index ?? parent.children.length, parent.children.length);
  const before = parent.children
    .slice(0, at)
    .filter((n): n is XmlElement => n.kind === 'element')
    .map((e) => ({ name: e.name, ns: e.ns ?? QTI_ASI_NAMESPACE }));
  const after = parent.children
    .slice(at)
    .filter((n): n is XmlElement => n.kind === 'element')
    .map((e) => ({ name: e.name, ns: e.ns ?? QTI_ASI_NAMESPACE }));
  const ref: ParentRef = ancestors ? [...ancestors, parent.name] : parent.name;
  const c = ns(child);
  return typesOf(ref).some((type) => fits(type, [...before, c, ...after], true));
}

/**
 * Where a child goes among its siblings: as a block (between paragraphs), inline (in a line of
 * text), either, or nowhere.
 */
export type Place = 'block' | 'inline' | 'both' | 'none';

const key = (c: ChildName): string => `${c.ns ?? QTI_ASI_NAMESPACE} ${c.name}`;
let groups: { block: ReadonlySet<string>; inline: ReadonlySet<string> } | undefined;

/**
 * The block and inline groups of the XSD, read from two places that have only one of them: the
 * item body (blocks) and the paragraph (inline). An element in both (`xi:include`, `math`,
 * `qti-printed-variable`) is neutral and takes the nature of its parent.
 */
function flowGroups(): NonNullable<typeof groups> {
  groups ??= {
    block: new Set(allowedChildren('qti-item-body').map(key)),
    inline: new Set(allowedChildren('p').map(key)),
  };
  return groups;
}

/**
 * Whether `child` can go in `parent`, and as what. A block-only element (paragraph, list,
 * interaction in the item body, feedback block) is `block`, an inline-only one (`span`, a text
 * entry, `qti-feedback-inline`) is `inline`. An element the XSD allows in both groups follows the
 * parent: `both` in a parent that holds blocks and
 * lines (a `div`, a list item), `block` or `inline` when it holds only one of them. An element in neither group
 * (`summary`, a list item) is `block`. `none` when
 * the parent does not take it at all ({@link allowsChild}).
 */
export function placesFor(parent: ParentRef, child: ChildRef): Place {
  if (!allowsChild(parent, child)) return 'none';
  const c = ns(child);
  const k = `${c.ns} ${c.name}`;
  const { block, inline } = flowGroups();
  const asBlock = block.has(k);
  const asInline = inline.has(k);
  if (asBlock && !asInline) return 'block';
  if (asInline && !asBlock) return 'inline';
  // A structural element (summary in details, list item in a list) is in neither group: a block.
  if (!asBlock && !asInline) return 'block';
  const holdsBlock = allowsChild(parent, 'p') || allowsChild(parent, 'div');
  const holdsInline =
    allowsChild(parent, 'span') || allowsChild(parent, 'qti-text-entry-interaction');
  if (holdsBlock && holdsInline) return 'both';
  return holdsInline && !holdsBlock ? 'inline' : 'block';
}
