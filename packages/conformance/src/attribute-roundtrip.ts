import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ELEMENTS,
  parseDocument,
  serializeXml,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { canonicalXml } from './canonical';
import { cpDocumentWith, cpElementReachable } from './cp-synthetic';
import { COVERAGE_DIR, skipWithoutSpec } from './paths';
import { mapLimit } from './pool';
import { specTest, specTitle } from './spec-test';
import {
  OVERRIDES,
  attributesOf,
  reachedType,
  syntheticDocumentWith,
  type ExtraAttribute,
} from './synthetic';
import { validateQtiAll, type ValidationResult } from './validator';

/**
 * Attribute round trip, generated from the XSD (06-teststrategie, layer 2): one case per attribute
 * row of the coverage matrix (the case id is the matrix row id). For every case the attribute is put,
 * with a valid value taken from the XSD type of the row, on the element of a synthetic document
 * (synthetic.ts). The document must then
 *   1. be valid against the ASI 3.0.1 XSD (libxml2): the generated value is a legal one;
 *   2. keep the attribute, with the same value, on that element after parse and serialize;
 *   3. stay canonically equal (C14N of the independent libxml2) to what went in, and serialize
 *      to the same text a second time.
 * All attributes of an element (of one XSD type) go into one document; a document that is not valid
 * is taken apart, one attribute per document, to say which attribute is to blame.
 *
 * Case discovery is static and cheap (the coverage scan calls `attributeRoundTripCases(...)`), the
 * checks run in `runAttributeRoundTrip`. A case that cannot be generated is `skip` with the reason;
 * it is listed in the test names and never counts as coverage.
 */

/**
 * The readers and writers other than the model's that the round trip runs through. The key goes into the id
 * of the test (`packages/conformance/attribute-roundtrip@<via>#<row id>`), so the matrix can show them apart;
 * `roots` are the root elements such a reader opens, which the coverage scan reads without running anything.
 */
export const ROUND_TRIP_VIAS = {
  'editor-save': {
    name: 'the item save of the editor',
    roots: ['qti-assessment-item'],
    attributesOnly: true,
  },
  'editor-outline': {
    name: 'the test outline save of the editor',
    roots: ['qti-assessment-test', 'qti-assessment-section'],
    attributesOnly: true,
  },
  'editor-save-processing': {
    name: 'the item save of the editor, with a declaration or response processing in an item',
    roots: ['qti-outcome-declaration', 'qti-response-processing'],
    attributesOnly: true,
  },
  'editor-outline-processing': {
    name: 'the test outline save of the editor, with outcome processing in a test',
    roots: ['qti-outcome-processing'],
    attributesOnly: true,
  },
  'editor-stimulus': {
    name: 'the save of a shared text in the editor',
    roots: ['qti-assessment-stimulus'],
    attributesOnly: true,
  },
  'editor-package': {
    name: 'the package controller of the editor (open, save)',
    roots: ['manifest'],
    attributesOnly: true,
  },
  'manifest-writer': {
    name: 'the manifest writer of the model',
    roots: ['manifest'],
    attributesOnly: true,
  },
} as const;
export type RoundTripVia = keyof typeof ROUND_TRIP_VIAS;

/** A matrix area (category), the name of a file in spec/coverage. */
export type Area = string;

export interface AttributeRoundTripCase {
  /** The matrix row id, e.g. `asi-3.0.1:qti-choice-interaction/@shuffle`. */
  readonly id: string;
  readonly area: Area;
  readonly specRef: string;
  /** Element name (local name of the row's element). */
  readonly element: string;
  /** The schema the row belongs to: `asi-3.0.1` or `cp-3.0.1`. */
  readonly schema: string;
  /** Root element of the synthetic document of the case (`qti-assessment-item`, `manifest`); absent for a skipped case. */
  readonly root?: string;
  /** For a content packaging row: the key of the element in the matrix (`lom:title`), else absent. */
  readonly elementKey?: string;
  /** XSD type of the element when the row names one (`element[Type]/@attribute`). */
  readonly type: string | undefined;
  /** Attribute name as written (`xml:lang`, `data-qti-roundtrip` for a `data-*` row). */
  readonly attribute: string;
  /** The value that goes into the document. */
  readonly value: string | undefined;
  readonly integrity: ExtraAttribute['integrity'];
  /** Why no document is generated for this row. */
  readonly skip: string | undefined;
  /** Every value the XSD type allows when that is a short list (enumeration, boolean, items of a list), else absent. */
  readonly values?: readonly string[];
  /** Namespace declarations the attribute needs on the element (prefix to URI). */
  readonly namespaces?: Readonly<Record<string, string>>;
}

