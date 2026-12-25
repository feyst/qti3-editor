import {
  CHILD_TYPES,
  COMPLEX_TYPES,
  ELEMENTS,
  PARTICLES,
  childRanks,
  typeChain,
  type AttributeInfo,
  type ParticleDef,
} from '@qti3-editor/qti-model';

/**
 * Synthetic corpus: for every element of the ASI 3.0.1 XSD a minimal valid document that contains
 * it, derived from the XSD tables of the model (`ELEMENTS`, `COMPLEX_TYPES`, `PARTICLES`,
 * `CHILD_TYPES`). The official examples never use about a third of the elements, so their round
 * trip is not proven by the corpus; these documents prove it (see `synthetic.test.ts`).
 *
 * A document is the shortest path from a root element (a global QTI element) to the target, where
 * each element on the path gets its required attributes and its required children (the cheapest
 * branch of every required choice), in XSD order. Where the tables do not say enough (a pattern,
 * an IDREF to something outside the element, a value the Schematron of the XSD wants) the
 * {@link OVERRIDES} say what to write and cite the spec paragraph. Nothing is checked here: the
 * test validates with libxml2 and Xerces.
 */

export const ASI_NAMESPACE = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

/** The global QTI elements: documents can start with these. */
export const ROOT_ELEMENTS = [
  'qti-assessment-item',
  'qti-assessment-section',
  'qti-assessment-stimulus',
  'qti-assessment-test',
  'qti-outcome-declaration',
  'qti-outcome-processing',
  'qti-response-processing',
] as const;

/** An attribute value the tables cannot give, with the spec paragraph that says what it must be. */
export interface Override {
  readonly value: string;
  readonly specRef: string;
}

/**
 * Attribute values by `element@attribute` (or `@attribute` for every element). Each cites the
 * paragraph or the XSD fact behind it.
 */
export const OVERRIDES: Readonly<Record<string, Override>> = {
  // The XSD restricts these MIME types to RFC 2045 type/subtype (a pattern facet).
  'object@type': {
    value: 'text/plain',
    specRef: 'info§5.96.2#DataCharacteristic_Object.Attr_type',
  },
  'source@type': {
    value: 'text/plain',
    specRef: 'info§5.135.2#DataCharacteristic_Source.Attr_type',
  },
  // Where qti-file-href stands in a card it needs a MIME type, and the XSD pattern wants type/subtype.
  'qti-file-href@mime-type': {
    value: 'text/plain',
    specRef: 'info§7.15.1#DerivedCharacteristic_FileHrefCard.Attr_mime-type',
  },
  'qti-card@support': {
    value: 'spoken',
    specRef: 'info§5.26.1#DataCharacteristic_Card.Attr_support',
  },
  // A rubric block must say what its content is for: one of the three words (or an extension string).
  'qti-rubric-block@use': {
    value: 'instructions',
    specRef: 'info§5.120.1#DataCharacteristic_RubricBlock.Attr_use',
  },
  // Text content (key `#element`): the XSD gives these elements a fixed vocabulary or a number.
  '#qti-calculator-type': {
    value: 'basic',
    specRef: 'info§5.24.1#DataAttribute_Calculator_qti-calculator-type',
  },
  '#qti-major-increment': { value: '1', specRef: 'info§5.70#Data_IncrementSI' },
  '#qti-minor-increment': { value: '1', specRef: 'info§5.70#Data_IncrementSI' },
  'qti-stylesheet@type': {
    value: 'text/css',
    specRef: 'info§7.36.2#DerivedCharacteristic_StyleSheet.Attr_type',
  },
  // The rule of a protractor or ruler: the minimum length is a number (xs:integer in the XSD).
  '#qti-minimum-length': { value: '1', specRef: 'info§5.126#Data_Rule' },
  // Three numbers are a valid circle (centre x, centre y, radius); the XSD pattern wants numbers.
  '@coords': {
    value: '1,1,1',
    specRef: 'info§7.4.2#DerivedCharacteristic_AreaMapEntry.Attr_coords',
  },
};

export interface Spec {
  name: string;
  ns?: string;
  attrs: Array<[string, string]>;
  children: Spec[];
  text?: string;
  /** Type name, to find the children of the children. */
  type?: string;
}

/** Why an element could not be built. */
export interface Unbuilt {
  readonly element: string;
  readonly reason: string;
}

export interface SyntheticDocument {
  /** The element this document is for. */
  readonly element: string;
  /** Names from the root down to the element. */
  readonly path: readonly string[];
  /**
   * The XSD type of the element in this document when the name has several (`qti-content-body`
   * is seven types, by the context it stands in); absent for the one document per name.
   */
  readonly type?: string;
  readonly xml: string;
}

