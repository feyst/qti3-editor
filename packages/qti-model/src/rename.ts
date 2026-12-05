import { attributesOf, checkAttributeValue } from './attributes';
import { ELEMENTS } from './generated/schema';
import { QTI_ASI_NAMESPACE } from './namespaces';
import { standardTemplate } from './rp/templates';
import { resolvePackagePath } from './validation/refs';
import { typeChain } from './schema-info';
import type { XmlDocument, XmlElement } from './xml/nodes';

/**
 * Safe renaming of identifiers with every reference (ADR 0046, ADR 0050/0051). All functions are
 * pure: they return a new tree, or the tree they got when they refuse.
 *
 * Which attributes refer to a variable is derived from the generated XSD tables: the attributes of
 * kind `identifier` that the tables declare for the elements below. The XSD types do not tell a
 * variable reference from a declaring identifier (both are `IdentifierDType`), so what a reference
 * is lives in two small tables of names (`REFERENCE_ATTRIBUTES`, `REFERENCE_ELEMENTS`). The test in
 * `test/rename.test.ts` checks them against the schema, element by element: every `identifier`
 * attribute of the XSD is classified as a reference, a declaration or an identity, so a new one
 * in a later XSD fails the test instead of being missed.
 *
 * Spec: info§2.2 (variables and their identifiers; `completionStatus`, `numAttempts`, `duration` are
 * the built-in item variables, info§2.2.2), info§5.64 to §5.77 (variable declarations), info§2.11
 * (expressions that read a variable by `identifier`), info§5.157 (test feedback), TEST-04 (identifiers of
 * a test are unique and have no dot), BIND-* (a name is declared once per item).
 */

export type RenameKind =
  | 'declaration'
  | 'interaction'
  | 'feedback'
  | 'template-element'
  | 'printed-variable'
  | 'expression'
  | 'rule'
  | 'branch'
  | 'item-ref'
  | 'section'
  | 'part'
  | 'section-score'
  | 'mapping';

export type RenameRefusal =
  | 'unknown-name'
  | 'invalid-name'
  | 'name-taken'
  | 'reserved-name'
  | 'fixed-by-template'
  | 'managed-by-score'
  | 'unchanged';

export interface RenameResult {
  /** The renamed tree; the tree that came in when `changed` is false. */
  readonly element: XmlElement;
  readonly changed: boolean;
  /** Why nothing changed. */
  readonly refused?: RenameRefusal;
  /** Number of places changed per kind: "Renamed in 4 places" is `total`. */
  readonly counts: Readonly<Partial<Record<RenameKind, number>>>;
  readonly total: number;
}

/** Built-in item variables (info§2.2.2): never renamed, never a new name. */
export const RESERVED_VARIABLES: readonly string[] = [
  'completionStatus',
  'numAttempts',
  'duration',
];

// ---- what refers to a variable, checked against the XSD tables ---------------------------------

/** Attributes (any element that has them) that hold the identifier of a variable. */
export const REFERENCE_ATTRIBUTES: Readonly<Record<string, RenameKind>> = {
  'response-identifier': 'interaction',
  'outcome-identifier': 'feedback',
  'template-identifier': 'template-element',
  'string-identifier': 'template-element',
  'variable-identifier-ref': 'declaration',
};

/** Elements whose `identifier` holds the identifier of a variable. */
export const REFERENCE_ELEMENTS: Readonly<Record<string, RenameKind>> = {
  'qti-variable': 'expression',
  'qti-correct': 'expression',
  'qti-default': 'expression',
  'qti-map-response': 'expression',
  'qti-map-response-point': 'expression',
  'qti-lookup-outcome-value': 'expression',
  'qti-printed-variable': 'printed-variable',
  'qti-set-outcome-value': 'rule',
  'qti-set-template-value': 'rule',
  'qti-set-correct-response': 'rule',
  'qti-set-default-value': 'rule',
};

/** The declarations of an item and of a test. */
const DECLARATIONS = [
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
] as const;

interface Reference {
  readonly element: string;
  readonly attribute: string;
  readonly kind: RenameKind;
}

const identifierAttributes = (element: string): string[] => {
  const types = (ELEMENTS as Readonly<Record<string, { types: readonly string[] } | undefined>>)[
    element
  ]?.types;
  const out = new Set<string>();
  for (const t of types ?? [])
    for (const c of typeChain(t))
      for (const [name, info] of Object.entries(c.attributes))
        if (info.kind === 'identifier' && info.integrity !== 'id') out.add(name);
  return [...out];
};

