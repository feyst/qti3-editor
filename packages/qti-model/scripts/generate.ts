/**
 * Generates `src/generated/schema.ts` from the official QTI ASI 3.0.1 XSD.
 *
 *   node scripts/generate.ts           # (re)write src/generated/schema.ts
 *   node scripts/generate.ts --check   # fail if the checked-in file is stale
 *
 * Input: `spec/xsd` (fetched by `spec/fetch.sh`, not redistributed). Output: only names,
 * types, enumerations, required flags and content models; never documentation text from the
 * XSD (1EdTech licence, see docs/bronnen.md). The XSD is read through the schema reader of
 * `spec/tools/xsd-model.mjs`, which is shared with the spec inventory.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ROOT_XSD = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';

// ---- the parts of spec/tools/xsd-model.mjs that this script uses ---------------------------

interface XsdNode {
  getAttribute(name: string): string | null;
}
interface SimpleDesc {
  base: string;
  typeName?: string;
  enum?: string[];
  list?: SimpleDesc;
  union?: SimpleDesc[];
  pattern?: string[];
  facets?: Record<string, string>;
}
interface AttrDecl {
  name: string;
  type: SimpleDesc;
  use: string;
  default?: string;
  fixed?: string;
  declaredIn: string;
}
type XsdParticle =
  | { kind: 'sequence' | 'choice' | 'all'; min: number; max: number; items: XsdParticle[] }
  | {
      kind: 'element';
      name: string;
      ns: string | null;
      decl: XsdNode | null;
      min: number;
      max: number;
    }
  | { kind: 'any'; namespace: string; processContents: string; min: number; max: number };
interface ResolvedType {
  base: string | null;
  mixed: boolean;
  text: SimpleDesc | null;
  content: XsdParticle | null;
  attributes: AttrDecl[];
  wildcard: unknown;
}
interface ElementType {
  name: string | null;
  node?: XsdNode;
  simple?: boolean;
  anyType?: boolean;
}
interface SchemaSet {
  components: {
    complexType: Map<string, XsdNode>;
    element: Map<string, XsdNode>;
  };
  load(url: string): unknown;
  elementType(decl: XsdNode): ElementType;
  resolveComplexType(node: XsdNode, typeName: string): ResolvedType;
}
interface XsdModelModule {
  SchemaSet: (new (xsdDir: string) => SchemaSet) & { key(ns: string | null, name: string): string };
}

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, '..');
const repoRoot = resolve(pkgRoot, '../..');
const outFile = join(pkgRoot, 'src/generated/schema.ts');

const xsdModel = (await import(
  pathToFileURL(join(repoRoot, 'spec/tools/xsd-model.mjs')).href
)) as XsdModelModule;
const { SchemaSet: SchemaSetClass } = xsdModel;

const ss = new SchemaSetClass(join(repoRoot, 'spec/xsd'));
ss.load(ROOT_XSD);

// ---- collect element declarations and complex types -----------------------------------------

interface TypeRec {
  name: string;
  resolved: ResolvedType;
}
const types = new Map<string, TypeRec>();
const anonNodes = new Map<string, XsdNode>();
/** QTI element name -> complex type names (more than one: same name, different XSD type). */
const elementTypes = new Map<string, Set<string>>();
const simpleElements = new Map<string, Set<string>>();
const anyTypeElements = new Set<string>();

function ensureType(name: string, node: XsdNode): void {
  if (types.has(name)) return;
  const resolved = ss.resolveComplexType(node, name);
  types.set(name, { name, resolved });
  const base = resolved.base
    ? ss.components.complexType.get(SchemaSetClass.key(QTI_NS, resolved.base))
    : undefined;
  if (base && resolved.base) ensureType(resolved.base, base);
  if (resolved.content) walk(resolved.content);
}

