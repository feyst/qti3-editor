/**
 * Random QTI documents for the round-trip property: trees that follow the content models and
 * attribute types of the XSD (`generated/schema.ts`), with text that is hard on an XML writer.
 * A small own generator (no fast-check in the repository); the same seed gives the same documents.
 */
import {
  ELEMENTS,
  CHILD_TYPES,
  COMPLEX_TYPES,
  PARTICLES,
  type AttributeInfo,
  type MemberInfo,
  type ParticleDef,
} from '../../src/generated/schema';
import { typeChain } from '../../src/schema-info';
import { QTI_ASI_NAMESPACE, XSI_NAMESPACE } from '../../src/namespaces';
import { createElement, createItem } from '../../src/build';
import { createTest } from '../../src/test-document';
import { rpTemplateUri, STANDARD_RP_TEMPLATES } from '../../src/rp/templates';
import type { XmlDocument, XmlElement, XmlNode } from '../../src/xml/nodes';

const MATHML = 'http://www.w3.org/1998/Math/MathML';
const XINCLUDE = 'http://www.w3.org/2001/XInclude';

/** Characters a writer can get wrong: markup, quotes, white space, non-BMP and separators. */
const PIECES = [
  'a',
  'Vraag',
  ' ',
  '  ',
  '\n',
  '\t',
  '\r',
  '\r\n',
  '&',
  '<',
  '>',
  '"',
  "'",
  ']]>',
  '&amp;',
  '&#13;',
  '<!--',
  '?>',
  'é',
  'e\u0301',
  '\u00a0',
  '\u2028',
  '\u0085',
  '\ufeff',
  '\u{1f600}',
  '\u{1d465}',
  'ع',
  '中',
];

/** Candidate values for attributes with an XSD pattern or a plain string. */
const WORDS = [
  'a',
  'A_1',
  'x-1',
  '1',
  '0.5',
  'nl',
  'en-GB',
  'ext:extra',
  'text/css',
  'image/png',
  '1 2',
  '{T}',
  'PT1H',
  '#000',
  '1,2,3,4',
  '10,10,5',
];

export type Random = () => number;

interface Context {
  readonly random: Random;
  ids: number;
  /** The values of ID attributes, and the attributes that have to name one. */
  readonly defined: string[];
  readonly references: { el: XmlElement; name: string; list: boolean }[];
  /** Elements that may still be made, so a document stays small. */
  budget: number;
  /** Names that an optional part is taken for. */
  readonly force: ReadonlySet<string>;
}

const int = (r: Random, min: number, max: number): number =>
  min + Math.floor(r() * (max - min + 1));
const pick = <T>(r: Random, list: readonly T[]): T => list[int(r, 0, list.length - 1)] as T;

export function randomText(r: Random, max = 6): string {
  let s = '';
  for (let i = int(r, 1, max); i > 0; i -= 1) s += pick(r, PIECES);
  return s;
}

const typeOf = (parentType: string, name: string): string | undefined =>
  typeChainNames(parentType)
    .map((t) => CHILD_TYPES[t]?.[name])
    .find((t) => t !== undefined) ??
  (ELEMENTS as Record<string, { types: readonly string[] } | undefined>)[name]?.types[0];

const typeChainNames = (type: string): string[] => {
  const out: string[] = [];
  for (let cur: string | undefined = type; cur; cur = COMPLEX_TYPES[cur]?.base) out.push(cur);
  return out;
};

/** The content model of a type: the nearest one, which holds that of its base types. */
const contentsOf = (type: string): string[] => {
  const content = typeChain(type).find((t) => t.content !== undefined)?.content;
  return content === undefined ? [] : [content];
};

// ---- how deep a type at least is, so that the generation ends --------------------------------

const depths = new Map<string, number>();

function particleDepth(id: string, type: string, seen: ReadonlySet<string>): number {
  const p = PARTICLES[id] as ParticleDef;
  if (p[0] === 'any') return p[3] === 0 ? 0 : 1;
  if (p[0] === 'el') {
    if (p[2] === 0) return 0;
    if (p[4] !== undefined) return 1;
    return 1 + typeDepth(typeOf(type, p[1]), seen);
  }
  const [kind, min, , items] = p;
  if (min === 0 || items.length === 0) return 0;
  const all = items.map((i) => particleDepth(i, type, seen));
  return kind === 'choice' ? Math.min(...all) : Math.max(...all);
}

