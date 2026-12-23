import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COVERAGE_DIR } from './paths';
import type { ExtraAttribute } from './synthetic';

/**
 * Synthetic content-packaging documents: a minimal manifest that holds a given element, built from
 * the element rows of the coverage matrix (`spec/coverage/packaging-metadata.json`, which carries the
 * content model, the parents and the namespace of every CP, LOM, CSM and QTI metadata element). The
 * same idea as synthetic.ts, which builds ASI documents from the XSD tables of the model; the model has
 * no such tables for content packaging, the matrix does.
 *
 * The document is the shortest path from `imscp:manifest` to the element; every element on the path
 * gets its required children (the content model says which) and its required attributes. Nothing is
 * checked here: the caller validates with libxml2.
 */

const ROOT = 'imscp:manifest';
/** The namespace that is the default one of the document; every other namespace gets a prefix. */
const DEFAULT_PREFIX = 'imscp';

interface Row {
  readonly id: string;
  readonly kind: string;
  readonly namespace?: string;
  readonly contentModel?: string;
  readonly parents?: readonly string[];
  readonly required?: boolean;
  readonly attribute?: string;
  readonly type?: { base: string } | null;
  readonly default?: string | null;
}

/** A value for a required attribute that the generic rules cannot give; with the spec paragraph. */
const REQUIRED_VALUES: Readonly<Record<string, { value: string; specRef: string }>> = {
  // The resource type names what the resource is; a QTI 3.0 item is one of the types of the profile.
  'imscp:resource/@type': {
    value: 'imsqti_item_xmlv3p0',
    specRef: 'info§7.6#Derived_ResourceType',
  },
  'imscp:file/@href': { value: 'item.xml', specRef: 'info§7.6#Derived_ResourceType' },
};
/** The text of a required simple-content element; the XSD gives these a fixed vocabulary. */
const TEXT_VALUES: Readonly<Record<string, string>> = {
  'imscp:schema': 'QTI Package',
  'imscp:schemaversion': '3.0.1',
};

/** The row key: the id without its schema (`cp-3.0.1:lom:title` is `lom:title`; the metadata schemas have their own ids). */
const keyOf = (id: string): string => id.slice(id.indexOf(':') + 1);

let rows: { elements: Map<string, Row>; attributes: Map<string, Row[]> } | undefined;

function load(): NonNullable<typeof rows> {
  if (rows) return rows;
  const file = JSON.parse(readFileSync(join(COVERAGE_DIR, 'packaging-metadata.json'), 'utf8')) as {
    entries: Row[];
  };
  const elements = new Map<string, Row>();
  const attributes = new Map<string, Row[]>();
  for (const e of file.entries) {
    const key = keyOf(e.id);
    if (e.kind === 'element') elements.set(key, e);
    else if (e.kind === 'attribute') {
      const owner = key.slice(0, key.indexOf('/@'));
      const list = attributes.get(owner);
      if (list) list.push(e);
      else attributes.set(owner, [e]);
    }
  }
  rows = { elements, attributes };
  return rows;
}

/** The name of an element row key without the type (`lom:entry[LangString.Type]` is `lom:entry`). */
const nameOf = (key: string): string => key.replace(/\[.*\]$/, '');

interface Particle {
  readonly name: string;
  readonly min: number;
}

/**
 * The children a content model requires: the elements of a sequence without `?`, `*` or a zero minimum.
 * A choice that may repeat or is optional requires nothing; a required choice takes its first branch.
 */
function required(model: string): string[] {
  const m = model.trim();
  if (m === '' || m.startsWith('#text')) return [];
  let at = 0;
  const parse = (): Particle[] => {
    const out: Particle[] = [];
    let choice = false;
    for (;;) {
      while (m[at] === ' ' || m[at] === ',') at += 1;
      if (at >= m.length || m[at] === ')') break;
      if (m[at] === '|') {
        choice = true;
        at += 1;
        continue;
      }
      let items: Particle[];
      if (m[at] === '(') {
        at += 1;
        items = parse();
        at += 1; // ')'
      } else {
        const start = at;
        if (m.startsWith('any(', at)) at = m.indexOf(')', at) + 1;
        else while (at < m.length && !' ,|()?*+{'.includes(m[at] as string)) at += 1;
        // type brackets belong to the name
        if (m[at] === '[') at = m.indexOf(']', at) + 1;
        const name = m.slice(start, at);
        items = name.startsWith('any(') ? [] : [{ name, min: 1 }];
      }
      const q = m[at];
      let min = 1;
      if (q === '?' || q === '*') {
        min = 0;
        at += 1;
      } else if (q === '+') at += 1;
      else if (q === '{') {
        const close = m.indexOf('}', at);
        min = Number(m.slice(at + 1, close).split(',')[0]);
        at = close + 1;
      }
      out.push(...items.map((i) => ({ name: i.name, min: Math.min(i.min, min) })));
    }
    // A choice: its first branch when the choice itself is required, which the caller's quantifier decides.
    return choice ? out.slice(0, 1) : out;
  };
  return parse()
    .filter((p) => p.min > 0)
    .map((p) => p.name);
}