function visitElement(decl: XsdNode, name: string): void {
  const et = ss.elementType(decl);
  if (!elementTypes.has(name)) elementTypes.set(name, new Set());
  if (et.anyType) {
    anyTypeElements.add(name);
    return;
  }
  if (et.simple || !et.node) {
    if (!simpleElements.has(name)) simpleElements.set(name, new Set());
    if (et.name) simpleElements.get(name)?.add(et.name);
    return;
  }
  let typeName = et.name;
  if (!typeName) {
    typeName = `${name}@anon`;
    for (let i = 2; anonNodes.has(typeName) && anonNodes.get(typeName) !== et.node; i++)
      typeName = `${name}@anon${String(i)}`;
    anonNodes.set(typeName, et.node);
  }
  elementTypes.get(name)?.add(typeName);
  ensureType(typeName, et.node);
}

function walk(p: XsdParticle): void {
  if (p.kind === 'element') {
    if (p.ns === QTI_NS && p.decl) visitElement(p.decl, p.name);
  } else if (p.kind !== 'any') p.items.forEach(walk);
}

const roots: string[] = [];
for (const [key, decl] of ss.components.element) {
  if (!key.startsWith(`{${QTI_NS}}`)) continue;
  const name = key.slice(QTI_NS.length + 2);
  roots.push(name);
  visitElement(decl, name);
}
roots.sort();

// ---- particles (interned) ---------------------------------------------------------------------

type ParticleDef = readonly unknown[];
const particleIds = new Map<string, string>();
const particleDefs: Array<[string, ParticleDef]> = [];
const bound = (n: number): number | null => (n === Infinity ? null : n);

function internParticle(p: XsdParticle): string {
  let def: ParticleDef;
  if (p.kind === 'element') {
    def = ['el', p.name, p.min, bound(p.max), ...(p.ns === QTI_NS ? [] : [p.ns ?? ''])];
  } else if (p.kind === 'any') {
    def = ['any', p.namespace, p.processContents, p.min, bound(p.max)];
  } else {
    const items = p.items.map(internParticle);
    if (p.kind !== 'all' && p.min === 1 && p.max === 1 && items.length === 1) return items[0] ?? '';
    def = [p.kind === 'sequence' ? 'seq' : p.kind, p.min, bound(p.max), items];
  }
  const key = JSON.stringify(def);
  let id = particleIds.get(key);
  if (!id) {
    id = `p${String(particleDefs.length)}`;
    particleIds.set(key, id);
    particleDefs.push([id, def]);
  }
  return id;
}

function hasForeign(p: XsdParticle): boolean {
  if (p.kind === 'element') return p.ns !== QTI_NS;
  if (p.kind === 'any') return true;
  return p.items.some(hasForeign);
}

function childNames(p: XsdParticle, out: Set<string>): void {
  if (p.kind === 'element') {
    if (p.ns === QTI_NS) out.add(p.name);
  } else if (p.kind !== 'any') for (const i of p.items) childNames(i, out);
}

// ---- emit ---------------------------------------------------------------------------------------

const quote = (s: string): string => JSON.stringify(s);
const pascal = (s: string): string =>
  s
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
const ifaceName = (typeName: string): string => `${pascal(typeName)}Attributes`;

function tsType(d: SimpleDesc): string {
  if (d.enum && d.base === 'xs:string') return d.enum.map(quote).join(' | ') || 'string';
  if (d.base === 'xs:boolean') return `'true' | 'false' | '1' | '0'`;
  return 'string';
}

/** The lexical space of xs:language (XML Schema Part 2, §3.3.3). */
const LANGUAGE_PATTERN = '[a-zA-Z]{1,8}(-[a-zA-Z0-9]{1,8})*';

function attrKind(d: SimpleDesc): string {
  if (d.enum) return 'enum';
  switch (d.base) {
    case 'xs:boolean':
      return 'boolean';
    case 'xs:int':
    case 'xs:integer':
    case 'xs:nonNegativeInteger':
    case 'xs:positiveInteger':
    case 'xs:long':
    case 'xs:short':
      return 'integer';
    case 'xs:double':
    case 'xs:float':
    case 'xs:decimal':
      return 'number';
    case 'xs:NCName':
    case 'xs:ID':
    case 'xs:IDREF':
      return 'identifier';
    case 'xs:anyURI':
      return 'uri';
    case 'list':
      return 'list';
    case 'union':
      return 'union';
    default:
      return 'string';
  }
}