function typeDepth(type: string | undefined, seen: ReadonlySet<string> = new Set()): number {
  if (type === undefined) return 0;
  const known = depths.get(type);
  if (known !== undefined) return known;
  if (seen.has(type)) return 100;
  const inner = new Set([...seen, type]);
  const depth = Math.max(0, ...contentsOf(type).map((c) => particleDepth(c, type, inner)));
  if (depth < 100) depths.set(type, depth);
  return depth;
}

/** Whether a particle can produce one of the forced names directly. */
function holdsForced(ctx: Context, id: string): boolean {
  const p = PARTICLES[id] as ParticleDef;
  if (p[0] === 'any') return false;
  if (p[0] === 'el') return ctx.force.has(p[1]);
  return p[3].some((i) => holdsForced(ctx, i));
}

// ---- attribute values ------------------------------------------------------------------------

function numberIn(r: Random, info: { min?: number; max?: number }, whole: boolean): string {
  const min = info.min ?? (info.max !== undefined ? info.max - 20 : -5);
  const max = info.max ?? min + 20;
  if (whole) return String(int(r, Math.ceil(min), Math.floor(max)));
  return String(min + Math.round(r() * (max - min) * 4) / 4);
}

/** XSD's `\i`, `\c` and class subtraction are no JavaScript: such a pattern is read as a name. */
function matches(pattern: string, value: string): boolean {
  if (pattern.includes('IsBasicLatin')) return /^[a-z]+\/[a-z]+$/.test(value);
  try {
    return new RegExp(`^(?:${pattern})$`, 'u').test(value);
  } catch {
    return (
      /^\{?[A-Za-z_][\w.-]*\}?$/.test(value) && value.startsWith('{') === pattern.startsWith('\\{')
    );
  }
}

function value(ctx: Context, info: AttributeInfo | MemberInfo): string | undefined {
  const r = ctx.random;
  const a = info as AttributeInfo;
  const fits = (v: string): boolean =>
    a.pattern === undefined || a.pattern.some((p) => matches(p, v));
  switch (info.kind) {
    case 'enum':
      return pick(r, info.values ?? ['']);
    case 'boolean':
      return pick(r, ['true', 'false']);
    case 'integer':
      return numberIn(r, a, true);
    case 'number':
      return numberIn(r, a, false);
    case 'identifier':
      return `ID${String((ctx.ids += 1))}`;
    case 'uri':
      return pick(r, ['a.png', 'sub/b%20c.xml', 'https://example.org/x?a=1&b=2#c', 'é.svg']);
    case 'union':
      return value(ctx, pick(r, a.members ?? [{ kind: 'string' }]));
    case 'list': {
      const items = Array.from({ length: int(r, 1, 3) }, () =>
        a.itemValues
          ? pick(r, a.itemValues)
          : value(ctx, {
              kind: a.itemKind ?? 'string',
              ...(a.itemPattern && { pattern: a.itemPattern }),
            }),
      );
      return items.every((v) => v !== undefined) ? items.join(' ') : undefined;
    }
    default: {
      if (a.pattern !== undefined) {
        const found = WORDS.filter(fits);
        return found.length ? pick(r, found) : undefined;
      }
      return randomText(r);
    }
  }
}

function attributesOf(ctx: Context, type: string, el: XmlElement): void {
  const out = el.attributes as Record<string, string>;
  const chain = typeChain(type);
  for (const t of chain)
    for (const [name, info] of Object.entries(t.attributes)) {
      if (name in out) continue;
      if (!info.required && ctx.random() > 0.3) continue;
      const v = info.fixed ?? value(ctx, info);
      if (v === undefined) continue;
      out[name] = v;
      if (info.integrity === 'id') ctx.defined.push(v);
      else if (info.integrity !== undefined)
        ctx.references.push({ el, name, list: info.integrity === 'idrefs' });
    }
  const wildcard = chain.some((t) => t.anyAttribute && !t.anyAttributeOther);
  if (wildcard && ctx.random() < 0.1) out['data-x'] = randomText(ctx.random);
}

// ---- elements --------------------------------------------------------------------------------

function element(name: string, attributes: Record<string, string> = {}): XmlElement {
  return {
    kind: 'element',
    name,
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes,
    children: [],
  };
}

/** The attributes SSML 1.1 requires of its elements. */
const SSML_REQUIRED: Readonly<Record<string, Record<string, string>>> = {
  speak: { version: '1.1', 'xml:lang': 'nl' },
  phoneme: { ph: 'ˈbɔm "a" & <b>' },
  mark: { name: 'hier' },
  'say-as': { 'interpret-as': 'date' },
  sub: { alias: 'onder andere' },
};