let cache: readonly Reference[] | undefined;
/** Every (element, attribute) of the XSD tables that refers to a variable. */
export function variableReferences(): readonly Reference[] {
  if (cache) return cache;
  const out: Reference[] = [];
  for (const element of Object.keys(ELEMENTS)) {
    for (const attribute of identifierAttributes(element)) {
      const byName = REFERENCE_ATTRIBUTES[attribute];
      const byElement = attribute === 'identifier' ? REFERENCE_ELEMENTS[element] : undefined;
      const kind = byName ?? byElement;
      if (kind) out.push({ element, attribute, kind });
    }
  }
  cache = out;
  return out;
}

const isAsi = (e: XmlElement): boolean => e.ns === QTI_ASI_NAMESPACE;

function descendants(root: XmlElement): XmlElement[] {
  const out: XmlElement[] = [root];
  for (const c of root.children) if (c.kind === 'element') out.push(...descendants(c));
  return out;
}

/** Rewrites the references in the tree in place and counts them. */
function rewrite(
  root: XmlElement,
  refs: readonly Reference[],
  rule: (value: string, ref: Reference, e: XmlElement) => string | undefined,
  counts: Partial<Record<RenameKind, number>>,
): void {
  const byElement = new Map<string, Reference[]>();
  for (const r of refs) byElement.set(r.element, [...(byElement.get(r.element) ?? []), r]);
  for (const e of descendants(root)) {
    if (!isAsi(e)) continue;
    for (const ref of byElement.get(e.name) ?? []) {
      const value = e.attributes[ref.attribute];
      if (value === undefined) continue;
      const next = rule(value, ref, e);
      if (next === undefined || next === value) continue;
      e.attributes[ref.attribute] = next;
      counts[ref.kind] = (counts[ref.kind] ?? 0) + 1;
    }
  }
}

const total = (counts: Partial<Record<RenameKind, number>>): number =>
  Object.values(counts).reduce((n, v) => n + v, 0);

const refuse = (element: XmlElement, refused: RenameRefusal): RenameResult => ({
  element,
  changed: false,
  refused,
  counts: {},
  total: 0,
});

function validName(name: string): boolean {
  const info = attributesOf('qti-outcome-declaration')?.all.find((a) => a.name === 'identifier');
  return !!info && name !== '' && checkAttributeValue(info, name) === undefined;
}

function done(element: XmlElement, counts: Partial<Record<RenameKind, number>>): RenameResult {
  return { element, changed: true, counts, total: total(counts) };
}

// ---- item variables -----------------------------------------------------------------------------

const declarationsOf = (root: XmlElement, names: readonly string[]): XmlElement[] =>
  root.children.filter(
    (c): c is XmlElement => c.kind === 'element' && isAsi(c) && names.includes(c.name),
  );

/** Names the standard response-processing template of the item reads and writes. */
function templateNames(item: XmlElement): Set<string> {
  const names = new Set<string>();
  const rp = item.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-processing',
  );
  const uri = rp?.attributes['template'];
  const tpl = uri === undefined ? undefined : standardTemplate(uri);
  if (!tpl) return names;
  const elementRefs = variableReferences().filter((r) => r.attribute === 'identifier');
  rewrite(
    structuredClone(tpl),
    elementRefs,
    (v) => {
      names.add(v);
      return undefined;
    },
    {},
  );
  return names;
}

/**
 * Renames a response, outcome or template variable of an item and every reference to it:
 * interactions (`response-identifier`), feedback (`outcome-identifier`), template elements
 * (`template-identifier`, `string-identifier`), printed variables, expressions
 * (`qti-variable`, `qti-correct`, `qti-default`, `qti-map-response*`, `qti-lookup-outcome-value`)
 * and rules (`qti-set-*`) in response processing and template processing, including
 * `qti-template-constraint`, and `variable-identifier-ref` of a declaration.
 *
 * Refuses (the item comes back unchanged, with the reason) when `from` is not declared, `to` is not
 * a valid identifier (XSD `IdentifierDType`) or is already declared in the item, either is a
 * built-in variable (`completionStatus`, `numAttempts`, `duration`), or the item uses a standard
 * response-processing template that names `from` (`RESPONSE`, `SCORE`, ... are part of the template).
 */