/** Inclusive numeric limits of a simple type: facets and the built-in positive/non-negative types. */
function numericLimits(d: SimpleDesc): { min?: number; max?: number } {
  const out: { min?: number; max?: number } = {};
  if (d.base === 'xs:positiveInteger') out.min = 1;
  if (d.base === 'xs:nonNegativeInteger') out.min = 0;
  const f = d.facets;
  if (f?.minInclusive !== undefined && !Number.isNaN(Number(f.minInclusive)))
    out.min = Number(f.minInclusive);
  if (f?.maxInclusive !== undefined && !Number.isNaN(Number(f.maxInclusive)))
    out.max = Number(f.maxInclusive);
  return out;
}

/** ID/IDREF integrity (xs:ID, xs:IDREF, xs:IDREFS): checked by Xerces, not by libxml2. */
function attrIntegrity(d: SimpleDesc): string | undefined {
  if (d.base === 'xs:ID') return 'id';
  if (d.base === 'xs:IDREF') return 'idref';
  if (d.base === 'xs:IDREFS') return 'idrefs';
  if (d.base === 'list' && d.list?.base === 'xs:IDREF') return 'idrefs';
  return undefined;
}

const typeNames = [...types.keys()].sort();
const out: string[] = [];
const emit = (s: string): void => {
  out.push(s);
};

emit(`/* eslint-disable @typescript-eslint/no-generated-empty-object-type */
// GENERATED by packages/qti-model/scripts/generate.ts from imsqti_asiv3p0p1_v1p0.xsd. DO NOT EDIT.
// Contains names, types, enumerations, required flags and content models only.
// Regenerate: pnpm --filter @qti3-editor/qti-model generate

/** Schema the tables below were generated from. */
export const SCHEMA_SOURCE = 'imsqti_asiv3p0p1_v1p0.xsd';

export type AttributeKind =
  | 'string'
  | 'enum'
  | 'boolean'
  | 'integer'
  | 'number'
  | 'identifier'
  | 'uri'
  | 'list'
  | 'union';

/** One member type of a union, with what narrows it. */
export interface MemberInfo {
  readonly kind: AttributeKind;
  readonly values?: readonly string[];
  readonly pattern?: readonly string[];
  /** Spaces at the ends do not count (whiteSpace collapse), for a member kind that keeps them. */
  readonly collapse?: true;
}

export interface AttributeInfo {
  readonly required?: true;
  readonly kind: AttributeKind;
  /** Enumeration values, in XSD order. */
  readonly values?: readonly string[];
  /** Kind of the items of a list attribute. */
  readonly itemKind?: AttributeKind;
  /** Enumeration values of the items of a list attribute (e.g. \`aria-relevant\`). */
  readonly itemValues?: readonly string[];
  /** The member types of a union (e.g. \`xml:lang\`: a language or the empty string). */
  readonly members?: readonly MemberInfo[];
  /** Inclusive limits of a numeric attribute (\`minInclusive\`, \`maxInclusive\`, positiveInteger = 1, ...). */
  readonly min?: number;
  readonly max?: number;
  /** XSD patterns of the items of a list attribute: each item must match one of them. */
  readonly itemPattern?: readonly string[];
  /** XSD patterns of a string attribute: the value must match one of them (anchored). */
  readonly pattern?: readonly string[];
  /** xs:ID (unique in the file), xs:IDREF or xs:IDREFS (must match an ID in the file). */
  readonly integrity?: 'id' | 'idref' | 'idrefs';
  readonly default?: string;
  readonly fixed?: string;
}

/** An XSD complex type: only the attributes it declares itself; follow \`base\` for the rest. */
export interface ComplexTypeInfo {
  readonly base?: string;
  /** Mixed content: text is significant between the child elements. */
  readonly mixed: boolean;
  /** Content is simple text (simpleContent). */
  readonly text?: true;
  readonly attributes: Readonly<Record<string, AttributeInfo>>;
  /** Id in {@link PARTICLES} of the content model, absent for empty or text-only content. */
  readonly content?: string;
  /** The type accepts extension attributes (\`anyAttribute\`). */
  readonly anyAttribute?: true;
  /**
   * The wildcard is \`##other\`: only attributes of another namespace (prefixed) are accepted, an
   * unprefixed unknown attribute is not. Without it (\`##any\`) unprefixed ones pass the XSD.
   */
  readonly anyAttributeOther?: true;
}

/**
 * A content-model particle. Children refer to other particles by id.
 * \`null\` as maximum means unbounded. Elements from other namespaces carry that namespace as
 * fifth item.
 */
export type ParticleDef =
  | readonly ['el', name: string, min: number, max: number | null, namespace?: string]
  | readonly ['seq' | 'choice' | 'all', min: number, max: number | null, items: readonly string[]]
  | readonly ['any', namespace: string, processContents: string, min: number, max: number | null];
`);

