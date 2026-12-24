import { childRanks, insertInOrder } from '../child-order';
import type { XmlElement, XmlNode } from '../xml/nodes';
import { feedbackVisibility, type FeedbackVisibility } from './feedback-visibility';
import { allElements, clone, findOwner, isQ, kids, mk } from './section-score';
import type { Value } from './value';
import { parseXsBoolean } from '../model';

/**
 * Edits of the structure of a test that the test composer needs (ADR 0046, plate 3, addition of
 * 2026-12-05): test feedback, rubric blocks, copying a section into the test, adaptive selection
 * and the outcome declarations of the test. All functions are pure (the test goes in, a new tree
 * comes out) and put every new child at its XSD place (`child-order.ts`).
 *
 * Spec: info§5.157 (qti-test-feedback), info§5.130 (qti-rubric-block, `view`), info§5.5
 * (qti-adaptive-selection and its four refs), info§5.11 (qti-assessment-section, its content
 * model), info§5.12 (qti-assessment-section-ref), info§5.113 (qti-outcome-declaration), and
 * TEST-04 / TEST-07 of the rule catalogue (identifiers are unique in the whole test; an item ref
 * must resolve).
 */

const text = (value: string): XmlNode => ({ kind: 'text', value });
const block = (): XmlElement => ({ ...mk('p'), name: 'p' });
const attr = (e: XmlElement, n: string): string | undefined => e.attributes[n];

function setAttr(e: XmlElement, name: string, value: string | undefined): void {
  if (value === undefined || value === '') Reflect.deleteProperty(e.attributes, name);
  else e.attributes[name] = value;
}

/** The test, a part or a section by identifier; null is the test itself. */
function ownerOf(test: XmlElement, ownerId: string | null): XmlElement | null {
  return ownerId === null ? test : findOwner(test, ownerId);
}

// ---- test feedback ---------------------------------------------------------------------------

export type TestFeedbackAccess = 'during' | 'atEnd';

export interface TestFeedbackEntry {
  /** `identifier`: the value of the outcome that shows this feedback. */
  readonly identifier: string;
  readonly outcomeIdentifier: string;
  readonly access: TestFeedbackAccess;
  readonly showHide: 'show' | 'hide';
  readonly title?: string;
  /** `null`: in the test; otherwise the identifier of the part it stands in. */
  readonly partId: string | null;
}

function toEntry(el: XmlElement, partId: string | null): TestFeedbackEntry {
  const title = attr(el, 'title');
  return {
    identifier: attr(el, 'identifier') ?? '',
    outcomeIdentifier: attr(el, 'outcome-identifier') ?? '',
    access: attr(el, 'access') === 'during' ? 'during' : 'atEnd',
    showHide: attr(el, 'show-hide') === 'hide' ? 'hide' : 'show',
    ...(title !== undefined ? { title } : {}),
    partId,
  };
}

/** All `qti-test-feedback` of the test and of its parts (info§5.157), in document order. */
export function readTestFeedback(test: XmlElement): TestFeedbackEntry[] {
  const out: TestFeedbackEntry[] = [];
  for (const c of test.children) {
    if (isQ(c, 'test-feedback')) out.push(toEntry(c, null));
    if (isQ(c, 'test-part')) {
      for (const f of kids(c, 'test-feedback')) out.push(toEntry(f, attr(c, 'identifier') ?? null));
    }
  }
  return out;
}

const feedbackEls = (test: XmlElement): Array<{ el: XmlElement; parent: XmlElement }> => [
  ...kids(test, 'test-feedback').map((el) => ({ el, parent: test })),
  ...kids(test, 'test-part').flatMap((p) =>
    kids(p, 'test-feedback').map((el) => ({ el, parent: p })),
  ),
];

/**
 * Sets the test feedback with `identifier` (info§5.157: access, outcome-identifier and show-hide
 * are required). An existing one keeps its content and is moved when `partId` changes; a new one
 * gets an empty `qti-content-body` with a paragraph. Returns the test unchanged when the part is
 * not found.
 */