export function renameItemVariable(item: XmlElement, from: string, to: string): RenameResult {
  if (from === to) return refuse(item, 'unchanged');
  const declarations = declarationsOf(item, DECLARATIONS);
  if (!declarations.some((d) => d.attributes['identifier'] === from)) {
    return refuse(item, RESERVED_VARIABLES.includes(from) ? 'reserved-name' : 'unknown-name');
  }
  if (!validName(to)) return refuse(item, 'invalid-name');
  if (RESERVED_VARIABLES.includes(from) || RESERVED_VARIABLES.includes(to)) {
    return refuse(item, 'reserved-name');
  }
  if (
    declarations.some((d) => d.attributes['identifier'] === to) ||
    RESERVED_VARIABLES.includes(to)
  ) {
    return refuse(item, 'name-taken');
  }
  if (templateNames(item).has(from)) return refuse(item, 'fixed-by-template');
  const next = structuredClone(item);
  const counts: Partial<Record<RenameKind, number>> = {};
  for (const d of declarationsOf(next, DECLARATIONS)) {
    if (d.attributes['identifier'] === from) {
      d.attributes['identifier'] = to;
      counts.declaration = (counts.declaration ?? 0) + 1;
    }
  }
  rewrite(next, variableReferences(), (v) => (v === from ? to : undefined), counts);
  return done(next, counts);
}

// ---- test outcomes ------------------------------------------------------------------------------

/** Outcomes the standard test score makes and keeps (readTestScore recognises them by name). */
const MANAGED = /^(SCORE|MAXSCORE|PERCENT|FEEDBACK|CATEGORY_.+|SCORE_.+)$/;

/** Reference attributes of a test that point at the test's own outcomes. */
const TEST_OUTCOME_REFERENCES = (): Reference[] =>
  variableReferences().filter(
    (r) =>
      (r.attribute === 'identifier' &&
        [
          'qti-variable',
          'qti-set-outcome-value',
          'qti-lookup-outcome-value',
          'qti-printed-variable',
        ].includes(r.element)) ||
      (r.attribute === 'outcome-identifier' && r.element === 'qti-test-feedback'),
  );

/** Renames a test outcome in place: declaration and every reference (see `renameTestOutcome`). */
function renameOutcomeIn(
  test: XmlElement,
  from: string,
  to: string,
  counts: Partial<Record<RenameKind, number>>,
): void {
  for (const d of declarationsOf(test, ['qti-outcome-declaration'])) {
    if (d.attributes['identifier'] === from) {
      d.attributes['identifier'] = to;
      counts.declaration = (counts.declaration ?? 0) + 1;
    }
  }
  rewrite(test, TEST_OUTCOME_REFERENCES(), (v) => (v === from ? to : undefined), counts);
}

/**
 * Renames an outcome of the test and every reference to it: outcome processing (`qti-variable`,
 * `qti-set-outcome-value`, `qti-lookup-outcome-value`), printed variables in rubric blocks, test
 * feedback (`outcome-identifier`, so the feedback keeps showing; the identifiers of the feedback
 * values are not touched) and the branch rules and pre-conditions of parts, sections and item refs.
 * `qti-test-variables`, `qti-outcome-maximum` and the like name item variables and stay.
 *
 * Refuses for an outcome the standard test score manages (SCORE, MAXSCORE, PERCENT, FEEDBACK,
 * CATEGORY_*, SCORE_<section>): the score settings would no longer find it.
 */
export function renameTestOutcome(test: XmlElement, from: string, to: string): RenameResult {
  if (from === to) return refuse(test, 'unchanged');
  const declared = declarationsOf(test, ['qti-outcome-declaration', 'qti-context-declaration']);
  if (!declared.some((d) => d.attributes['identifier'] === from))
    return refuse(test, 'unknown-name');
  if (!validName(to)) return refuse(test, 'invalid-name');
  if (MANAGED.test(from) || MANAGED.test(to)) return refuse(test, 'managed-by-score');
  if (declared.some((d) => d.attributes['identifier'] === to)) return refuse(test, 'name-taken');
  const next = structuredClone(test);
  const counts: Partial<Record<RenameKind, number>> = {};
  renameOutcomeIn(next, from, to, counts);
  return done(next, counts);
}

// ---- item refs of a test ------------------------------------------------------------------------

const STRUCTURE = [
  'qti-test-part',
  'qti-assessment-section',
  'qti-assessment-section-ref',
  'qti-assessment-item-ref',
];