// Attribute interfaces per complex type.
emit(
  '// ---- attribute interfaces (one per XSD complex type; derived types extend their base) ----\n',
);
for (const name of typeNames) {
  const rec = types.get(name);
  if (!rec) continue;
  const own = rec.resolved.attributes.filter((a) => a.declaredIn === name);
  const base =
    rec.resolved.base && types.has(rec.resolved.base)
      ? ` extends ${ifaceName(rec.resolved.base)}`
      : '';
  if (own.length === 0) {
    const parent =
      rec.resolved.base && types.has(rec.resolved.base)
        ? ifaceName(rec.resolved.base)
        : 'Record<never, never>';
    emit(`export type ${ifaceName(name)} = ${parent};\n`);
    continue;
  }
  emit(`export interface ${ifaceName(name)}${base} {`);
  for (const a of own)
    emit(`  ${a.use === 'prohibited' ? 'readonly ' : ''}${quote(a.name)}?: ${tsType(a.type)};`);
  emit('}\n');
}

// Element name -> attributes, required attributes and children.
const names = [...elementTypes.keys()].sort();
const attrsOf = (elName: string): AttrDecl[] => {
  const merged = new Map<string, AttrDecl>();
  for (const t of elementTypes.get(elName) ?? []) {
    for (const a of types.get(t)?.resolved.attributes ?? []) {
      const prev = merged.get(a.name);
      // Same name with several types: an attribute is required only if every type requires it.
      merged.set(
        a.name,
        prev
          ? {
              ...prev,
              use: prev.use === 'required' && a.use === 'required' ? 'required' : 'optional',
            }
          : a,
      );
    }
  }
  return [...merged.values()];
};
const typeAttributesExpr = (elName: string): string => {
  const ts = [...(elementTypes.get(elName) ?? [])].sort();
  if (ts.length === 0) return 'Record<never, never>';
  return ts.map(ifaceName).join(' & ');
};

emit(
  '/** QTI element name -> its attributes (as declared in the XSD; all optional when parsed). */',
);
emit('export interface QtiElementAttributes {');
for (const n of names) emit(`  ${quote(n)}: ${typeAttributesExpr(n)};`);
emit('}\n');

emit('/** QTI element name -> names of its required attributes. */');
emit('export interface QtiRequiredAttributeNames {');
for (const n of names) {
  // A simple-typed variant of the same name has no attributes, so nothing is required for all.
  const req =
    (simpleElements.get(n)?.size ?? 0) > 0
      ? []
      : attrsOf(n)
          .filter((a) => a.use === 'required')
          .map((a) => quote(a.name));
  emit(`  ${quote(n)}: ${req.length ? req.join(' | ') : 'never'};`);
}
emit('}\n');