interface MatrixAttributeRow {
  readonly id: string;
  readonly kind: string;
  readonly category: string;
  readonly schema: string;
  readonly xsdPath: string;
  readonly element?: string;
  readonly attribute?: string;
  readonly type?: XsdType | null;
  readonly default?: string | null;
  readonly declaredIn?: string | null;
  readonly required?: boolean;
  readonly specRef?: string | null;
}

interface XsdType {
  readonly base: string;
  readonly enum?: readonly string[];
  readonly memberTypes?: readonly XsdType[];
  readonly itemType?: XsdType;
  readonly facets?: Readonly<Record<string, string>>;
  readonly pattern?: readonly string[];
}

/** Types whose `##other` attribute wildcard is strict in the XSD (all others of the matrix are lax), with an attribute of the xml namespace that it takes. */
const STRICT_WILDCARD: Readonly<Record<string, { attribute: string; value: string }>> = {
  OrderingDType: { attribute: 'xml:lang', value: 'nl' },
  SelectionDType: { attribute: 'xml:base', value: 'sub/' },
};
const FOREIGN_PREFIX = 'rt';
const FOREIGN_NAMESPACE = 'urn:qti3-editor:attribute-round-trip';

/** Ways a value can still fail to be a legal one although the type says it is. */
const SAMPLE_STRINGS = ['1,1,1', '10%', 'text/plain', 'en', 'x'] as const;

const asArray = <T>(v: T | readonly T[] | undefined): readonly T[] =>
  v === undefined ? [] : Array.isArray(v) ? (v as readonly T[]) : [v as T];

/** Does an XSD pattern match a whole string? Patterns JavaScript cannot read (block escapes, subtraction) do not. */
function matches(pattern: string, s: string): boolean {
  try {
    // The one XSD-only construct the schema uses: a block escape with a subtracted class (MIME types).
    const js = pattern.replace(
      /\[\\p\{IsBasicLatin\}-\[(.*?)\]\]/g,
      (_m, excluded: string) => `(?:(?![${excluded}])[\\x00-\\x7f])`,
    );
    return new RegExp(`^(?:${js})$`).test(s);
  } catch {
    return false;
  }
}

/** All values of an enumerated type, a boolean, or the items of a list of an enumeration. */
function allValuesOf(t: XsdType): readonly string[] | undefined {
  if (t.base === 'xs:boolean') return ['true', 'false'];
  if (t.base === 'xs:string' && t.enum) return t.enum;
  if (t.base === 'list' && t.itemType?.enum) return t.itemType.enum;
  return undefined;
}