/**
 * Renames an item ref of a test: its `identifier`, every `itemId.VARIABLE` in the expressions of
 * the test (`qti-variable`, `qti-correct`, `qti-default`, `qti-map-response*`) and the `target` of
 * branch rules. `include-category` and `exclude-category` are categories, not identifiers of
 * refs, and stay. The new name must be unique among parts, sections and item refs of the whole
 * test and contain no dot (TEST-04).
 */
export function renameItemRef(test: XmlElement, from: string, to: string): RenameResult {
  if (from === to) return refuse(test, 'unchanged');
  const all = descendants(test).filter((e) => isAsi(e) && STRUCTURE.includes(e.name));
  const ref = all.find(
    (e) => e.name === 'qti-assessment-item-ref' && e.attributes['identifier'] === from,
  );
  if (!ref) return refuse(test, 'unknown-name');
  if (!validName(to) || to.includes('.')) return refuse(test, 'invalid-name');
  if (all.some((e) => e.attributes['identifier'] === to)) return refuse(test, 'name-taken');
  const next = structuredClone(test);
  const counts: Partial<Record<RenameKind, number>> = {};
  for (const e of descendants(next)) {
    if (isAsi(e) && e.name === 'qti-assessment-item-ref' && e.attributes['identifier'] === from) {
      e.attributes['identifier'] = to;
      counts['item-ref'] = (counts['item-ref'] ?? 0) + 1;
    }
    if (isAsi(e) && e.name === 'qti-branch-rule' && e.attributes['target'] === from) {
      e.attributes['target'] = to;
      counts.branch = (counts.branch ?? 0) + 1;
    }
  }
  const prefixed = variableReferences().filter(
    (r) => r.attribute === 'identifier' && r.kind === 'expression',
  );
  rewrite(
    next,
    prefixed,
    (v) => (v.startsWith(`${from}.`) ? `${to}${v.slice(from.length)}` : undefined),
    counts,
  );
  return done(next, counts);
}

export type { Reference as VariableReference };

// ---- parts and sections of a test ---------------------------------------------------------------

/** Attributes that name a section of the test (`qti-test-variables` and the like). */
export const SECTION_REFERENCE_ATTRIBUTES: readonly string[] = ['section-identifier'];

/**
 * Renames a part or a section (or a section ref) of a test: its `identifier`, the `target` of branch
 * rules and `section-identifier` of `qti-test-variables`, `qti-outcome-maximum` and the other
 * expressions that sum a section. When the section has a section score named `SCORE_<section>`
 * (ADR 0037 §2), the outcome follows to `SCORE_<new>` with all its references, unless that name is
 * taken (then it keeps its name: the section score is found by section, not by name).
 *
 * The new name must be unique among parts, sections, section refs and item refs of the whole test
 * and contain no dot (TEST-04). Refuses with `unknown-name`, `invalid-name` or `name-taken`.
 */
export function renameSection(test: XmlElement, from: string, to: string): RenameResult {
  if (from === to) return refuse(test, 'unchanged');
  const all = descendants(test).filter((e) => isAsi(e) && STRUCTURE.includes(e.name));
  const target = all.find(
    (e) => e.name !== 'qti-assessment-item-ref' && e.attributes['identifier'] === from,
  );
  if (!target) return refuse(test, 'unknown-name');
  if (!validName(to) || to.includes('.')) return refuse(test, 'invalid-name');
  if (all.some((e) => e.attributes['identifier'] === to)) return refuse(test, 'name-taken');
  const next = structuredClone(test);
  const counts: Partial<Record<RenameKind, number>> = {};
  for (const e of descendants(next)) {
    if (!isAsi(e)) continue;
    if (
      e.name !== 'qti-assessment-item-ref' &&
      STRUCTURE.includes(e.name) &&
      e.attributes['identifier'] === from
    ) {
      e.attributes['identifier'] = to;
      const kind = e.name === 'qti-test-part' ? 'part' : 'section';
      counts[kind] = (counts[kind] ?? 0) + 1;
    }
    if (e.name === 'qti-branch-rule' && e.attributes['target'] === from) {
      e.attributes['target'] = to;
      counts.branch = (counts.branch ?? 0) + 1;
    }
    for (const a of SECTION_REFERENCE_ATTRIBUTES) {
      if (e.attributes[a] === from) {
        e.attributes[a] = to;
        counts['section-score'] = (counts['section-score'] ?? 0) + 1;
      }
    }
  }
  const outcomes = new Set(
    declarationsOf(next, ['qti-outcome-declaration', 'qti-context-declaration']).map(
      (d) => d.attributes['identifier'] ?? '',
    ),
  );
  if (outcomes.has(`SCORE_${from}`) && !outcomes.has(`SCORE_${to}`)) {
    renameOutcomeIn(next, `SCORE_${from}`, `SCORE_${to}`, counts);
  }
  return done(next, counts);
}

