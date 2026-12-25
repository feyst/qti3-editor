/**
 * Generates `src/generated/mathml.ts`: the structure of MathML 3 as the XSD that the ASI XSD
 * imports describes it (`spec/xsd/.../mathml/v3p0/schema/xsd/mathml3*.xsd`, W3C). Per element:
 * which MathML elements may sit in it, how many, and whether text may. Order is not kept; the
 * check adds the one order rule that matters in practice (`semantics`). And per element its
 * attributes with their value types.
 *
 * Input: `spec/xsd` (fetched by `spec/fetch.sh`). Run: `pnpm generate:mathml`
 * (`--check` fails when the output is stale).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const M_NS = 'http://www.w3.org/1998/Math/MathML';
const ROOT_XSD = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';

interface XsdNode {
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
}
type Particle =
  | { kind: 'sequence' | 'choice' | 'all'; min: number; max: number; items: Particle[] }
  | {
      kind: 'element';
      name: string;
      ns: string | null;
      decl: XsdNode | null;
      min: number;
      max: number;
    }
  | { kind: 'any'; min: number; max: number };
interface XsdType {
  base: string;
  enum?: string[];
  pattern?: string[];
  list?: XsdType;
  union?: XsdType[];
  facets?: Record<string, string>;
}
interface XsdAttribute {
  name: string;
  type: XsdType;
  use: string;
  fixed?: string;
}
interface SchemaSet {
  components: { element: Map<string, XsdNode> };
  load(url: string): unknown;
  qname(node: XsdNode, value: string): { ns: string | null; local: string; key: string };
  elementType(decl: XsdNode): { node?: XsdNode; simple?: boolean; anyType?: boolean };
  resolveComplexType(
    node: XsdNode,
    typeName?: string | null,
  ): {
    mixed: boolean;
    content: Particle | null;
    attributes: XsdAttribute[];
    wildcard: { namespace: string } | null;
  };
}
interface XsdModelModule {
  SchemaSet: (new (xsdDir: string) => SchemaSet) & { key(ns: string | null, name: string): string };
}

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, '..');
const repoRoot = resolve(pkgRoot, '../..');
const outFile = join(pkgRoot, 'src/generated/mathml.ts');
const { SchemaSet } = (await import(
  pathToFileURL(join(repoRoot, 'spec/tools/xsd-model.mjs')).href
)) as XsdModelModule;

const ss = new SchemaSet(join(repoRoot, 'spec/xsd'));
ss.load(ROOT_XSD);

// Substitution groups: head key -> the elements that may stand for it (transitively).
const members = new Map<string, XsdNode[]>();
for (const [key, decl] of ss.components.element) {
  if (!key.startsWith(`{${M_NS}}`) || !decl.getAttribute('substitutionGroup')) continue;
  const head = ss.qname(decl, decl.getAttribute('substitutionGroup') ?? '').key;
  members.set(head, [...(members.get(head) ?? []), decl]);
}
const abstract = (d: XsdNode): boolean => d.getAttribute('abstract') === 'true';
function standIns(decl: XsdNode): XsdNode[] {
  const key = SchemaSet.key(M_NS, decl.getAttribute('name') ?? '');
  const out = abstract(decl) ? [] : [decl];
  for (const m of members.get(key) ?? []) out.push(...standIns(m));
  return out;
}

interface Rule {
  text: boolean;
  any: boolean;
  children: Set<string>;
  min: number;
  max: number;
  /** Attributes without a prefix, by name. */
  attributes: Map<string, { types: Set<number>; required: boolean; fixed?: string }>;
  /** Attributes of another namespace are allowed. */
  foreign: boolean;
}
const rules = new Map<string, Rule>();
const done = new Set<XsdNode>();
const pending: XsdNode[] = [];

/** Fills `into` with the names a particle allows; returns its least and most element count. */
function walk(p: Particle, into: Rule): { min: number; max: number } {
  switch (p.kind) {
    case 'any':
      into.any = true;
      return { min: p.min, max: p.max };
    case 'element': {
      const decls = p.decl ? standIns(p.decl) : [];
      for (const d of decls) {
        into.children.add(d.getAttribute('name') ?? '');
        pending.push(d);
      }
      return { min: p.min, max: p.max };
    }
    default: {
      const parts = p.items.map((i) => walk(i, into));
      const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
      const min =
        p.kind === 'choice' ? Math.min(...parts.map((x) => x.min)) : sum(parts.map((x) => x.min));
      const max =
        p.kind === 'choice' ? Math.max(...parts.map((x) => x.max)) : sum(parts.map((x) => x.max));
      return { min: p.min * min, max: p.max * max };
    }
  }
}