export function setTestFeedback(test: XmlElement, entry: TestFeedbackEntry): XmlElement {
  const next = clone(test);
  const target = ownerOf(next, entry.partId);
  if (!target || (target !== next && !isQ(target, 'test-part'))) return test;
  const existing = feedbackEls(next).find((f) => attr(f.el, 'identifier') === entry.identifier);
  const el = existing?.el ?? mk('test-feedback', {}, [mk('content-body', {}, [block()])]);
  el.attributes['access'] = entry.access;
  el.attributes['outcome-identifier'] = entry.outcomeIdentifier;
  el.attributes['show-hide'] = entry.showHide;
  el.attributes['identifier'] = entry.identifier;
  setAttr(el, 'title', entry.title);
  if (existing && existing.parent !== target) {
    existing.parent.children = existing.parent.children.filter((c) => c !== el);
  }
  if (!existing || existing.parent !== target) insertInOrder(target, el);
  return next;
}

/** Removes the test feedback with `identifier`. */
export function removeTestFeedback(test: XmlElement, identifier: string): XmlElement {
  const next = clone(test);
  for (const { el, parent } of feedbackEls(next)) {
    if (attr(el, 'identifier') === identifier) {
      parent.children = parent.children.filter((c) => c !== el);
    }
  }
  return next;
}

/** The `qti-content-body` of an element, if it has one. */
const bodyOf = (el: XmlElement | undefined): XmlElement | undefined =>
  el ? kids(el, 'content-body')[0] : undefined;

/** Puts `nodes` into the `qti-content-body` of `el`, making it when it is missing. */
function setBody(el: XmlElement, nodes: readonly XmlNode[]): void {
  const copy = clone([...nodes]);
  const body = bodyOf(el);
  if (body) body.children = copy;
  else insertInOrder(el, mk('content-body', {}, copy));
}

const findFeedback = (test: XmlElement, identifier: string): XmlElement | undefined =>
  feedbackEls(test).find((f) => attr(f.el, 'identifier') === identifier)?.el;

/**
 * The content of a test feedback: the children of its `qti-content-body` (info§5.157; the body is
 * optional, so a feedback without one has no content). Empty for an unknown identifier.
 */
export function testFeedbackContent(test: XmlElement, identifier: string): readonly XmlNode[] {
  return bodyOf(findFeedback(test, identifier))?.children ?? [];
}