// ---- an item variable in a package ----------------------------------------------------------------

export interface PackageRenameResult {
  readonly changed: boolean;
  readonly refused?: RenameRefusal;
  /** The documents that changed (the item and the tests/sections that use it), as new objects. */
  readonly documents: ReadonlyMap<string, XmlDocument>;
  /** Per changed document, what changed. */
  readonly perDocument: ReadonlyMap<string, Pick<RenameResult, 'counts' | 'total'>>;
  readonly counts: Readonly<Partial<Record<RenameKind, number>>>;
  readonly total: number;
  /**
   * `qti-test-variables`, `qti-outcome-maximum` and `qti-outcome-minimum` that name the variable but
   * also match another item with a variable of that name (or an item that could not be read): left
   * alone, for the author to look at. `path` is the element (validation path form).
   */
  readonly ambiguous: ReadonlyArray<{ documentPath: string; path: string }>;
}

/** Test-level attributes that name an item variable across the items of the test. */
const ACROSS_ITEMS: ReadonlyArray<readonly [string, string]> = [
  ['qti-test-variables', 'variable-identifier'],
  ['qti-outcome-maximum', 'outcome-identifier'],
  ['qti-outcome-minimum', 'outcome-identifier'],
];

const pathOfElement = (root: XmlElement, target: XmlElement): string => {
  const walk = (e: XmlElement, prefix: string): string | undefined => {
    if (e === target) return prefix;
    const counts = new Map<string, number>();
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      const n = counts.get(c.name) ?? 0;
      counts.set(c.name, n + 1);
      const hit = walk(c, `${prefix}/${c.name}[${String(n + 1)}]`);
      if (hit !== undefined) return hit;
    }
    return undefined;
  };
  return walk(root, `/${root.name}[1]`) ?? '';
};

/**
 * Renames an item variable (`renameItemVariable`) and keeps the tests that use the item right: in
 * every test and section file of `documents`, for each item ref that points at the item
 * (`href` resolved against the file, also through section refs):
 * - `itemId.VARIABLE` in expressions (`qti-variable`, `qti-correct`, ...) of the test;
 * - `source-identifier` of its `qti-variable-mapping` and `template-identifier` of its
 *   `qti-template-default` (variables of the item, validatieregels "Verwijzingen in een toets");
 * - `variable-identifier` of `qti-test-variables` and `outcome-identifier` of `qti-outcome-maximum`
 *   and `-minimum`, which name the variable for all items of the test, only when no other item of
 *   the test has a variable of that name; otherwise they are listed in `ambiguous` and left alone.
 * `target-identifier` of a mapping names a test variable and stays. Pure: reads `documents`
 * only; the caller writes the returned documents back. Refuses like `renameItemVariable`, with
 * `unknown-name` also for an item that is not in `documents`.
 */