export interface SyntheticCorpus {
  readonly documents: readonly SyntheticDocument[];
  /** Elements the generator could not build, with the reason. A gap here must fail the test. */
  readonly unbuilt: readonly Unbuilt[];
}

const elementTypes = ELEMENTS as Readonly<
  Record<string, { types: readonly string[]; simple?: true } | undefined>
>;

/** The type of a child element in the context of a parent type (as the XSD does for local elements). */
function childTypeName(parentType: string | undefined, child: string): string | undefined {
  for (let cur = parentType; cur; cur = COMPLEX_TYPES[cur]?.base) {
    const hit = CHILD_TYPES[cur]?.[child];
    if (hit) return hit;
  }
  return elementTypes[child]?.types[0];
}

/** The content particle of a type: the nearest in the chain (it holds the whole model). */
function contentOf(typeName: string): string | undefined {
  for (const t of typeChain(typeName)) if (t.content !== undefined) return t.content;
  return undefined;
}

/** All attributes of a type, with those of its bases. */
export function attributesOf(typeName: string): Map<string, AttributeInfo> {
  const out = new Map<string, AttributeInfo>();
  for (const t of [...typeChain(typeName)].reverse())
    for (const [n, a] of Object.entries(t.attributes)) out.set(n, a);
  return out;
}

const textOnly = (typeName: string): boolean => typeChain(typeName).some((t) => t.text === true);

type Plan = { cost: number; children: Array<{ name: string; ns?: string }> };

/** A group that must occur `min` times: the same instance `min` times (binary operators). */
function repeated(min: number, one: Plan): Plan {
  if (min <= 1) return one;
  return { cost: one.cost * min, children: Array.from({ length: min }, () => one.children).flat() };
}

/** The cheapest instance of a particle: its required children and the size they cost. */
function plan(
  id: string,
  size: (parent: string | undefined, child: string) => number,
  parent: string | undefined,
  prefer?: string,
): Plan {
  const p: ParticleDef | undefined = PARTICLES[id];
  if (!p) return { cost: 0, children: [] };
  switch (p[0]) {
    case 'el': {
      if (p[2] === 0) return { cost: 0, children: [] };
      const each = size(parent, p[1]);
      const n = p[2];
      return {
        cost: each * n,
        children: Array.from({ length: n }, () => ({
          name: p[1],
          ...(p[4] ? { ns: p[4] } : {}),
        })),
      };
    }
    case 'any':
      return { cost: 0, children: [] };
    case 'seq':
    case 'all': {
      if (p[1] === 0) return { cost: 0, children: [] };
      const parts = p[3].map((c) => plan(c, size, parent, prefer));
      return repeated(p[1], {
        cost: parts.reduce((s, x) => s + x.cost, 0),
        children: parts.flatMap((x) => x.children),
      });
    }
    case 'choice': {
      if (p[1] === 0) return { cost: 0, children: [] };
      const branches = p[3].map((c) => plan(c, size, parent, prefer));
      // The branch that holds the element we are heading for wins, so it replaces (does not
      // join) the cheapest alternative: one expression in a pre-condition, not two.
      const at =
        prefer === undefined
          ? -1
          : p[3].findIndex((c) => possible(c).some((k) => k.name === prefer));
      const wanted = at >= 0 ? branches[at] : undefined;
      let best = wanted ?? branches[0] ?? { cost: 0, children: [] };
      if (!wanted) for (const b of branches) if (b.cost < best.cost) best = b;
      return repeated(p[1], { cost: best.cost, children: best.children });
    }
  }
}

/** Every element name a particle can contain, in any branch. */
function possible(
  id: string,
  out: Array<{ name: string; ns?: string }> = [],
): Array<{ name: string; ns?: string }> {
  const p: ParticleDef | undefined = PARTICLES[id];
  if (!p) return out;
  if (p[0] === 'el') out.push({ name: p[1], ...(p[4] ? { ns: p[4] } : {}) });
  else if (p[0] === 'seq' || p[0] === 'choice' || p[0] === 'all')
    for (const c of p[3]) possible(c, out);
  return out;
}