function foreign(ctx: Context, name: string, ns: string): XmlElement {
  if (ns !== MATHML && ns !== XINCLUDE)
    return {
      ...element(name),
      prefix: 'ssml',
      ns,
      namespaces: { ssml: ns },
      attributes: { ...SSML_REQUIRED[name] },
      // `break` and `mark` stand empty.
      children:
        name === 'break' || name === 'mark'
          ? []
          : [{ kind: 'text', value: randomText(ctx.random) }],
    };
  if (ns === XINCLUDE)
    return {
      ...element(name, { href: 'part.xml' }),
      prefix: 'xi',
      ns,
      namespaces: { xi: XINCLUDE },
    };
  const mi: XmlElement = {
    ...element('mi', { mathvariant: 'normal' }),
    prefix: 'm',
    ns: MATHML,
    children: [{ kind: 'text', value: randomText(ctx.random) }],
  };
  return { ...element(name), prefix: 'm', ns: MATHML, namespaces: { m: MATHML }, children: [mi] };
}

function misc(ctx: Context): XmlNode {
  return ctx.random() < 0.5
    ? { kind: 'comment', value: ' note <&> "x" ' }
    : { kind: 'pi', target: 'qti-editor', data: 'keep="<&>"' };
}

function expand(ctx: Context, id: string, type: string, out: XmlNode[], depth: number): void {
  const r = ctx.random;
  const p = PARTICLES[id] as ParticleDef;
  const [min, max] = p[0] === 'any' ? [p[3], p[4]] : p[0] === 'el' ? [p[2], p[3]] : [p[1], p[2]];
  const forced = holdsForced(ctx, id);
  let times = Math.max(min, forced ? 1 : 0);
  const room = ctx.budget > 0 && depth < 7;
  if (room && times === 0 && r() < (depth < 3 ? 0.4 : 0.2)) times = 1;
  if (room && times > 0 && (max === null || max > times) && r() < 0.3) times += int(r, 1, 2);
  if (max !== null) times = Math.min(times, max);
  for (let n = 0; n < times; n += 1) {
    if (p[0] === 'any') {
      if (p[1] !== '##local') out.push(foreign(ctx, 'math', MATHML));
    } else if (p[0] === 'el') {
      const [, name, , , ns] = p;
      if (ns !== undefined) {
        // XInclude is only asked for where it is required; a wrong include is no valid document.
        if (ns === XINCLUDE && min === 0) continue;
        out.push(foreign(ctx, name, ns));
      } else {
        const child = typeOf(type, name);
        if (n >= min && min === 0 && !forced && depth + typeDepth(child) > 9) continue;
        out.push(build(ctx, name, child, depth + 1));
      }
    } else if (p[0] === 'choice') {
      const items = p[3];
      const wanted = items.filter((i) => holdsForced(ctx, i));
      const shallow = items.filter((i) => depth + particleDepth(i, type, new Set()) <= 8);
      const from = wanted.length
        ? wanted
        : room && shallow.length
          ? shallow
          : [
              items.reduce((a, b) =>
                particleDepth(b, type, new Set()) < particleDepth(a, type, new Set()) ? b : a,
              ),
            ];
      expand(ctx, pick(r, from), type, out, depth);
    } else {
      const items = p[0] === 'all' ? [...p[3]].sort(() => r() - 0.5) : p[3];
      for (const i of items) expand(ctx, i, type, out, depth);
    }
  }
}

/** Text of an element with simple content, by its type. */
function simpleText(ctx: Context, name: string): string {
  const simple = (ELEMENTS as Record<string, { simpleTypes?: readonly string[] } | undefined>)[name]
    ?.simpleTypes;
  if (simple?.some((t) => /integer|decimal|double|float/i.test(t)))
    return String(int(ctx.random, 1, 90));
  if (name === 'qti-minimum-length') return String(int(ctx.random, 1, 90));
  if (name === 'qti-calculator-type') return pick(ctx.random, ['basic', 'scientific']);
  return randomText(ctx.random);
}