// Child-name unions, interned per distinct set.
const childSets = new Map<string, string>();
const childSetDecls: string[] = [];
const elementChildren = new Map<string, string[]>();
for (const n of names) {
  const set = new Set<string>();
  for (const t of elementTypes.get(n) ?? []) {
    const c = types.get(t)?.resolved.content;
    if (c) childNames(c, set);
  }
  elementChildren.set(n, [...set].sort());
}
for (const list of elementChildren.values()) {
  const key = list.join('|');
  if (!childSets.has(key)) {
    const id = `ChildNames${String(childSets.size)}`;
    childSets.set(key, id);
    childSetDecls.push(`type ${id} = ${list.length ? list.map(quote).join(' | ') : 'never'};`);
  }
}
emit(childSetDecls.join('\n'));
emit('\n/** QTI element name -> names of the QTI elements its content model allows. */');
emit('export interface QtiElementChildNames {');
for (const n of names)
  emit(`  ${quote(n)}: ${childSets.get((elementChildren.get(n) ?? []).join('|')) ?? 'never'};`);
emit('}\n');

emit('export type QtiElementName = keyof QtiElementAttributes;\n');
const foreignContent = names.filter((n) =>
  [...(elementTypes.get(n) ?? [])].some((t) => {
    const c = types.get(t)?.resolved.content;
    return c ? hasForeign(c) : false;
  }),
);
emit(
  '/** Elements whose content model admits elements from other namespaces (MathML, SSML, XInclude, extensions). */',
);
emit(
  `export type QtiForeignContentElementName = ${foreignContent.length ? foreignContent.map(quote).join(' | ') : 'never'};\n`,
);
emit(
  `/** Global element declarations of the ASI schema (valid roots, plus the HTML elements). */\nexport const GLOBAL_ELEMENTS = ${JSON.stringify(roots)} as const;\n`,
);

// Runtime tables.
emit('/** XSD complex types by name. Anonymous types are named `<element>@anon`. */');
emit('export const COMPLEX_TYPES: Readonly<Record<string, ComplexTypeInfo>> = {');
for (const name of typeNames) {
  const r = types.get(name)?.resolved;
  if (!r) continue;
  const attrs: Record<string, unknown> = {};
  for (const a of r.attributes.filter((x) => x.declaredIn === name)) {
    const info: Record<string, unknown> = {};
    if (a.use === 'required') info.required = true;
    info.kind = attrKind(a.type);
    if (a.type.enum) info.values = a.type.enum;
    if (a.type.base === 'list' && a.type.list) {
      info.itemKind = attrKind(a.type.list);
      if (a.type.list.enum) info.itemValues = a.type.list.enum;
      if (a.type.list.pattern?.length) info.itemPattern = a.type.list.pattern;
    }
    if (a.type.base === 'union' && a.type.union)
      info.members = a.type.union.map((m) => ({
        kind: attrKind(m),
        ...(m.enum ? { values: m.enum } : {}),
        ...(m.pattern?.length ? { pattern: m.pattern } : {}),
        // xs:language has its pattern in XSD Part 2 §3.3.3, not in the schema.
        ...(m.base === 'xs:language' ? { pattern: [LANGUAGE_PATTERN], collapse: true } : {}),
      }));
    const limits = numericLimits(a.type);
    if (limits.min !== undefined) info.min = limits.min;
    if (limits.max !== undefined) info.max = limits.max;
    if (a.type.pattern?.length) info.pattern = a.type.pattern;
    const integrity = attrIntegrity(a.type);
    if (integrity) info.integrity = integrity;
    if (a.default !== undefined) info.default = a.default;
    if (a.fixed !== undefined) info.fixed = a.fixed;
    attrs[a.name] = info;
  }
  const t: Record<string, unknown> = {};
  if (r.base && types.has(r.base)) t.base = r.base;
  t.mixed = r.mixed;
  if (r.text) t.text = true;
  t.attributes = attrs;
  if (r.content) t.content = internParticle(r.content);
  if (r.wildcard) {
    t.anyAttribute = true;
    if ((r.wildcard as { namespace?: string }).namespace === '##other') t.anyAttributeOther = true;
  }
  emit(`  ${quote(name)}: ${JSON.stringify(t)},`);
}
emit('};\n');

