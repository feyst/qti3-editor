import { insertInOrder } from '../child-order';
import type { XmlElement, XmlNode } from '../xml/nodes';
import {
  allElements,
  clone,
  findFound,
  isQ,
  kids,
  mk,
  syncSectionScoreWeights,
} from './section-score';

/**
 * The standard test score of the test composer (ADR 0046 decision 3, ADR 0037 §2, ADR 0036).
 *
 * Outcome processing, after the section scores (which stay first):
 *   SCORE     = qti-sum(qti-test-variables SCORE)                    (info§2.11.2.x, info§7.39)
 *   MAXSCORE  = qti-sum(qti-outcome-maximum SCORE)                   (info§2.11.2.7; skipped items count, ADR 0036)
 *   PERCENT   = qti-divide(qti-product(100.0, SCORE), MAXSCORE)      (percent only; MAXSCORE 0 gives NULL, info§2.11.3.19)
 *   CATEGORY_<c> = qti-sum(qti-test-variables SCORE, include-category c)
 *   FEEDBACK  = qti-outcome-condition: highest threshold first, `gte` on SCORE (PERCENT for percent)
 * `weighted` adds `weight-identifier="WEIGHT"` to the test variables and the outcome maximum (info§7.39.1).
 *
 * `readTestScore` recognises exactly this form (it rebuilds it and compares); anything else is
 * "own rules" (null). All functions are pure.
 */

export interface TestScoreFeedback {
  readonly threshold: number;
  /** The identifier of the `qti-test-feedback`, kept as the key of its content. */
  readonly identifier: string;
  readonly title: string;
  /** `access` of the feedback (info§5.157): after outcome processing, or when the part/test ends. Default `atEnd`. */
  readonly access?: 'atEnd' | 'during';
  /** Where the feedback stands: `null` (default) in the test, or the identifier of a part. */
  readonly partId?: string | null;
  /** `show-hide` (default `show`). */
  readonly showHide?: 'show' | 'hide';
}

export interface TestScoreSettings {
  readonly kind: 'sum' | 'percent';
  readonly weighted: boolean;
  readonly categories: readonly string[];
  /** Highest threshold first (the order of the rule; `readTestScore` returns it so). */
  readonly feedback: readonly TestScoreFeedback[];
  /** The test has no outcome processing of its own (apart from section scores). */
  readonly empty?: true;
}

const WEIGHT = 'WEIGHT';
const num = (n: number): string => String(n);

function tv(weighted: boolean, category?: string): XmlElement {
  return mk('test-variables', {
    'variable-identifier': 'SCORE',
    ...(category !== undefined ? { 'include-category': category } : {}),
    ...(weighted ? { 'weight-identifier': WEIGHT } : {}),
  });
}

const setValue = (id: string, expr: XmlElement): XmlElement =>
  mk('set-outcome-value', { identifier: id }, [expr]);
const variable = (id: string): XmlElement => mk('variable', { identifier: id });
const text = (value: string): XmlNode => ({ kind: 'text', value });

function feedbackCondition(s: TestScoreSettings): XmlElement {
  const v = s.kind === 'percent' ? 'PERCENT' : 'SCORE';
  const sorted = [...s.feedback].sort((a, b) => b.threshold - a.threshold);
  return mk(
    'outcome-condition',
    {},
    sorted.map((f, i) =>
      mk(i === 0 ? 'outcome-if' : 'outcome-else-if', {}, [
        mk('gte', {}, [
          variable(v),
          mk('base-value', { 'base-type': 'float' }, [text(num(f.threshold))]),
        ]),
        setValue('FEEDBACK', mk('base-value', { 'base-type': 'identifier' }, [text(f.identifier)])),
      ]),
    ),
  );
}

/** The rules of the standard form (without section scores). */
function standardRules(s: TestScoreSettings): XmlElement[] {
  const rules = [
    setValue('SCORE', mk('sum', {}, [tv(s.weighted)])),
    setValue(
      'MAXSCORE',
      mk('sum', {}, [
        mk('outcome-maximum', {
          'outcome-identifier': 'SCORE',
          ...(s.weighted ? { 'weight-identifier': WEIGHT } : {}),
        }),
      ]),
    ),
  ];
  if (s.kind === 'percent') {
    rules.push(
      setValue(
        'PERCENT',
        mk('divide', {}, [
          mk('product', {}, [
            mk('base-value', { 'base-type': 'float' }, [text('100.0')]),
            variable('SCORE'),
          ]),
          variable('MAXSCORE'),
        ]),
      ),
    );
  }
  for (const c of s.categories) {
    rules.push(setValue(`CATEGORY_${c}`, mk('sum', {}, [tv(s.weighted, c)])));
  }
  if (s.feedback.length > 0) rules.push(feedbackCondition(s));
  return rules;
}