/** A legal value for an XSD type, different from the default when there is a choice. */
function valueOf(
  t: XsdType,
  attribute: string,
  dflt: string | null | undefined,
): { value: string; integrity?: ExtraAttribute['integrity'] } | string {
  const pick = (list: readonly string[]): string =>
    (list.length > 1 && list[0] === dflt ? list[1] : list[list.length - 1]) ?? 'x';
  const local = attribute.replace(/[^\w-]/g, '-');
  switch (t.base) {
    case 'xs:string':
    case 'xs:normalizedString': {
      if (t.enum) return { value: pick(t.enum) };
      const patterns = asArray(t.pattern);
      if (patterns.length > 0) {
        const hit = SAMPLE_STRINGS.find((s) => patterns.some((p) => matches(p, s)));
        return hit === undefined
          ? `no value generator for the pattern ${patterns.join(' | ')}`
          : { value: hit };
      }
      return { value: `text-${local}` };
    }
    case 'xs:boolean':
      return { value: dflt === 'true' ? 'false' : 'true' };
    case 'xs:nonNegativeInteger':
    case 'xs:int':
    case 'xs:integer': {
      const min = Number(t.facets?.['minInclusive'] ?? Number.NEGATIVE_INFINITY);
      return { value: String(Math.max(3, Number.isFinite(min) ? min + 1 : 3)) };
    }
    case 'xs:decimal':
    case 'xs:double': {
      const min = Number(t.facets?.['minInclusive'] ?? Number.NEGATIVE_INFINITY);
      return { value: String(Math.max(2.5, Number.isFinite(min) ? min + 1 : 2.5)) };
    }
    case 'xs:NCName':
      return { value: `n-${local}` };
    case 'xs:ID':
      return { value: `uid-${local}`, integrity: 'id' };
    case 'xs:IDREF':
      return { value: 'ref', integrity: 'idref' };
    case 'xs:IDREFS':
      return { value: 'ref', integrity: 'idrefs' };
    case 'xs:anyURI':
      return { value: 'other.xml' };
    case 'xs:language':
      return { value: 'en' };
    case 'union': {
      const first = t.memberTypes?.[0];
      return first ? valueOf(first, attribute, dflt) : 'union without members';
    }
    case 'list': {
      const item = t.itemType;
      if (!item) return 'list without an item type';
      if (item.enum && item.enum.length > 1) return { value: item.enum.slice(0, 2).join(' ') };
      const one = valueOf(item, attribute, dflt);
      return typeof one === 'string'
        ? one
        : {
            value: `${one.value} ${one.value}`,
            ...(one.integrity ? { integrity: one.integrity } : {}),
          };
    }
    default:
      return `no value generator for the XSD type ${t.base}`;
  }
}

const cache = new Map<Area, AttributeRoundTripCase[]>();