export function renameItemVariableInPackage(
  documents: ReadonlyMap<string, XmlDocument>,
  itemPath: string,
  from: string,
  to: string,
): PackageRenameResult {
  const none = (refused: RenameRefusal): PackageRenameResult => ({
    changed: false,
    refused,
    documents: new Map(),
    perDocument: new Map(),
    counts: {},
    total: 0,
    ambiguous: [],
  });
  const itemDoc = documents.get(itemPath);
  if (!itemDoc) return none('unknown-name');
  const first = renameItemVariable(itemDoc.root, from, to);
  if (!first.changed) return none(first.refused ?? 'unchanged');

  const out = new Map<string, XmlDocument>([[itemPath, { ...itemDoc, root: first.element }]]);
  const perDocument = new Map<string, Pick<RenameResult, 'counts' | 'total'>>([
    [itemPath, { counts: first.counts, total: first.total }],
  ]);
  const ambiguous: Array<{ documentPath: string; path: string }> = [];

  const pointsAtItem = (docPath: string, ref: XmlElement): boolean => {
    const href = ref.attributes['href'];
    return href !== undefined && resolvePackagePath(docPath, href) === itemPath;
  };
  const refsOf = (docPath: string, root: XmlElement, seen: Set<string>): XmlElement[] => {
    if (seen.has(docPath)) return [];
    seen.add(docPath);
    const out2: XmlElement[] = [];
    for (const e of descendants(root)) {
      if (!isAsi(e)) continue;
      if (e.name === 'qti-assessment-item-ref') out2.push(e);
      if (e.name === 'qti-assessment-section-ref') {
        const href = e.attributes['href'];
        const target = href === undefined ? undefined : resolvePackagePath(docPath, href);
        const doc = target === undefined ? undefined : documents.get(target);
        if (target !== undefined && doc) out2.push(...refsOf(target, doc.root, seen));
      }
    }
    return out2;
  };
  const declaresOf = (path: string | undefined): boolean => {
    const doc = path === undefined ? undefined : documents.get(path);
    if (!doc) return true; // not readable: assume it may declare it
    return declarationsOf(doc.root, DECLARATIONS).some((d) => d.attributes['identifier'] === from);
  };

  for (const [docPath, doc] of documents) {
    if (docPath === itemPath) continue;
    if (doc.root.name !== 'qti-assessment-test' && doc.root.name !== 'qti-assessment-section')
      continue;
    const refs = refsOf(docPath, doc.root, new Set());
    const here = new Set(descendants(doc.root));
    const mine = refs.filter((r) => here.has(r) && pointsAtItem(docPath, r));
    const allMine = refs.filter((r) => pointsAtItem(docPath, r));
    if (allMine.length === 0) continue;
    const next = structuredClone(doc);
    const counts: Partial<Record<RenameKind, number>> = {};
    const original = descendants(doc.root);
    const nextAll = descendants(next.root);
    const ids = new Set(
      allMine.map((r) => r.attributes['identifier'] ?? '').filter((i) => i !== ''),
    );

    // itemId.VARIABLE in expressions
    rewrite(
      next.root,
      variableReferences().filter((r) => r.attribute === 'identifier' && r.kind === 'expression'),
      (v) => {
        const dot = v.indexOf('.');
        return dot > 0 && ids.has(v.slice(0, dot)) && v.slice(dot + 1) === from
          ? `${v.slice(0, dot)}.${to}`
          : undefined;
      },
      counts,
    );
    // mapping and template-default of the item refs of this file that point at the item
    for (const [i, ref] of original.entries()) {
      const nextRef = nextAll[i];
      if (!nextRef || !mine.includes(ref)) continue;
      for (const c of descendants(nextRef)) {
        if (!isAsi(c)) continue;
        const pair: readonly [string, string] | undefined =
          c.name === 'qti-variable-mapping'
            ? ['qti-variable-mapping', 'source-identifier']
            : c.name === 'qti-template-default'
              ? ['qti-template-default', 'template-identifier']
              : undefined;
        if (pair && c.attributes[pair[1]] === from) {
          c.attributes[pair[1]] = to;
          counts.mapping = (counts.mapping ?? 0) + 1;
        }
      }
    }
    // across the items of the test (only in a test file)
    if (doc.root.name === 'qti-assessment-test') {
      const others = refs.filter((r) => !pointsAtItem(docPath, r));
      const clear = !others.some((r) => {
        const href = r.attributes['href'];
        return declaresOf(href === undefined ? undefined : resolvePackagePath(docPath, href));
      });
      for (const e of descendants(next.root)) {
        if (!isAsi(e)) continue;
        for (const [name, attribute] of ACROSS_ITEMS) {
          if (e.name !== name || e.attributes[attribute] !== from) continue;
          if (clear) {
            e.attributes[attribute] = to;
            counts.expression = (counts.expression ?? 0) + 1;
          } else {
            ambiguous.push({ documentPath: docPath, path: pathOfElement(next.root, e) });
          }
        }
      }
    }
    if (total(counts) > 0) {
      out.set(docPath, next);
      perDocument.set(docPath, { counts, total: total(counts) });
    }
  }

  const counts: Partial<Record<RenameKind, number>> = {};
  for (const { counts: c } of perDocument.values())
    for (const [k, n] of Object.entries(c))
      counts[k as RenameKind] = (counts[k as RenameKind] ?? 0) + n;
  return {
    changed: true,
    documents: out,
    perDocument,
    counts,
    total: total(counts),
    ambiguous,
  };
}