/** Replaces the content of a test feedback; the body is made when it is missing. */
export function setTestFeedbackContent(
  test: XmlElement,
  identifier: string,
  nodes: readonly XmlNode[],
): XmlElement {
  const next = clone(test);
  const el = findFeedback(next, identifier);
  if (!el) return test;
  setBody(el, nodes);
  return next;
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/**
 * Renames a test feedback and keeps its content. The outcome rules that name the feedback by its
 * identifier follow: an identifier `base-value` in a `qti-set-outcome-value` of the feedback's
 * outcome, and in a rule condition that reads that outcome, so the feedback still shows. Returns
 * the test unchanged when `from` is unknown, `to` is not an identifier or another test feedback
 * already has it.
 */
export function renameTestFeedback(test: XmlElement, from: string, to: string): XmlElement {
  if (from === to || !IDENTIFIER.test(to)) return test;
  const next = clone(test);
  const el = findFeedback(next, from);
  if (!el || findFeedback(next, to)) return test;
  el.attributes['identifier'] = to;
  const outcome = attr(el, 'outcome-identifier');
  const follow = (root: XmlElement): void => {
    for (const e of [root, ...allElements(root)]) {
      if (
        isQ(e, 'base-value') &&
        attr(e, 'base-type') === 'identifier' &&
        e.children.length === 1 &&
        e.children[0]?.kind === 'text' &&
        e.children[0].value.trim() === from
      ) {
        e.children = [text(to)];
      }
    }
  };
  const reads = (e: XmlElement): boolean =>
    allElements(e).some((x) => isQ(x, 'variable') && attr(x, 'identifier') === outcome);
  for (const op of kids(next, 'outcome-processing')) {
    for (const e of allElements(op)) {
      if (isQ(e, 'set-outcome-value') && attr(e, 'identifier') === outcome) follow(e);
      if ((isQ(e, 'outcome-if') || isQ(e, 'outcome-else-if')) && reads(kids(e)[0] ?? e)) {
        const cond = kids(e)[0];
        if (cond) follow(cond);
      }
    }
  }
  return next;
}

export interface TestFeedbackState {
  /** Outcome values now (test outcomes). */
  readonly outcomes: Readonly<Record<string, Value>>;
  /** Outcome processing has run at least once. */
  readonly outcomeProcessed: boolean;
  /** `submission-mode` of the current part; the part of the feedback wins when it has one. */
  readonly submissionMode?: 'individual' | 'simultaneous';
  /** Ended parts, by identifier. */
  readonly endedParts?: readonly string[];
  readonly testEnded?: boolean;
}

export interface TestFeedbackShown extends FeedbackVisibility {
  readonly entry: TestFeedbackEntry;
}

/**
 * Per test feedback whether it is shown, with the reason, using `feedbackVisibility`
 * (info§5.157, info§2.8.2). Document order, as `readTestFeedback`.
 */
export function testFeedbackVisibility(
  test: XmlElement,
  state: TestFeedbackState,
): TestFeedbackShown[] {
  return readTestFeedback(test).map((entry) => {
    const part = entry.partId === null ? undefined : ownerOf(test, entry.partId);
    const mode = part
      ? attr(part, 'submission-mode') === 'simultaneous'
        ? 'simultaneous'
        : 'individual'
      : (state.submissionMode ?? 'individual');
    const v = feedbackVisibility({
      kind: 'test',
      outcomeIdentifier: entry.outcomeIdentifier,
      identifier: entry.identifier,
      showHide: entry.showHide,
      outcomes: state.outcomes,
      access: entry.access,
      scope: entry.partId === null ? 'test' : 'part',
      submissionMode: mode,
      outcomeProcessed: state.outcomeProcessed,
      partEnded: entry.partId !== null && (state.endedParts ?? []).includes(entry.partId),
      testEnded: state.testEnded ?? false,
    });
    return { ...v, entry };
  });
}

// ---- rubric blocks ---------------------------------------------------------------------------

export type RubricView =
  'author' | 'candidate' | 'proctor' | 'scorer' | 'testConstructor' | 'tutor';

export interface RubricBlockEntry {
  /** `null`: on the test; otherwise the identifier of the part or section. */
  readonly ownerId: string | null;
  readonly index: number;
  readonly views: readonly string[];
  readonly use?: string;
  /** The single `qti-printed-variable` after the content body (info§5.130, info§5.160). */
  readonly printedVariable?: PrintedVariableSettings;
  readonly element: XmlElement;
}

export interface PrintedVariableSettings {
  readonly identifier: string;
  readonly format?: string;
  readonly base?: string;
  readonly index?: string;
  readonly powerForm?: boolean;
  readonly field?: string;
  readonly delimiter?: string;
  readonly mappingIndicator?: string;
}

const PV_ATTRS = [
  ['format', 'format'],
  ['base', 'base'],
  ['index', 'index'],
  ['field', 'field'],
  ['delimiter', 'delimiter'],
  ['mappingIndicator', 'mapping-indicator'],
] as const;

function readPrinted(el: XmlElement): PrintedVariableSettings | undefined {
  const pv = kids(el, 'printed-variable')[0];
  if (!pv) return undefined;
  const out: { -readonly [K in keyof PrintedVariableSettings]: PrintedVariableSettings[K] } = {
    identifier: attr(pv, 'identifier') ?? '',
  };
  for (const [key, name] of PV_ATTRS) {
    const v = attr(pv, name);
    if (v !== undefined) out[key] = v;
  }
  const power = attr(pv, 'power-form');
  if (power !== undefined) out.powerForm = parseXsBoolean(power) === true;
  return out;
}

function writePrinted(el: XmlElement, value: PrintedVariableSettings | null): void {
  el.children = el.children.filter((c) => !isQ(c, 'printed-variable'));
  if (!value) return;
  const pv = mk('printed-variable', { identifier: value.identifier });
  for (const [key, name] of PV_ATTRS) setAttr(pv, name, value[key]);
  if (value.powerForm !== undefined) pv.attributes['power-form'] = String(value.powerForm);
  el.children.push(pv);
}

/** The rubric blocks of the test, its parts and sections (info§5.130), in document order. */
export function readRubricBlocks(test: XmlElement): RubricBlockEntry[] {
  const out: RubricBlockEntry[] = [];
  const add = (owner: XmlElement, id: string | null): void => {
    kids(owner, 'rubric-block').forEach((el, index) => {
      const use = attr(el, 'use');
      const pv = readPrinted(el);
      out.push({
        ownerId: id,
        index,
        views: (attr(el, 'view') ?? '').split(/\s+/).filter(Boolean),
        ...(use !== undefined ? { use } : {}),
        ...(pv ? { printedVariable: pv } : {}),
        element: el,
      });
    });
  };
  add(test, null);
  for (const e of allElements(test)) {
    if (isQ(e, 'test-part') || isQ(e, 'assessment-section')) add(e, attr(e, 'identifier') ?? null);
  }
  return out;
}

/**
 * Adds a rubric block to the test, a part or a section, behind the existing ones (info§5.130:
 * `view` is required; `use` is `instructions`, `scoring`, `navigation` or an extension string).
 * `content` is the block content of its `qti-content-body` (default: one
 * empty paragraph).
 */
export function addRubricBlock(
  test: XmlElement,
  ownerId: string | null,
  views: readonly string[],
  content?: readonly XmlNode[],
  use?: string,
): XmlElement {
  const next = clone(test);
  const owner = ownerOf(next, ownerId);
  if (!owner || !childRanks(owner.name)?.has('qti-rubric-block')) return test;
  const el = mk('rubric-block', { view: views.join(' ') }, [
    mk('content-body', {}, content ? clone([...content]) : [block()]),
  ]);
  setAttr(el, 'use', use);
  insertInOrder(owner, el);
  return next;
}

/**
 * The content of a rubric block: the children of its `qti-content-body` (info§5.130). Empty for an
 * unknown block.
 */
export function rubricBlockContent(
  test: XmlElement,
  ownerId: string | null,
  index: number,
): readonly XmlNode[] {
  const owner = ownerOf(test, ownerId);
  return bodyOf(owner ? kids(owner, 'rubric-block')[index] : undefined)?.children ?? [];
}

/** Replaces the content of rubric block number `index` of the owner. */
export function setRubricBlockContent(
  test: XmlElement,
  ownerId: string | null,
  index: number,
  nodes: readonly XmlNode[],
): XmlElement {
  const next = clone(test);
  const owner = ownerOf(next, ownerId);
  const el = owner ? kids(owner, 'rubric-block')[index] : undefined;
  if (!el) return test;
  const body = bodyOf(el);
  if (body) body.children = clone([...nodes]);
  else el.children.unshift(mk('content-body', {}, clone([...nodes])));
  return next;
}

/** Changes the views (and `use`) of rubric block number `index` of the owner. */
export function setRubricBlock(
  test: XmlElement,
  ownerId: string | null,
  index: number,
  change: {
    views?: readonly string[];
    use?: string | null;
    /** Null removes it; it is the one printed variable after the content body. */
    printedVariable?: PrintedVariableSettings | null;
  },
): XmlElement {
  const next = clone(test);
  const owner = ownerOf(next, ownerId);
  const el = owner ? kids(owner, 'rubric-block')[index] : undefined;
  if (!el) return test;
  if (change.views) el.attributes['view'] = change.views.join(' ');
  if (change.use !== undefined) setAttr(el, 'use', change.use ?? undefined);
  if (change.printedVariable !== undefined) writePrinted(el, change.printedVariable);
  return next;
}

export function removeRubricBlock(
  test: XmlElement,
  ownerId: string | null,
  index: number,
): XmlElement {
  const next = clone(test);
  const owner = ownerOf(next, ownerId);
  const el = owner ? kids(owner, 'rubric-block')[index] : undefined;
  if (!owner || !el) return test;
  owner.children = owner.children.filter((c) => c !== el);
  return next;
}

// ---- copy a section into the test ------------------------------------------------------------

const STRUCTURE = [
  'test-part',
  'assessment-section',
  'assessment-section-ref',
  'assessment-item-ref',
];

/** The identifiers of parts, sections and item refs: unique in the whole test (TEST-04). */
export function structureIdentifiers(test: XmlElement): string[] {
  return [test, ...allElements(test)].flatMap((e) =>
    STRUCTURE.some((n) => isQ(e, n)) && attr(e, 'identifier') ? [attr(e, 'identifier') ?? ''] : [],
  );
}

export interface CopyIntoTestOptions {
  /** Maps the `href` of each item ref (and nested section ref) of the copy, e.g. to the test's folder. */
  readonly rebaseHref?: (href: string) => string;
}

export interface CopyIntoTestResult {
  readonly test: XmlElement;
  /** Identifiers that had to change (old -> new) because they were already in the test (TEST-04). */
  readonly renamed: ReadonlyMap<string, string>;
}

function freshIdentifier(base: string, taken: Set<string>): string {
  const stem = base.replace(/\./g, '_');
  if (!taken.has(stem)) return stem;
  for (let n = 2; ; n += 1) {
    const cand = `${stem}_${String(n)}`;
    if (!taken.has(cand)) return cand;
  }
}

/**
 * *Copy into this test* (ADR 0046 addition): replaces the `qti-assessment-section-ref` with the
 * identifier `refId` by a copy of `section` (the root of the referenced section file, info§5.11),
 * so the test no longer needs that file. The copy takes the identifier of the ref, which keeps
 * branch targets and section scores that name it valid. Other identifiers that collide with one
 * already in the test are renamed (TEST-04: unique in the test, no dot) and the `target` of the
 * branch rules inside the copy follows; the item ref `href`s go through `rebaseHref` (TEST-07).
 * Returns the test unchanged when the ref is not found.
 */
export function copyIntoTest(
  test: XmlElement,
  refId: string,
  section: XmlElement,
  options: CopyIntoTestOptions = {},
): CopyIntoTestResult {
  const none = { test, renamed: new Map<string, string>() };
  const next = clone(test);
  let parent: XmlElement | undefined;
  let ref: XmlElement | undefined;
  for (const e of [next, ...allElements(next)]) {
    const hit = e.children.find(
      (c): c is XmlElement => isQ(c, 'assessment-section-ref') && attr(c, 'identifier') === refId,
    );
    if (hit) {
      parent = e;
      ref = hit;
      break;
    }
  }
  if (!parent || !ref || !isQ(section, 'assessment-section')) return none;
  const copy = clone(section);
  const taken = new Set(structureIdentifiers(next).filter((id) => id !== refId));
  const renamed = new Map<string, string>();
  const sectionRootId = attr(copy, 'identifier');
  if (sectionRootId !== undefined && sectionRootId !== refId) renamed.set(sectionRootId, refId);
  copy.attributes['identifier'] = refId;
  taken.add(refId);
  for (const e of allElements(copy)) {
    if (!STRUCTURE.some((n) => isQ(e, n))) continue;
    const id = attr(e, 'identifier');
    if (id === undefined) continue;
    const fresh = freshIdentifier(id, taken);
    taken.add(fresh);
    if (fresh !== id) {
      renamed.set(id, fresh);
      e.attributes['identifier'] = fresh;
    }
  }
  for (const e of allElements(copy)) {
    if (isQ(e, 'branch-rule')) {
      const t = attr(e, 'target');
      const to = t === undefined ? undefined : renamed.get(t);
      if (to !== undefined) e.attributes['target'] = to;
    }
    const href = attr(e, 'href');
    if (
      options.rebaseHref &&
      href !== undefined &&
      (isQ(e, 'assessment-item-ref') || isQ(e, 'assessment-section-ref'))
    ) {
      e.attributes['href'] = options.rebaseHref(href);
    }
  }
  parent.children = parent.children.map((c) => (c === ref ? copy : c));
  return { test: next, renamed };
}

// ---- adaptive selection ----------------------------------------------------------------------

export interface AdaptiveRef {
  readonly identifier: string;
  readonly href: string;
}

/** The four refs of `qti-adaptive-selection` (info§5.5); only the engine is required. */
export interface AdaptiveSelection {
  readonly engine: AdaptiveRef;
  readonly settings?: AdaptiveRef;
  readonly usageData?: AdaptiveRef;
  readonly metadata?: AdaptiveRef;
}

const REF_NAMES = [
  ['engine', 'adaptive-engine-ref'],
  ['settings', 'adaptive-settings-ref'],
  ['usageData', 'usagedata-ref'],
  ['metadata', 'metadata-ref'],
] as const;

/** The adaptive selection of a section, or null. An engine ref that is missing reads as null. */
export function readAdaptiveSelection(
  test: XmlElement,
  sectionId: string,
): AdaptiveSelection | null {
  const section = findOwner(test, sectionId);
  const sel = section ? kids(section, 'adaptive-selection')[0] : undefined;
  if (!sel) return null;
  const read = (name: string): AdaptiveRef | undefined => {
    const r = kids(sel, name)[0];
    return r ? { identifier: attr(r, 'identifier') ?? '', href: attr(r, 'href') ?? '' } : undefined;
  };
  const engine = read('adaptive-engine-ref');
  if (!engine) return null;
  const settings = read('adaptive-settings-ref');
  const usageData = read('usagedata-ref');
  const metadata = read('metadata-ref');
  return {
    engine,
    ...(settings ? { settings } : {}),
    ...(usageData ? { usageData } : {}),
    ...(metadata ? { metadata } : {}),
  };
}

/**
 * Sets (or with null removes) the adaptive selection of a section. The XSD makes it an alternative
 * to `qti-selection` and `qti-ordering` (info§5.11), so setting it removes those two; removing it
 * leaves the section without selection.
 */
export function setAdaptiveSelection(
  test: XmlElement,
  sectionId: string,
  value: AdaptiveSelection | null,
): XmlElement {
  const next = clone(test);
  const section = findOwner(next, sectionId);
  if (!section || !isQ(section, 'assessment-section')) return test;
  section.children = section.children.filter((c) => !isQ(c, 'adaptive-selection'));
  if (value) {
    section.children = section.children.filter((c) => !isQ(c, 'selection') && !isQ(c, 'ordering'));
    const children = REF_NAMES.flatMap(([key, name]) => {
      const r = value[key];
      return r ? [mk(name, { identifier: r.identifier, href: r.href })] : [];
    });
    insertInOrder(section, mk('adaptive-selection', {}, children));
  }
  return next;
}

// ---- outcome declarations of the test --------------------------------------------------------

export interface TestOutcome {
  readonly identifier: string;
  readonly cardinality: 'single' | 'multiple' | 'ordered' | 'record';
  readonly baseType?: string;
  readonly interpretation?: string;
  readonly normalMinimum?: number;
  readonly normalMaximum?: number;
  readonly defaultValue?: readonly string[];
  /** One of the outcomes the standard test score makes and keeps (SCORE, MAXSCORE, ...). */
  readonly managed: boolean;
}

const MANAGED_IDS = /^(SCORE|MAXSCORE|PERCENT|FEEDBACK|CATEGORY_.*|SCORE_.*)$/;

/** The outcome declarations of the test itself (info§5.113). */
export function readTestOutcomes(test: XmlElement): TestOutcome[] {
  return kids(test, 'outcome-declaration').map((d) => {
    const id = attr(d, 'identifier') ?? '';
    const dv = kids(d, 'default-value')[0];
    const min = attr(d, 'normal-minimum');
    const max = attr(d, 'normal-maximum');
    const baseType = attr(d, 'base-type');
    const interpretation = attr(d, 'interpretation');
    return {
      identifier: id,
      cardinality: (attr(d, 'cardinality') ?? 'single') as TestOutcome['cardinality'],
      ...(baseType !== undefined ? { baseType } : {}),
      ...(interpretation !== undefined ? { interpretation } : {}),
      ...(min !== undefined && !Number.isNaN(Number(min)) ? { normalMinimum: Number(min) } : {}),
      ...(max !== undefined && !Number.isNaN(Number(max)) ? { normalMaximum: Number(max) } : {}),
      ...(dv
        ? {
            defaultValue: kids(dv, 'value').map((v) =>
              v.children.map((c) => (c.kind === 'text' ? c.value : '')).join(''),
            ),
          }
        : {}),
      managed: MANAGED_IDS.test(id),
    };
  });
}

/**
 * Sets an own outcome declaration of the test: replaces the one with the same identifier in place
 * (children it has besides the default value stay), or adds it after the last declaration, before
 * the time limits (XSD order). `base-type` is required unless the cardinality is `record`.
 */
export function setTestOutcome(
  test: XmlElement,
  outcome: Omit<TestOutcome, 'managed'>,
): XmlElement {
  const next = clone(test);
  let el = kids(next, 'outcome-declaration').find(
    (d) => attr(d, 'identifier') === outcome.identifier,
  );
  const fresh = el === undefined;
  el ??= mk('outcome-declaration', { identifier: outcome.identifier, cardinality: 'single' });
  el.attributes['cardinality'] = outcome.cardinality;
  setAttr(el, 'base-type', outcome.baseType);
  setAttr(el, 'interpretation', outcome.interpretation);
  setAttr(
    el,
    'normal-minimum',
    outcome.normalMinimum === undefined ? undefined : String(outcome.normalMinimum),
  );
  setAttr(
    el,
    'normal-maximum',
    outcome.normalMaximum === undefined ? undefined : String(outcome.normalMaximum),
  );
  el.children = el.children.filter((c) => !isQ(c, 'default-value'));
  if (outcome.defaultValue && outcome.defaultValue.length > 0) {
    insertInOrder(
      el,
      mk(
        'default-value',
        {},
        outcome.defaultValue.map((v) => mk('value', {}, [text(v)])),
      ),
    );
  }
  if (fresh) insertInOrder(next, el);
  return next;
}

/** The rules and elements of the test that mention an outcome, for "used by" before a delete. */
export function outcomeUsers(test: XmlElement, outcomeId: string): XmlElement[] {
  return allElements(test).filter(
    (e) =>
      ((isQ(e, 'variable') || isQ(e, 'set-outcome-value')) &&
        attr(e, 'identifier') === outcomeId) ||
      (isQ(e, 'test-feedback') && attr(e, 'outcome-identifier') === outcomeId) ||
      (isQ(e, 'test-variables') && attr(e, 'variable-identifier') === outcomeId),
  );
}

/** Removes the outcome declaration; the caller checks `outcomeUsers` first. */
export function removeTestOutcome(test: XmlElement, outcomeId: string): XmlElement {
  const next = clone(test);
  next.children = next.children.filter(
    (c) => !(isQ(c, 'outcome-declaration') && attr(c, 'identifier') === outcomeId),
  );
  return next;
}