function load(area: Area): AttributeRoundTripCase[] {
  const hit = cache.get(area);
  if (hit) return hit;
  const file = JSON.parse(readFileSync(join(COVERAGE_DIR, `${area}.json`), 'utf8')) as {
    entries: MatrixAttributeRow[];
  };
  const out: AttributeRoundTripCase[] = [];
  for (const row of file.entries) {
    if (row.kind !== 'attribute') continue;
    const m = /^[^:]+:([^/[]+)(?:\[([^\]]+)\])?\/@(.+)$/.exec(row.id);
    const base = {
      id: row.id,
      area,
      schema: row.schema,
      specRef: row.specRef ?? row.id,
      element: m?.[1] ?? row.element ?? row.xsdPath,
      type: m?.[2],
    };
    const skip = (
      reason: string,
      attribute = row.attribute ?? m?.[3] ?? '',
    ): AttributeRoundTripCase => ({
      ...base,
      attribute,
      value: undefined,
      integrity: undefined,
      skip: reason,
    });
    const attribute = m?.[3] ?? '';
    if (row.schema === 'cp-3.0.1') {
      const key = `${m?.[1] ?? ''}${m?.[2] ? `[${m[2]}]` : ''}`;
      const cpBase = {
        ...base,
        element: key.slice(key.indexOf(':') + 1).replace(/\[.*$/, ''),
        elementKey: key,
      };
      if (!cpElementReachable(key)) {
        out.push({
          ...cpBase,
          attribute,
          value: undefined,
          integrity: undefined,
          skip: 'no manifest can hold this element: the content models give no path from imscp:manifest (a resource allows no cpext:variant, {0,0})',
        });
        continue;
      }
      if (attribute === '{##other}*') {
        out.push({
          ...cpBase,
          attribute: `${FOREIGN_PREFIX}:roundtrip`,
          value: 'v',
          integrity: undefined,
          skip: undefined,
          namespaces: { [FOREIGN_PREFIX]: FOREIGN_NAMESPACE },
        });
        continue;
      }
      const cpValue = row.type
        ? valueOf(row.type, attribute, row.default)
        : 'the matrix row has no XSD type';
      if (typeof cpValue === 'string') {
        out.push({ ...cpBase, attribute, value: undefined, integrity: undefined, skip: cpValue });
        continue;
      }
      out.push({
        ...cpBase,
        attribute,
        value: cpValue.value,
        integrity: undefined,
        skip: undefined,
      });
      continue;
    }
    if (row.schema !== 'asi-3.0.1') {
      out.push(skip(`${row.schema} is not generated yet`));
      continue;
    }
    if (attribute === '{##other}*') {
      const strict = STRICT_WILDCARD[row.declaredIn ?? base.type ?? ''];
      if (strict) {
        // A strict wildcard (extensionNamespaceStrict.Attr) takes the global attributes of the imported
        // xml.xsd (xml:lang, xml:base) but not a foreign attribute that no schema declares.
        out.push({
          ...base,
          attribute: strict.attribute,
          value: strict.value,
          integrity: undefined,
          skip: undefined,
        });
        continue;
      }
      // The lax wildcard (extensionNamespaceLax.Attr) takes any attribute of another namespace.
      out.push({
        ...base,
        attribute: `${FOREIGN_PREFIX}:roundtrip`,
        value: 'v',
        integrity: undefined,
        skip: undefined,
        namespaces: { [FOREIGN_PREFIX]: FOREIGN_NAMESPACE },
      });
      continue;
    }
    if (attribute === 'data-*') {
      out.push({
        ...base,
        attribute: 'data-qti-roundtrip',
        value: 'v',
        integrity: undefined,
        skip: undefined,
      });
      continue;
    }
    if (!(base.element in ELEMENTS)) {
      out.push(skip('the element is not in the XSD tables of the model'));
      continue;
    }
    if (!row.type) {
      out.push(skip('the matrix row has no XSD type'));
      continue;
    }
    const fixed = attributesOf(base.type ?? reachedType(base.element) ?? '').get(attribute)?.fixed;
    const v =
      fixed !== undefined
        ? { value: fixed }
        : (() => {
            const o = OVERRIDES[`${base.element}@${attribute}`] ?? OVERRIDES[`@${attribute}`];
            return o ? { value: o.value } : valueOf(row.type, attribute, row.default);
          })();
    if (typeof v === 'string') {
      out.push(skip(v, attribute));
      continue;
    }
    const integrity = 'integrity' in v ? v.integrity : undefined;
    if (
      (integrity === 'idref' || integrity === 'idrefs') &&
      !syntheticDocumentWith(base.element, base.type, [
        { name: attribute, value: v.value, integrity },
      ])
    ) {
      out.push(
        skip(
          'an IDREF needs an ID in the same file and the synthetic document of this element has none',
          attribute,
        ),
      );
      continue;
    }
    const chosen =
      fixed !== undefined ||
      OVERRIDES[`${base.element}@${attribute}`] ||
      OVERRIDES[`@${attribute}`];
    const values = chosen ? undefined : allValuesOf(row.type);
    out.push({
      ...base,
      attribute,
      value: v.value,
      integrity,
      skip: undefined,
      ...(values ? { values } : {}),
    });
  }
  // The root of each document, per group of cases that share one (as `checkAttributeRoundTrip` builds them).
  const groups = new Map<string, number[]>();
  out.forEach((c, i) => {
    if (c.skip !== undefined) return;
    const key = `${c.schema}\u0000${c.elementKey ?? c.element}\u0000${c.type ?? ''}`;
    const list = groups.get(key);
    if (list) list.push(i);
    else groups.set(key, [i]);
  });
  for (const at of groups.values()) {
    const list = at.map((i) => out[i] as AttributeRoundTripCase);
    const root = documentOf(list[0] as AttributeRoundTripCase, extrasOf(list))?.document.path[0];
    if (root !== undefined)
      for (const i of at) out[i] = { ...(out[i] as AttributeRoundTripCase), root };
  }
  cache.set(area, out);
  return out;
}

/** The cases of one area (a file of spec/coverage), or of every area. Cheap and synchronous. */
export function attributeRoundTripCases(area?: Area): AttributeRoundTripCase[] {
  if (area !== undefined) return load(area);
  const index = JSON.parse(readFileSync(join(COVERAGE_DIR, 'index.json'), 'utf8')) as {
    files: { category: string }[];
  };
  return index.files.flatMap((f) => load(f.category));
}

/** What a run checks besides the attributes staying: the self-tests and other readers/writers change it. */
export interface CheckOptions {
  /**
   * Only documents with one of these root elements are checked (a reader of items only); the rest are
   * reported as `skipped`. Default: every root.
   */
  readonly roots?: readonly string[];
  /**
   * Check only that every attribute stays (not XSD validity of the input, canonical equality or a stable
   * second pass): for a reader that adds what it needs to a minimal document (an editor).
   */
  readonly attributesOnly?: boolean;
  /**
   * Also write every other value of the attributes that have a short list of them (enumerations, booleans)
   * through the round trip, without XSD validation (they come from the XSD type). Default: yes unless
   * `attributesOnly`.
   */
  readonly allValues?: boolean;
}

/** The attributes (and namespace declarations) of the cases of one document, as extra attributes. */
function extrasOf(list: readonly AttributeRoundTripCase[]): ExtraAttribute[] {
  return [
    ...list.flatMap((c) =>
      Object.entries(c.namespaces ?? {}).map(([prefix, uri]) => ({
        name: `xmlns:${prefix}`,
        value: uri,
      })),
    ),
    ...list.map((c) => ({
      name: c.attribute,
      value: c.value ?? '',
      ...(c.integrity ? { integrity: c.integrity } : {}),
    })),
  ];
}

/** The synthetic document of the element of a case, with the extra attributes on it. */
function documentOf(
  c: AttributeRoundTripCase,
  extras: ExtraAttribute[],
):
  | {
      document: { xml: string; path: readonly string[] };
      attributes: ReadonlyArray<readonly [string, string]>;
    }
  | undefined {
  if (c.schema === 'cp-3.0.1') {
    const d = cpDocumentWith(c.elementKey ?? '', extras);
    return d && { document: { xml: d.xml, path: d.path }, attributes: [...d.attributes] };
  }
  return syntheticDocumentWith(c.element, c.type, extras);
}

export interface Outcome {
  /** Set when the case was not checked, with the reason. */
  skipped?: string;
  readonly problems: string[];
}

const BATCH = 150;

/** Results of the XSD validation by document: the same document is validated once. */
const validated = new Map<string, ValidationResult>();

/** Validates documents, in runs of BATCH documents (xmllint parses the schema again for every run, about 4 s). */
async function validateDocs(xmls: readonly string[]): Promise<ValidationResult[]> {
  const missing = [...new Set(xmls.filter((x) => !validated.has(x)))];
  for (let at = 0; at < missing.length; at += BATCH) {
    const slice = missing.slice(at, at + BATCH);
    const r = await validateQtiAll(slice, { version: '3.0.1' });
    slice.forEach((x, i) => {
      const hit = r[i];
      if (hit) validated.set(x, hit);
    });
  }
  return xmls.map((x) => validated.get(x) as ValidationResult);
}

/** The lists of cases that `runAttributeRoundTrip` was called with for the model: validated together, once. */
const modelRuns: Array<readonly AttributeRoundTripCase[]> = [];
let primed: Promise<void> | undefined;
function primeValidation(): Promise<void> {
  return (primed ??= (async () => {
    const xmls: string[] = [];
    for (const cases of modelRuns) {
      const groups = new Map<string, AttributeRoundTripCase[]>();
      for (const c of cases) {
        if (c.skip !== undefined) continue;
        const key = `${c.schema}\u0000${c.elementKey ?? c.element}\u0000${c.type ?? ''}`;
        groups.set(key, [...(groups.get(key) ?? []), c]);
      }
      for (const list of groups.values()) {
        const doc = documentOf(list[0] as AttributeRoundTripCase, extrasOf(list));
        if (doc) xmls.push(doc.document.xml);
      }
    }
    await validateDocs(xmls);
  })());
}

/**
 * The element at a path of names from the root. `loose`: a step may also be found deeper than a child
 * (a reader that writes `table/tbody/tr` for `table/tr` is a valid change of structure, not a loss).
 */
function elementAt(
  root: XmlElement,
  path: readonly string[],
  loose: boolean,
): XmlElement | undefined {
  const named = (from: XmlElement, name: string): XmlElement | undefined => {
    const kids = from.children.filter((c: XmlNode): c is XmlElement => c.kind === 'element');
    const hit = kids.find((c) => c.name === name);
    if (hit || !loose) return hit;
    for (const k of kids) {
      const deeper = named(k, name);
      if (deeper) return deeper;
    }
    return undefined;
  };
  let cur: XmlElement | undefined = root;
  for (const name of path.slice(1)) {
    cur = named(cur, name);
    if (!cur) return undefined;
  }
  return cur;
}

/** Checks every case of the list and returns what went wrong per case id (an empty list: it holds). */
export async function checkAttributeRoundTrip(
  cases: readonly AttributeRoundTripCase[],
  /** What reads and writes a document; the model's parser and serializer unless a self-test says otherwise. */
  roundTrip: (xml: string) => string = (xml) => serializeXml(parseDocument(xml)),
  options: CheckOptions = {},
): Promise<Map<string, Outcome>> {
  const out = new Map<string, Outcome>();
  const groups = new Map<string, AttributeRoundTripCase[]>();
  for (const c of cases) {
    if (c.skip !== undefined) continue;
    out.set(c.id, { problems: [] });
    const key = `${c.schema}\u0000${c.elementKey ?? c.element}\u0000${c.type ?? ''}`;
    const list = groups.get(key);
    if (list) list.push(c);
    else groups.set(key, [c]);
  }
  const extra = extrasOf;

  interface Built {
    readonly cases: readonly AttributeRoundTripCase[];
    readonly xml: string;
    readonly path: readonly string[];
    readonly attributes: ReadonlyMap<string, string>;
  }
  const built: Built[] = [];
  for (const list of groups.values()) {
    const first = list[0] as AttributeRoundTripCase;
    const doc = documentOf(first, extra(list));
    if (!doc) {
      for (const c of list)
        out
          .get(c.id)
          ?.problems.push('no synthetic document for the element (or no ID for an IDREF)');
      continue;
    }
    const root = doc.document.path[0] ?? '';
    if (options.roots && !options.roots.includes(root)) {
      for (const c of list) {
        const o = out.get(c.id);
        if (o) o.skipped = `the document of ${c.element} is a ${root}, not read by this round trip`;
      }
      continue;
    }
    built.push({
      cases: list,
      xml: doc.document.xml,
      path: doc.document.path,
      attributes: new Map(doc.attributes),
    });
  }

  // 1. XSD validity; an invalid document is taken apart to find the attributes at fault.
  const results: boolean[] = [];
  const messages: string[] = [];
  const toValidate = options.attributesOnly ? [] : built;
  for (let at = 0; at < toValidate.length; at += BATCH) {
    const slice = toValidate.slice(at, at + BATCH);
    const r = await validateDocs(slice.map((b) => b.xml));
    r.forEach((x) => {
      results.push(x.valid);
      messages.push(x.errors[0]?.message.trim() ?? '');
    });
  }
  const single: Array<{ b: Built; c: AttributeRoundTripCase }> = [];
  toValidate.forEach((b, i) => {
    if (results[i]) return;
    for (const c of b.cases) single.push({ b, c });
  });
  const singleDocs = single.map(({ c }) => ({
    c,
    doc: documentOf(c, extra([c])),
  }));
  for (let at = 0; at < singleDocs.length; at += BATCH) {
    const slice = singleDocs.slice(at, at + BATCH);
    const docs = slice.filter((s) => s.doc !== undefined);
    const r = await validateDocs(docs.map((s) => s.doc?.document.xml ?? ''));
    docs.forEach((s, i) => {
      if (!r[i]?.valid)
        out
          .get(s.c.id)
          ?.problems.push(
            `not valid against the XSD with ${s.c.attribute}="${s.c.value ?? ''}": ${r[i]?.errors[0]?.message.trim() ?? ''}`,
          );
    });
  }
  toValidate.forEach((b, i) => {
    if (results[i]) return;
    const blamed = b.cases.some((c) => (out.get(c.id)?.problems.length ?? 0) > 0);
    if (!blamed)
      for (const c of b.cases)
        out
          .get(c.id)
          ?.problems.push(
            `each attribute is valid alone, together they are not: ${messages[i] ?? ''}`,
          );
  });

  // 2. and 3. parse and serialize: the attributes stay, the document stays, a second pass changes nothing.
  await mapLimit(built, 4, async (b) => {
    const fail = (c: AttributeRoundTripCase, why: string): void => {
      out.get(c.id)?.problems.push(why);
    };
    let written: string;
    try {
      written = roundTrip(b.xml);
    } catch (e) {
      for (const c of b.cases) fail(c, `parse or serialize threw: ${(e as Error).message}`);
      return;
    }
    const target = elementAt(parseDocument(written).root, b.path, options.attributesOnly === true);
    for (const c of b.cases) {
      const want = b.attributes.get(c.attribute);
      const got = target?.attributes[c.attribute];
      if (got !== want)
        fail(
          c,
          `${c.attribute} is ${JSON.stringify(got)} after the round trip, was ${JSON.stringify(want)}`,
        );
    }
    if (options.attributesOnly) return;
    if (roundTrip(written) !== written)
      for (const c of b.cases) fail(c, 'a second serialization differs from the first');
    if ((await canonicalXml(written)) !== (await canonicalXml(b.xml)))
      for (const c of b.cases) fail(c, 'the canonical form changed by the round trip');
  });
  if (options.allValues ?? !options.attributesOnly) sweepValues(built, out, roundTrip, extra);
  return out;
}

/** Every value of every enumerated attribute, written and read back: one document per round, all attributes at once. */
function sweepValues(
  built: ReadonlyArray<{ cases: readonly AttributeRoundTripCase[]; path: readonly string[] }>,
  out: Map<string, Outcome>,
  roundTrip: (xml: string) => string,
  extra: (list: readonly AttributeRoundTripCase[]) => ExtraAttribute[],
): void {
  for (const b of built) {
    const rounds = Math.max(0, ...b.cases.map((c) => c.values?.length ?? 0));
    const first = b.cases[0];
    if (!first) continue;
    for (let r = 0; r < rounds; r += 1) {
      const list = b.cases.map((c) =>
        c.values && c.values.length > 0 ? { ...c, value: c.values[r % c.values.length] } : c,
      );
      const doc = documentOf(first, extra(list));
      if (!doc) continue;
      let target: XmlElement | undefined;
      try {
        target = elementAt(
          parseDocument(roundTrip(doc.document.xml)).root,
          doc.document.path,
          false,
        );
      } catch (e) {
        for (const c of list)
          out.get(c.id)?.problems.push(`value round ${String(r)} threw: ${(e as Error).message}`);
        continue;
      }
      const written = new Map(doc.attributes);
      for (const c of list) {
        if (!c.values) continue;
        const got = target?.attributes[c.attribute];
        if (got !== written.get(c.attribute))
          out
            .get(c.id)
            ?.problems.push(
              `value ${JSON.stringify(written.get(c.attribute))} of ${c.attribute} is ${JSON.stringify(got)} after the round trip`,
            );
      }
    }
  }
}

/**
 * Registers one spec-bound test per case of the list. The document checks run once, in the first
 * test that needs them. Skipped cases show up as skipped tests with their reason.
 */
export function runAttributeRoundTrip(
  cases: readonly AttributeRoundTripCase[],
  /** Another reader and writer than the model's parser and serializer. */
  through?: { readonly via: RoundTripVia; readonly roundTrip: (xml: string) => string },
): void {
  const via = through ? ROUND_TRIP_VIAS[through.via] : undefined;
  const area = cases[0]?.area ?? 'no cases';
  describe.skipIf(skipWithoutSpec('xsd'))(
    `attribute round trip${via ? ` through ${via.name}` : ''}, generated from the XSD (${area})`,
    () => {
      let outcome: Promise<Map<string, Outcome>> | undefined;
      const get = (): Promise<Map<string, Outcome>> =>
        (outcome ??= checkAttributeRoundTrip(cases, through?.roundTrip, via));
      if (!through) modelRuns.push(cases);
      const outcomes = async (): Promise<Map<string, Outcome>> => {
        if (!through) await primeValidation();
        return get();
      };
      it('has cases', () => {
        expect(cases.length).toBeGreaterThan(0);
      });
      for (const c of cases) {
        const name = `${c.element}${c.type ? `[${c.type}]` : ''}/@${c.attribute} survives parse and serialize with a valid value`;
        const notRead =
          via && c.skip === undefined && !(via.roots as readonly string[]).includes(c.root ?? '')
            ? `the document of ${c.element} is a ${c.root ?? '?'}, not read by this round trip`
            : undefined;
        if (c.skip !== undefined || notRead !== undefined) {
          specTest.skip(
            [c.specRef, c.id],
            `${name} (skipped: ${c.skip ?? notRead ?? ''})`,
            () => undefined,
          );
          continue;
        }
        it(
          specTitle([c.specRef, c.id], name),
          async (ctx) => {
            const o = (await outcomes()).get(c.id);
            if (o?.skipped !== undefined) ctx.skip(o.skipped);
            expect(o?.problems).toEqual([]);
          },
          600_000,
        );
      }
    },
  );
}