/** Whitespace-insensitive canonical text of an element, to compare forms. */
function norm(n: XmlNode): string {
  if (n.kind === 'text') return n.value.trim();
  if (n.kind !== 'element') return '';
  const attrs = Object.entries(n.attributes)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v ?? ''}`)
    .join(' ');
  return `<${n.name} ${attrs}>${n.children.map(norm).join('')}</>`;
}

const textOf = (e: XmlElement): string =>
  e.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();

interface Placed {
  readonly el: XmlElement;
  readonly parent: XmlElement;
  readonly partId: string | null;
}

/** The `qti-test-feedback` of FEEDBACK, in the test and in its parts. */
function placedFeedbacks(test: XmlElement): Placed[] {
  const of = (parent: XmlElement, partId: string | null): Placed[] =>
    kids(parent, 'test-feedback')
      .filter((f) => f.attributes['outcome-identifier'] === 'FEEDBACK')
      .map((el) => ({ el, parent, partId }));
  return [
    ...of(test, null),
    ...kids(test, 'test-part').flatMap((p) => of(p, p.attributes['identifier'] ?? null)),
  ];
}

/** The feedback branches of the rule that sets FEEDBACK, as thresholds with identifiers. */
function readFeedbackRule(
  cond: XmlElement,
): Array<{ threshold: number; identifier: string }> | null {
  const out: Array<{ threshold: number; identifier: string }> = [];
  const branches = kids(cond);
  for (const b of branches) {
    if (!isQ(b, 'outcome-if') && !isQ(b, 'outcome-else-if')) return null;
    const [test, set] = kids(b);
    const [a, bv] = test ? kids(test) : [];
    const id = set ? kids(set)[0] : undefined;
    if (!a || !bv || !id) return null;
    const threshold = Number(textOf(bv));
    if (Number.isNaN(threshold)) return null;
    out.push({ threshold, identifier: textOf(id) });
  }
  return out;
}

/** The settings of a test, or null for own rules. */
export function readTestScore(test: XmlElement): TestScoreSettings | null {
  const op = kids(test, 'outcome-processing')[0];
  const sectionConditions = new Set<XmlElement>(findFound(test).map((f) => f.condition));
  const rest = op ? kids(op).filter((c) => !sectionConditions.has(c)) : [];
  if (rest.length === 0) {
    return { kind: 'sum', weighted: false, categories: [], feedback: [], empty: true };
  }
  const placed = new Map(
    placedFeedbacks(test).map((f) => [f.el.attributes['identifier'] ?? '', f]),
  );
  let kind: 'sum' | 'percent' = 'sum';
  let weighted = false;
  const categories: string[] = [];
  let feedback: TestScoreFeedback[] = [];
  for (const r of rest) {
    if (r.name === 'qti-outcome-condition') {
      const parsed = readFeedbackRule(r);
      if (!parsed) return null;
      feedback = parsed.map((p) => {
        const f = placed.get(p.identifier);
        return {
          ...p,
          title: f?.el.attributes['title'] ?? '',
          access: f?.el.attributes['access'] === 'during' ? 'during' : 'atEnd',
          partId: f?.partId ?? null,
          showHide: f?.el.attributes['show-hide'] === 'hide' ? 'hide' : 'show',
        };
      });
      continue;
    }
    const id = r.name === 'qti-set-outcome-value' ? r.attributes['identifier'] : undefined;
    if (id === 'PERCENT') kind = 'percent';
    else if (id === 'SCORE') {
      const t = allElements(r).find((e) => isQ(e, 'test-variables'));
      weighted = t?.attributes['weight-identifier'] === WEIGHT;
    } else if (id?.startsWith('CATEGORY_')) categories.push(id.slice('CATEGORY_'.length));
  }
  const settings: TestScoreSettings = { kind, weighted, categories, feedback };
  const expected = standardRules(settings).map(norm).join('|');
  return expected === rest.map(norm).join('|') ? settings : null;
}

const MANAGED = (id: string): boolean =>
  id === 'SCORE' ||
  id === 'MAXSCORE' ||
  id === 'PERCENT' ||
  id === 'FEEDBACK' ||
  id.startsWith('CATEGORY_');

/**
 * Writes the standard test score: declarations (kept when they exist, made when missing, removed
 * when no longer needed), the rules after the section scores, and the `qti-test-feedback` elements
 * (the content of one whose identifier stays is kept). Then the weights of the section scores follow.
 */
export function writeTestScore(test: XmlElement, settings: TestScoreSettings): XmlElement {
  const next = clone(test);
  const ids = ['SCORE', 'MAXSCORE', ...(settings.kind === 'percent' ? ['PERCENT'] : [])]
    .concat(settings.categories.map((c) => `CATEGORY_${c}`))
    .concat(settings.feedback.length > 0 ? ['FEEDBACK'] : []);
  const existing = new Map(
    kids(next, 'outcome-declaration').flatMap((d) =>
      d.attributes['identifier'] ? [[d.attributes['identifier'], d] as const] : [],
    ),
  );
  // declarations
  next.children = next.children.filter(
    (c) =>
      !(
        isQ(c, 'outcome-declaration') &&
        MANAGED(c.attributes['identifier'] ?? '') &&
        !ids.includes(c.attributes['identifier'] ?? '')
      ),
  );
  let at = 0;
  next.children.forEach((c, i) => {
    if (isQ(c, 'outcome-declaration') || isQ(c, 'context-declaration')) at = i + 1;
  });
  const fresh = ids
    .filter((id) => !existing.has(id))
    .map((id) =>
      mk('outcome-declaration', {
        identifier: id,
        cardinality: 'single',
        'base-type': id === 'FEEDBACK' ? 'identifier' : 'float',
      }),
    );
  next.children.splice(at, 0, ...fresh);
  // rules
  let op = kids(next, 'outcome-processing')[0];
  if (!op) {
    op = mk('outcome-processing');
    let pos = next.children.length;
    next.children.forEach((c, i) => {
      if (isQ(c, 'test-part')) pos = i + 1;
    });
    next.children.splice(pos, 0, op);
  }
  const sections = new Set<XmlElement>(findFound(next).map((f) => f.condition));
  op.children = [
    ...op.children.filter((c) => sections.has(c as XmlElement)),
    ...standardRules(settings),
  ];
  // test feedback (in the test or in a part; the content of one whose identifier stays is kept)
  const old = new Map(
    placedFeedbacks(next).map((f) => [f.el.attributes['identifier'] ?? '', f.el]),
  );
  for (const f of placedFeedbacks(next)) {
    f.parent.children = f.parent.children.filter((c) => c !== f.el);
  }
  for (const f of [...settings.feedback].sort((a, b) => b.threshold - a.threshold)) {
    const keep = old.get(f.identifier);
    const el =
      keep ?? mk('test-feedback', {}, [mk('content-body', {}, [{ ...mk('p'), name: 'p' }])]);
    el.attributes['access'] = f.access ?? 'atEnd';
    el.attributes['outcome-identifier'] = 'FEEDBACK';
    el.attributes['identifier'] = f.identifier;
    el.attributes['show-hide'] = f.showHide ?? 'show';
    if (f.title) el.attributes['title'] = f.title;
    else Reflect.deleteProperty(el.attributes, 'title');
    const part =
      f.partId == null
        ? undefined
        : kids(next, 'test-part').find((p) => p.attributes['identifier'] === f.partId);
    insertInOrder(part ?? next, el);
  }
  return syncSectionScoreWeights(next);
}

const itemRef = (test: XmlElement, id: string): XmlElement | undefined =>
  allElements(test).find((e) => isQ(e, 'assessment-item-ref') && e.attributes['identifier'] === id);

/** Whether any item reference carries a `WEIGHT`. */
export function testHasWeights(test: XmlElement): boolean {
  return allElements(test).some((e) => isQ(e, 'weight') && e.attributes['identifier'] === WEIGHT);
}

/**
 * Sets (or with `null` removes) `qti-weight identifier="WEIGHT"` of an item reference, at its XSD
 * place (after `qti-variable-mapping`, before `qti-template-default`). It does not switch
 * `weighted` of the test score: do that with `writeTestScore` (see `testHasWeights`).
 */
export function setItemWeight(
  test: XmlElement,
  itemRefId: string,
  value: number | null,
): XmlElement {
  const next = clone(test);
  const ref = itemRef(next, itemRefId);
  if (!ref) return test;
  ref.children = ref.children.filter(
    (c) => !(isQ(c, 'weight') && c.attributes['identifier'] === WEIGHT),
  );
  if (value !== null) {
    const after = [
      'pre-condition',
      'branch-rule',
      'item-session-control',
      'time-limits',
      'variable-mapping',
      'weight',
    ];
    let pos = 0;
    ref.children.forEach((c, i) => {
      if (c.kind === 'element' && after.some((n) => isQ(c, n))) pos = i + 1;
    });
    ref.children.splice(pos, 0, mk('weight', { identifier: WEIGHT, value: num(value) }));
  }
  return next;
}

/** Every category of the item references, in order of first use. */
export function testCategories(test: XmlElement): string[] {
  const out: string[] = [];
  for (const e of allElements(test)) {
    if (!isQ(e, 'assessment-item-ref')) continue;
    for (const c of (e.attributes['category'] ?? '').split(/\s+/)) {
      if (c && !out.includes(c)) out.push(c);
    }
  }
  return out;
}