// Value types, each written once.
const types: string[] = [];
const typeIndex = (type: object): number => {
  const s = JSON.stringify(type);
  const i = types.indexOf(s);
  return i >= 0 ? i : types.push(s) - 1;
};
const PLAIN: Readonly<Record<string, string>> = {
  'xs:anySimpleType': 'any',
  'xs:ID': 'ncname',
  'xs:NCName': 'ncname',
  'xs:NMTOKENS': 'nmtokens',
  'xs:anyURI': 'uri',
  'xs:integer': 'integer',
  'xs:nonNegativeInteger': 'nonNegativeInteger',
  'xs:positiveInteger': 'positiveInteger',
  'xs:unsignedLong': 'unsignedLong',
  'xs:decimal': 'decimal',
};

/** The index of the value type; a facet or type this does not know stops the generator. */
function valueType(t: XsdType): number {
  const collapse = t.base !== 'xs:string';
  if (t.enum) return typeIndex({ kind: 'enum', values: t.enum });
  if (t.pattern)
    return typeIndex({ kind: 'pattern', patterns: t.pattern, ...(collapse ? { collapse } : {}) });
  // A union member `recursive` repeats a type named before it (`m:length m:length`).
  if (t.union)
    return typeIndex({
      kind: 'union',
      members: t.union.filter((m) => m.base !== 'recursive').map(valueType),
    });
  if (t.list) {
    const { minLength, length, ...rest } = t.facets ?? {};
    if (Object.keys(rest).length) throw new Error(`list facet ${Object.keys(rest).join()}`);
    return typeIndex({
      kind: 'list',
      item: valueType(t.list),
      ...(minLength === undefined ? {} : { min: Number(minLength) }),
      ...(length === undefined ? {} : { min: Number(length), max: Number(length) }),
    });
  }
  if (t.base === 'xs:string' || t.base === 'xs:token') return typeIndex({ kind: 'any' });
  const kind = PLAIN[t.base];
  if (!kind || t.facets) throw new Error(`MathML attribute type ${JSON.stringify(t)}`);
  return typeIndex({ kind });
}

/** A declaration without a type of its own has the type of its substitution group head. */
function typed(decl: XsdNode): XsdNode {
  if (decl.hasAttribute('type') || hasChild(decl, 'complexType') || hasChild(decl, 'simpleType'))
    return decl;
  const head = decl.getAttribute('substitutionGroup');
  const headDecl = head ? ss.components.element.get(ss.qname(decl, head).key) : undefined;
  return headDecl ? typed(headDecl) : decl;
}

function hasChild(node: XsdNode, localName: string): boolean {
  return Array.from(
    (node as unknown as { childNodes: ArrayLike<{ nodeType: number; localName?: string }> })
      .childNodes,
  ).some((c) => c.nodeType === 1 && c.localName === localName);
}

function visit(decl: XsdNode): void {
  if (done.has(decl)) return;
  done.add(decl);
  const name = decl.getAttribute('name') ?? '';
  const rule: Rule = {
    text: false,
    any: false,
    children: new Set(),
    min: 0,
    max: 0,
    attributes: new Map(),
    foreign: false,
  };
  const t = ss.elementType(typed(decl));
  if (t.simple) rule.text = true;
  else if (t.anyType) rule.any = rule.text = true;
  else if (t.node) {
    const r = ss.resolveComplexType(t.node, null);
    // Simple content (`cbytes`): text with attributes.
    rule.text = r.mixed || hasChild(t.node, 'simpleContent');
    if (r.content) Object.assign(rule, walk(r.content, rule));
    rule.foreign = r.wildcard?.namespace === '##other';
    for (const a of r.attributes) {
      // `xml:*` falls under the wildcard.
      if (a.name.includes(':')) continue;
      rule.attributes.set(a.name, {
        types: new Set([valueType(a.type)]),
        required: a.use === 'required',
        ...(a.fixed === undefined ? {} : { fixed: a.fixed }),
      });
    }
  }
  const seen = rules.get(name);
  // One name declared in several places (`semantics`): the union of what they allow.
  if (seen) {
    seen.text ||= rule.text;
    seen.any ||= rule.any;
    for (const c of rule.children) seen.children.add(c);
    seen.min = Math.min(seen.min, rule.min);
    seen.max = Math.max(seen.max, rule.max);
    seen.foreign ||= rule.foreign;
    // Required only where each declaration requires it.
    for (const [a, info] of seen.attributes)
      info.required &&= rule.attributes.get(a)?.required === true;
    for (const [a, info] of rule.attributes) {
      const known = seen.attributes.get(a);
      if (!known) seen.attributes.set(a, { ...info, required: false });
      else for (const t of info.types) known.types.add(t);
    }
  } else rules.set(name, rule);
}