emit('export interface ElementInfo {');
emit('  /** XSD complex types of this element; several when the same name has different types. */');
emit('  readonly types: readonly string[];');
emit('  /** Only simple-typed (text only, no attributes): `types` is empty. */');
emit('  readonly simple?: true;');
emit(
  '  /** Named XSD simple types of the same element name used in other parents (e.g. qti-file-href). */',
);
emit('  readonly simpleTypes?: readonly string[];');
emit('}\n');
emit('export const ELEMENTS: Readonly<Record<QtiElementName, ElementInfo>> = {');
for (const n of names) {
  const e: Record<string, unknown> = { types: [...(elementTypes.get(n) ?? [])].sort() };
  const simples = simpleElements.get(n);
  if (simples && (elementTypes.get(n)?.size ?? 0) === 0) e.simple = true;
  if (simples && simples.size > 0) e.simpleTypes = [...simples].sort();
  emit(`  ${quote(n)}: ${JSON.stringify(e)},`);
}
emit('};\n');

// Child types where the child's XSD type depends on the parent type (ambiguous names only).
const ambiguous = new Set(
  names.filter((n) => (elementTypes.get(n)?.size ?? 0) + (simpleElements.get(n)?.size ?? 0) > 1),
);
const childTypes: Record<string, Record<string, string>> = {};
function collectChildTypes(parent: string, p: XsdParticle): void {
  if (p.kind === 'element') {
    if (p.ns === QTI_NS && p.decl && ambiguous.has(p.name)) {
      const et = ss.elementType(p.decl);
      const tn = et.name ?? [...anonNodes].find(([, node]) => node === et.node)?.[0];
      if (tn) (childTypes[parent] ??= {})[p.name] = tn;
    }
  } else if (p.kind !== 'any') for (const i of p.items) collectChildTypes(parent, i);
}
for (const name of typeNames) {
  const c = types.get(name)?.resolved.content;
  if (c) collectChildTypes(name, c);
}
emit(
  "/** Parent complex type -> child element name -> the child's complex type, for ambiguous names. */",
);
emit(
  `export const CHILD_TYPES: Readonly<Record<string, Readonly<Record<string, string>>>> = ${JSON.stringify(childTypes)};\n`,
);

emit('/** Content-model particles by id, referenced from {@link COMPLEX_TYPES}. */');
emit('export const PARTICLES: Readonly<Record<string, ParticleDef>> = {');
for (const [id, def] of particleDefs) emit(`  ${id}: ${JSON.stringify(def)},`);
emit('};\n');

// Interactions: the 22 `qti-*-interaction` elements.
const interactions = names.filter((n) => /^qti-[a-z-]+-interaction$/.test(n));
emit(
  `/** The 22 QTI interaction elements. */\nexport const INTERACTION_ELEMENTS = ${JSON.stringify(interactions)} as const;\n`,
);
emit(
  `/** Elements declared with \`xs:anyType\` in the XSD (no content restrictions). */\nexport const ANY_TYPE_ELEMENTS = ${JSON.stringify([...anyTypeElements].sort())} as const;\n`,
);

// ---- write / check -----------------------------------------------------------------------------

const prettier = await import('prettier');
const config = (await prettier.resolveConfig(outFile)) ?? {};
const formatted = await prettier.format(out.join('\n'), { ...config, filepath: outFile });

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(outFile, 'utf8');
  } catch {
    /* missing */
  }
  if (current !== formatted) {
    console.error(
      'src/generated/schema.ts is stale: run `pnpm --filter @qti3-editor/qti-model generate`',
    );
    process.exit(1);
  }
  console.log('src/generated/schema.ts is up to date');
} else {
  writeFileSync(outFile, formatted);
  console.log(
    `wrote ${outFile}: ${String(names.length)} elements, ${String(typeNames.length)} types, ${String(particleDefs.length)} particles`,
  );
}