/** Minimal size of an element of each type (fixpoint: a required child cannot be cheaper than 1). */
function sizesOfTypes(): Map<string, number> {
  const sizes = new Map<string, number>();
  const sizeOf = (parent: string | undefined, child: string): number => {
    const t = childTypeName(parent, child);
    return t === undefined ? 1 : (sizes.get(t) ?? 1e6);
  };
  for (const t of Object.keys(COMPLEX_TYPES)) sizes.set(t, 1e6);
  for (let round = 0; round < 50; round++) {
    let changed = false;
    for (const t of Object.keys(COMPLEX_TYPES)) {
      const content = contentOf(t);
      const next = 1 + (content ? plan(content, sizeOf, t).cost : 0);
      const now = Math.min(sizes.get(t) ?? 1e6, next);
      if (now !== sizes.get(t)) {
        sizes.set(t, now);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return sizes;
}

const SIZES = sizesOfTypes();
const sizeOf = (parent: string | undefined, child: string): number => {
  const t = childTypeName(parent, child);
  return t === undefined ? 1 : (SIZES.get(t) ?? 1e6);
};

/** A value for an attribute of the given kind, from what the tables say. */
function valueFor(element: string, name: string, a: AttributeInfo, counter: { n: number }): string {
  const override = OVERRIDES[`${element}@${name}`] ?? OVERRIDES[`@${name}`];
  if (override) return override.value;
  const byKind = (kind: AttributeInfo['kind'], values?: readonly string[]): string => {
    switch (kind) {
      case 'enum':
        return values?.[0] ?? 'x';
      case 'boolean':
        return 'true';
      case 'integer':
        return String(a.min ?? (a.max !== undefined ? Math.min(1, a.max) : 1));
      case 'number':
        return String(a.min ?? (a.max !== undefined ? Math.min(1, a.max) : 1));
      case 'identifier':
        counter.n += 1;
        return `id${String(counter.n)}`;
      case 'uri':
        return 'file.xml';
      default:
        return 'x';
    }
  };
  if (a.kind === 'list') return byKind(a.itemKind ?? 'string', a.itemValues);
  if (a.kind === 'union') return a.members?.[0] === undefined ? 'en' : byKind(a.members[0].kind);
  return byKind(a.kind, a.values);
}

const textFor = (element: string): string => OVERRIDES[`#${element}`]?.value ?? 'x';

export interface Context {
  readonly counter: { n: number };
  readonly ids: Array<{ spec: Spec; name: string; value: string }>;
  readonly refs: Array<{ spec: Spec; name: string; many: boolean }>;
}

/** Builds an element with its required attributes and children; `forced` adds one child on the way. */
function build(
  name: string,
  type: string | undefined,
  ns: string | undefined,
  forced: Array<{ name: string; type: string | undefined }>,
  ctx: Context,
): Spec {
  const spec: Spec = {
    name,
    ...(ns ? { ns } : {}),
    attrs: [],
    children: [],
    ...(type ? { type } : {}),
  };
  if (!type) {
    if (elementTypes[name]?.simple) spec.text = textFor(name);
    return spec;
  }
  for (const [attr, info] of attributesOf(type)) {
    if (!info.required) continue;
    if (info.integrity === 'idref' || info.integrity === 'idrefs') {
      ctx.refs.push({ spec, name: attr, many: info.integrity === 'idrefs' });
      spec.attrs.push([attr, 'ref']);
      continue;
    }
    const value = valueFor(name, attr, info, ctx.counter);
    if (info.integrity === 'id') ctx.ids.push({ spec, name: attr, value });
    spec.attrs.push([attr, value]);
  }
  if (textOnly(type)) spec.text = textFor(name);
  const content = contentOf(type);
  const [next, ...rest] = forced;
  const wanted = content ? plan(content, sizeOf, type, next?.name).children : [];
  const kids = [...wanted];
  if (next && !kids.some((k) => k.name === next.name)) kids.push({ name: next.name });
  const ranks = childRanks(name);
  if (ranks)
    kids.sort(
      (a, b) =>
        (ranks.get(a.name) ?? Number.MAX_SAFE_INTEGER) -
        (ranks.get(b.name) ?? Number.MAX_SAFE_INTEGER),
    );
  let usedForced = false;
  for (const k of kids) {
    const childType = k.ns ? undefined : childTypeName(type, k.name);
    const isNext = next !== undefined && k.name === next.name && !usedForced;
    if (isNext) usedForced = true;
    spec.children.push(
      build(k.name, isNext ? (next.type ?? childType) : childType, k.ns, isNext ? rest : [], ctx),
    );
  }
  return spec;
}

/** The shortest path of (name, type) steps from a root to every element name. */
function paths(): Map<string, Array<{ name: string; type: string | undefined }>> {
  const found = new Map<string, Array<{ name: string; type: string | undefined }>>();
  const queue: Array<Array<{ name: string; type: string | undefined }>> = [];
  for (const r of ROOT_ELEMENTS) {
    const step = [{ name: r, type: elementTypes[r]?.types[0] }];
    found.set(r, step);
    queue.push(step);
  }
  while (queue.length > 0) {
    const path = queue.shift() as Array<{ name: string; type: string | undefined }>;
    const last = path[path.length - 1];
    const content = last?.type ? contentOf(last.type) : undefined;
    if (!last?.type || !content) continue;
    for (const c of possible(content)) {
      if (c.ns) continue;
      const t = childTypeName(last.type, c.name);
      const key = c.name;
      if (found.has(key)) continue;
      const step = [...path, { name: c.name, type: t }];
      found.set(key, step);
      queue.push(step);
    }
  }
  return found;
}

/**
 * The shortest path to every (element name, type) pair: the same element name has several XSD types
 * where the schema declares it locally in more than one context (`qti-content-body` in feedback,
 * in a rubric block, in a template block).
 */
function pathsByType(): Map<string, Array<{ name: string; type: string | undefined }>> {
  type Step = { name: string; type: string | undefined };
  const key = (s: Step): string => `${s.name}\u0000${s.type ?? ''}`;
  const found = new Map<string, Step[]>();
  const queue: Step[][] = [];
  for (const r of ROOT_ELEMENTS) {
    const step = [{ name: r, type: elementTypes[r]?.types[0] }];
    found.set(key(step[0] as Step), step);
    queue.push(step);
  }
  while (queue.length > 0) {
    const path = queue.shift() as Step[];
    const last = path[path.length - 1];
    const content = last?.type ? contentOf(last.type) : undefined;
    if (!last?.type || !content) continue;
    for (const c of possible(content)) {
      if (c.ns) continue;
      const step = { name: c.name, type: childTypeName(last.type, c.name) };
      if (found.has(key(step))) continue;
      const next = [...path, step];
      found.set(key(step), next);
      queue.push(next);
    }
  }
  return found;
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function render(spec: Spec, root: boolean, nsOfParent?: string): string {
  const ns = spec.ns ?? nsOfParent ?? ASI_NAMESPACE;
  const own = root || spec.ns ? ` xmlns="${esc(ns)}"` : '';
  const attrs = spec.attrs.map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  const inner = (spec.text ?? '') + spec.children.map((c) => render(c, false, ns)).join('');
  return inner === ''
    ? `<${spec.name}${own}${attrs}/>`
    : `<${spec.name}${own}${attrs}>${inner}</${spec.name}>`;
}

/** One document for a path; `unbuilt` gets the elements whose IDREF has nothing to point at. */
function documentFor(
  element: string,
  path: ReadonlyArray<{ name: string; type: string | undefined }>,
  type: string | undefined,
  unbuilt: Unbuilt[],
  decorate?: (target: Spec, ctx: Context, root: Spec) => void,
  attrsOut?: Array<[string, string]>,
): SyntheticDocument | undefined {
  const ctx: Context = { counter: { n: 0 }, ids: [], refs: [] };
  const [first, ...rest] = path;
  if (!first) return undefined;
  const root = build(first.name, first.type, undefined, [...rest], ctx);
  let target = root;
  for (const step of rest) target = target.children.find((c) => c.name === step.name) ?? target;
  decorate?.(target, ctx, root);
  // An IDREF points at an ID of the same file: the element's own `id` if it has one.
  let ok = true;
  for (const r of ctx.refs) {
    const own = r.spec.type ? attributesOf(r.spec.type).get('id') : undefined;
    const target = ctx.ids[0];
    if (target)
      r.spec.attrs = r.spec.attrs.map(([k, v]) => (k === r.name ? [k, target.value] : [k, v]));
    else if (own?.integrity === 'id') {
      r.spec.attrs = r.spec.attrs.map(([k, v]) => (k === r.name ? [k, 'target'] : [k, v]));
      r.spec.attrs.push(['id', 'target']);
      ctx.ids.push({ spec: r.spec, name: 'id', value: 'target' });
    } else {
      unbuilt.push({
        element: type ? `${element} (${type})` : element,
        reason: `IDREF "${r.name}" has no ID to point at`,
      });
      ok = false;
    }
  }
  if (!ok) return undefined;
  if (attrsOut) attrsOut.push(...target.attrs);
  return {
    element,
    path: path.map((s) => s.name),
    ...(type ? { type } : {}),
    xml: render(root, true),
  };
}

/**
 * Builds the synthetic documents for every element of the XSD: one per element name, and one more
 * for every further XSD type of a name that has several (same element, other context).
 */
export function buildSyntheticCorpus(): SyntheticCorpus {
  const reach = paths();
  const byType = pathsByType();
  const documents: SyntheticDocument[] = [];
  const unbuilt: Unbuilt[] = [];
  for (const element of Object.keys(ELEMENTS)) {
    const path = reach.get(element);
    if (!path) {
      unbuilt.push({ element, reason: 'no path from a root element in the content models' });
      continue;
    }
    const doc = documentFor(element, path, undefined, unbuilt);
    if (doc) documents.push(doc);
    const reached = path[path.length - 1]?.type;
    for (const type of elementTypes[element]?.types ?? []) {
      if (type === reached || (elementTypes[element]?.types.length ?? 0) < 2) continue;
      const variant = byType.get(`${element}\u0000${type}`);
      if (!variant) {
        unbuilt.push({
          element: `${element} (${type})`,
          reason: 'no path from a root element reaches this type',
        });
        continue;
      }
      const extra = documentFor(element, variant, type, unbuilt);
      if (extra) documents.push(extra);
    }
  }
  return { documents, unbuilt };
}

/** An attribute to put on the element of a synthetic document. */
export interface ExtraAttribute {
  readonly name: string;
  readonly value: string;
  /** `id`: an xs:ID of the file, `idref`: points at one. */
  readonly integrity?: 'id' | 'idref' | 'idrefs';
}

export interface DocumentWithAttributes {
  readonly document: SyntheticDocument;
  /** The attributes on the element in the end (the required ones the generator wrote, and `extra`). */
  readonly attributes: ReadonlyArray<readonly [string, string]>;
}

let reachCache: ReturnType<typeof paths> | undefined;
let byTypeCache: ReturnType<typeof pathsByType> | undefined;

/** The type the generator reaches for an element name by default (the one of the shortest path). */
export function reachedType(element: string): string | undefined {
  reachCache ??= paths();
  return reachCache.get(element)?.at(-1)?.type;
}

/**
 * The synthetic document of an element (of one of its XSD types, when the name has several) with
 * extra attributes on that element. An attribute the generator already wrote (a required one) keeps
 * its value; an IDREF(S) attribute points at an ID of the file. `undefined` when the element
 * cannot be reached from a root or has no ID for an IDREF to point at.
 */
export function syntheticDocumentWith(
  element: string,
  type: string | undefined,
  extra: readonly ExtraAttribute[],
): DocumentWithAttributes | undefined {
  reachCache ??= paths();
  byTypeCache ??= pathsByType();
  const reached = reachedType(element);
  const useDefault = type === undefined || type === reached;
  const path = useDefault ? reachCache.get(element) : byTypeCache.get(`${element}\u0000${type}`);
  if (!path) return undefined;
  const wantsId = extra.some((a) => a.integrity === 'idref' || a.integrity === 'idrefs');
  const build = (
    steps: ReadonlyArray<{ name: string; type: string | undefined }>,
    withId: boolean,
  ): DocumentWithAttributes | undefined => {
    const attributes: Array<[string, string]> = [];
    const doc = documentFor(
      element,
      steps,
      useDefault ? undefined : type,
      [],
      (target, ctx, root) => {
        for (const a of extra) {
          if (target.attrs.some(([k]) => k === a.name)) continue;
          if (a.integrity === 'idref' || a.integrity === 'idrefs') {
            ctx.refs.push({ spec: target, name: a.name, many: a.integrity === 'idrefs' });
            target.attrs.push([a.name, 'ref']);
            continue;
          }
          target.attrs.push([a.name, a.value]);
          if (a.integrity === 'id') ctx.ids.push({ spec: target, name: a.name, value: a.value });
        }
        // An IDREF of an element that has no ID around it (a root element): the item that holds it has a
        // body with a paragraph that carries one, `<qti-item-body><p id="ext">x</p></qti-item-body>`.
        if (withId) {
          const p: Spec = { name: 'p', attrs: [['id', 'ext']], children: [], text: 'x' };
          root.children.push({ name: 'qti-item-body', attrs: [], children: [p] });
          ctx.ids.push({ spec: p, name: 'id', value: 'ext' });
        }
      },
      attributes,
    );
    return doc ? { document: doc, attributes } : undefined;
  };
  const direct = build(path, false);
  if (direct || !wantsId || path[0]?.name === 'qti-assessment-item') return direct;
  // Held by an item instead, when the element is a child of it (an outcome declaration is).
  const item = reachCache.get('qti-assessment-item');
  const step = path[path.length - 1];
  return item && step ? build([...item, step], true) : undefined;
}