function build(ctx: Context, name: string, type: string | undefined, depth: number): XmlElement {
  ctx.budget -= 1;
  const el = element(name);
  if (type !== undefined) attributesOf(ctx, type, el);
  const chain = type === undefined ? [] : typeChain(type);
  const typedText = chain.some((t) => t.text);
  const mixed = chain.some((t) => t.mixed);
  if (type === undefined || typedText) {
    const t = type ?? '';
    const text = /(SI|US)(Linear)?ValueDType/.test(t)
      ? numberIn(ctx.random, { min: 0 }, false)
      : /Href/.test(t)
        ? 'card.png'
        : simpleText(ctx, name);
    el.children.push(
      ctx.random() < 0.2 && !text.includes(']]>')
        ? { kind: 'text', value: text, cdata: true }
        : { kind: 'text', value: text },
    );
    return el;
  }
  const inner: XmlNode[] = [];
  for (const c of contentsOf(type)) expand(ctx, c, type, inner, depth);
  for (const node of inner) {
    if (ctx.random() < 0.04) el.children.push(misc(ctx));
    if (mixed && ctx.random() < 0.4)
      el.children.push({ kind: 'text', value: randomText(ctx.random) });
    el.children.push(node);
  }
  if (mixed && ctx.random() < 0.6) {
    const text = randomText(ctx.random);
    const last = el.children[el.children.length - 1];
    if (last?.kind !== 'text')
      el.children.push(
        ctx.random() < 0.1 && !text.includes(']]>')
          ? { kind: 'text', value: text, cdata: true }
          : { kind: 'text', value: text },
      );
  }
  return el;
}

/** IDREF attributes have to name an ID of the file: give each one that exists, or take it off. */
function bindReferences(ctx: Context): void {
  for (const { el, name, list } of ctx.references) {
    if (ctx.defined.length === 0) Reflect.deleteProperty(el.attributes, name);
    else {
      const count = list ? int(ctx.random, 1, 3) : 1;
      el.attributes[name] = Array.from({ length: count }, () => pick(ctx.random, ctx.defined)).join(
        ' ',
      );
    }
  }
}

function context(random: Random, force: readonly string[]): Context {
  return { random, ids: 0, defined: [], references: [], budget: 120, force: new Set(force) };
}

/** Schema types of the children of a root, so the document itself comes from the model builders. */
function fill(ctx: Context, doc: XmlDocument, type: string): XmlDocument {
  const inner: XmlNode[] = [];
  for (const c of contentsOf(type)) expand(ctx, c, type, inner, 0);
  doc.root.children = inner;
  Object.assign(doc.root.namespaces, { xsi: XSI_NAMESPACE });
  return doc;
}

const INLINE = new Set([
  'qti-end-attempt-interaction',
  'qti-inline-choice-interaction',
  'qti-text-entry-interaction',
]);

/**
 * An item with `interaction` in its body. `round` says which of the optional parts it surely has:
 * every second one a standard response-processing template, else own rules.
 */
export function randomItem(random: Random, interaction: string, round: number): XmlDocument {
  const ctx = context(random, [
    'qti-response-declaration',
    'qti-outcome-declaration',
    'qti-template-declaration',
    'qti-template-processing',
    'qti-item-body',
    'qti-response-processing',
    'qti-modal-feedback',
    round % 2 ? 'qti-catalog-info' : 'qti-feedback-block',
    'qti-catalog',
    'qti-card',
  ]);
  const doc = createItem({ identifier: `item-${String(round)}`, title: randomText(random) });
  fill(ctx, doc, 'AssessmentItemDType');
  const body = doc.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
  ) as XmlElement;
  ctx.budget = 60;
  // The position object interaction only stands on a stage.
  if (interaction === 'qti-position-object-interaction') {
    body.children.push(
      build(
        ctx,
        'qti-position-object-stage',
        typeOf('ItemBodyDType', 'qti-position-object-stage'),
        2,
      ),
    );
  } else {
    const made = build(ctx, interaction, typeOf('DivDType', interaction), 2);
    const holder = createElement('div', {}, []) as unknown as XmlElement;
    if (INLINE.has(interaction)) {
      const p = element('p');
      p.children = [{ kind: 'text', value: randomText(random) }, made];
      holder.children = [p];
    } else holder.children = [made];
    body.children.push(holder);
  }
  const processing = doc.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-processing',
  );
  if (processing && round % 2 === 0) {
    processing.attributes = {
      template: rpTemplateUri(
        STANDARD_RP_TEMPLATES[(round / 2) % STANDARD_RP_TEMPLATES.length] as string,
      ),
    };
    processing.children = [];
  }
  bindReferences(ctx);
  return doc;
}

export function randomTest(random: Random, round: number): XmlDocument {
  const ctx = context(random, [
    'qti-outcome-declaration',
    'qti-test-part',
    'qti-assessment-section',
    'qti-assessment-item-ref',
    'qti-outcome-processing',
    'qti-test-feedback',
    'qti-branch-rule',
    'qti-pre-condition',
  ]);
  ctx.budget = 150;
  const doc = createTest({ identifier: `test-${String(round)}`, title: randomText(random) });
  fill(ctx, doc, 'AssessmentTestDType');
  bindReferences(ctx);
  return doc;
}