/** The shortest chain of element keys from the root to an element, following the `parents` of the rows. */
function chainTo(key: string): string[] | undefined {
  const { elements } = load();
  const children = new Map<string, string[]>();
  for (const [k, row] of elements)
    for (const p of row.parents ?? []) {
      // A content model that allows the child zero times (`cpext:variant{0,0}`) gives no path.
      if ((elements.get(p)?.contentModel ?? '').includes(`${nameOf(k)}{0,0}`)) continue;
      const list = children.get(p);
      if (list) list.push(k);
      else children.set(p, [k]);
    }
  const seen = new Map<string, string | null>([[ROOT, null]]);
  const queue = [ROOT];
  while (queue.length > 0) {
    const at = queue.shift() as string;
    if (at === key) {
      const out: string[] = [];
      for (let c: string | null | undefined = at; c; c = seen.get(c)) out.unshift(c);
      return out;
    }
    for (const k of children.get(at) ?? [])
      if (!seen.has(k)) {
        seen.set(k, at);
        queue.push(k);
      }
  }
  return undefined;
}

export interface CpDocument {
  readonly xml: string;
  /** Local names from the root down to the element. */
  readonly path: readonly string[];
  /** The attributes on the element in the end. */
  readonly attributes: ReadonlyMap<string, string>;
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A value for an attribute row from its XSD type. */
function valueFor(row: Row, ids: { resource: string }): string {
  const key = keyOf(row.id);
  const fixed = REQUIRED_VALUES[key];
  if (fixed) return fixed.value;
  const base = row.type?.base ?? 'xs:string';
  if (base === 'xs:ID') return key.startsWith('imscp:manifest') ? 'M' : ids.resource;
  if (base === 'xs:IDREF') return ids.resource;
  if (base === 'xs:anyURI') return 'other.xml';
  return `text-${(row.attribute ?? 'x').replace(/[^\w-]/g, '-')}`;
}

/**
 * The manifest that holds the element `key` (a row key of the matrix without the schema, e.g.
 * `lom:title`), with `extra` attributes on that element. `undefined` when no path leads there (an
 * element the content model forbids) or the namespace of an element is unknown.
 */
export function cpDocumentWith(
  key: string,
  extra: readonly ExtraAttribute[],
): CpDocument | undefined {
  const { elements, attributes } = load();
  const chain = chainTo(key);
  if (!chain) return undefined;
  const ids = { resource: 'R' };
  const prefixes = new Map<string, string>();
  const finalAttributes = new Map<string, string>();

  const render = (k: string, depth: number, onChain: boolean): string => {
    const row = elements.get(k);
    if (!row) return '';
    const prefix = k.slice(0, k.indexOf(':'));
    const local = nameOf(k).slice(prefix.length + 1);
    if (row.namespace) prefixes.set(prefix, row.namespace);
    const tag = prefix === DEFAULT_PREFIX ? local : `${prefix}:${local}`;
    const isTarget = onChain && depth === chain.length - 1;
    const attrs = new Map<string, string>();
    for (const a of attributes.get(k) ?? [])
      if (a.required) attrs.set(a.attribute ?? '', valueFor(a, ids));
    if (isTarget) for (const a of extra) if (!attrs.has(a.name)) attrs.set(a.name, a.value);
    if (isTarget) for (const [n, v] of attrs) finalAttributes.set(n, v);
    // The child on the way to the target, then the required ones the content model names.
    const next = onChain ? chain[depth + 1] : undefined;
    const wanted: string[] = required(row.contentModel ?? '').flatMap((name): string[] => {
      const candidates = [...elements.keys()].filter(
        (c) => nameOf(c) === name && (elements.get(c)?.parents ?? []).includes(k),
      );
      return candidates[0] ? [candidates[0]] : [];
    });
    const joined = next && !wanted.includes(next) ? [...wanted, next] : wanted;
    // In the order of the content model (an XSD sequence is ordered).
    const order: string[] = (row.contentModel ?? '').match(/[\w-]+:[\w-]+(?:\[[^\]]*\])?/g) ?? [];
    const rank = (c: string): number => {
      const at = order.indexOf(nameOf(c));
      return at < 0 ? order.length : at;
    };
    const kids = [...joined].sort((x, y) => rank(x) - rank(y));
    const text = (row.contentModel ?? '').startsWith('#text')
      ? (TEXT_VALUES[nameOf(k)] ?? (row.contentModel?.includes('xs:boolean') ? 'true' : 'x'))
      : '';
    const inner = text + kids.map((c) => render(c, depth + 1, onChain && c === next)).join('');
    const attrText = [...attrs].map(([n, v]) => ` ${n}="${esc(v)}"`).join('');
    return inner === '' ? `<${tag}${attrText}/>` : `<${tag}${attrText}>${inner}</${tag}>`;
  };

  // The extra attributes may bring their own namespace declarations; the root declares the prefixes used.
  const body = render(ROOT, 0, true);
  const root = elements.get(ROOT);
  const declarations = [
    ` xmlns="${esc(root?.namespace ?? '')}"`,
    ...[...prefixes]
      .filter(([p]) => p !== DEFAULT_PREFIX)
      .map(([p, ns]) => ` xmlns:${p}="${esc(ns)}"`),
  ].join('');
  const xml = body.replace(/^<([\w:-]+)/, `<$1${declarations}`);
  return {
    xml,
    path: chain.map((c) => nameOf(c).slice(c.indexOf(':') + 1)),
    attributes: finalAttributes,
  };
}

/** Does the matrix know a path to this element? */
export const cpElementReachable = (key: string): boolean => chainTo(key) !== undefined;