const math = ss.components.element.get(SchemaSet.key(M_NS, 'math'));
if (!math) throw new Error('no MathML math in spec/xsd');
pending.push(math);
for (const [key, decl] of ss.components.element)
  if (key.startsWith(`{${M_NS}}`) && !abstract(decl)) pending.push(decl);
while (pending.length) visit(pending.pop() as XsdNode);

// Shared child lists, so the output stays small.
const lists: string[] = [];
const listIndex = (names: Set<string>): number => {
  const s = JSON.stringify([...names].sort());
  const i = lists.indexOf(s);
  if (i >= 0) return i;
  lists.push(s);
  return lists.length - 1;
};
const sets: string[] = [];
const setIndex = (attributes: Rule['attributes']): number => {
  const entries = [...attributes]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, a]) => {
      const [first = 0, ...more] = a.types;
      const type = more.length
        ? typeIndex({ kind: 'union', members: [first, ...more].sort((x, y) => x - y) })
        : first;
      return [
        name,
        {
          type,
          ...(a.required ? { required: true } : {}),
          ...(a.fixed === undefined ? {} : { fixed: a.fixed }),
        },
      ] as const;
    });
  const s = JSON.stringify(Object.fromEntries(entries));
  const i = sets.indexOf(s);
  return i >= 0 ? i : sets.push(s) - 1;
};
const entries = [...rules.entries()].sort(([a], [b]) => a.localeCompare(b));
const body = entries.map(([name, r]) => {
  const parts = [
    `children: ${String(listIndex(r.children))}`,
    `attributes: ${String(setIndex(r.attributes))}`,
  ];
  if (r.foreign) parts.push('foreign: true');
  if (r.text) parts.push('text: true');
  if (r.any) parts.push('any: true');
  if (r.min) parts.push(`min: ${String(r.min)}`);
  if (Number.isFinite(r.max)) parts.push(`max: ${String(r.max)}`);
  return `  '${name}': { ${parts.join(', ')} },`;
});

const out = `// Generated by scripts/generate-mathml.ts from the MathML 3 XSD (W3C) that the ASI XSD imports.
// Do not edit. Element names, counts and attributes; the order of children is not here.

/** What a MathML element may hold: an index into MATHML_LISTS, text, any element, and counts. */
export interface MathRule {
  readonly children: number;
  readonly text?: true;
  readonly any?: true;
  readonly min?: number;
  readonly max?: number;
  /** Index into MATHML_ATTRIBUTES. */
  readonly attributes: number;
  /** Attributes of another namespace are allowed. */
  readonly foreign?: true;
}

/** The value of an attribute; numbers point into MATHML_TYPES. */
export type MathType =
  | {
      readonly kind:
        | 'any'
        | 'ncname'
        | 'nmtokens'
        | 'uri'
        | 'integer'
        | 'nonNegativeInteger'
        | 'positiveInteger'
        | 'unsignedLong'
        | 'decimal';
    }
  | { readonly kind: 'enum'; readonly values: readonly string[] }
  | { readonly kind: 'pattern'; readonly patterns: readonly string[]; readonly collapse?: boolean }
  | { readonly kind: 'union'; readonly members: readonly number[] }
  | { readonly kind: 'list'; readonly item: number; readonly min?: number; readonly max?: number };

export interface MathAttribute {
  readonly type: number;
  readonly required?: true;
  readonly fixed?: string;
}

export const MATHML_TYPES: readonly MathType[] = [
${types.map((t) => `  ${t},`).join('\n')}
];

export const MATHML_ATTRIBUTES: readonly Readonly<Record<string, MathAttribute>>[] = [
${sets.map((t) => `  ${t},`).join('\n')}
];

/** The child lists, each as names separated by spaces. */
export const MATHML_LISTS: readonly string[] = [
${lists.map((l) => `  '${(JSON.parse(l) as string[]).join(' ')}',`).join('\n')}
];

export const MATHML_RULES: Readonly<Record<string, MathRule>> = {
${body.join('\n')}
};
`;

const prettier = await import('prettier');
const config = (await prettier.resolveConfig(outFile)) ?? {};
const formatted = await prettier.format(out, { ...config, filepath: outFile });

if (process.argv.includes('--check')) {
  if (readFileSync(outFile, 'utf8') !== formatted) {
    console.error('src/generated/mathml.ts is stale: run pnpm generate:mathml');
    process.exit(1);
  }
} else writeFileSync(outFile, formatted);
