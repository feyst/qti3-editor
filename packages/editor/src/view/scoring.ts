import {
  createElement,
  rp,
  text,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { elementsOf } from './interactions/model';
import { defaultScoring, SCORING_MODES, type ScoringMode } from './interactions/scoringModel';
import {
  appendHintRules,
  ATTEMPT_FEEDBACK,
  completionRule,
  dropUnusedAttemptFeedback,
  endBlockId,
  hasHintRules,
  hintRule,
  isGuardGroup,
  isAttemptReset,
  isHintRule,
  stripHintRules,
  type HintButton,
} from './scoringHints';
import { insertInItemOrder } from './itemChildren';

/**
 * The scoring of the item follows its interactions (ADR 0029): one question gets the standard
 * template, several questions get one recognisable response processing, an item nobody scores by
 * machine gets `external-scored`. Own response processing is never touched.
 *
 * This module only works on the child list of `qti-assessment-item` (the part `writeItem` writes);
 * it is called after the declarations are in step. It writes only when the interactions or their
 * response declarations differ from the item that was opened, so opening and saving an item the
 * author did not change leaves its scoring byte for byte as it was.
 */

export type ScoringForm = 'none' | 'template' | 'standard' | 'custom' | 'external';

export interface ScoringInfo {
  form: ScoringForm;
  /** The maximum score is known (otherwise the UI says "maximum unknown"). */
  maxKnown: boolean;
  /** i18n keys of what changed in this write (`editor.scoring.notice.*`). */
  notices: string[];
  /** Response identifiers of interactions that no rule of a custom response processing mentions. */
  unreferenced: string[];
  /** Range rules whose correct response lies outside [lo, hi] (the form stays recognised). */
  rangeOutside: string[];
  /** MAXSCORE differs from the sum of the rules; nothing is changed until the scoring is rewritten. */
  maxMismatch: { found: number; computed: number } | null;
  /** The points scored by a person could not be divided over the questions: kept on the first one. */
  split: { total: number; question: string } | null;
}

export interface ScoredInteraction {
  id: string;
  xml: XmlElement;
  /** Editor state of the object: `scoring`, `points`, `range` (see `interactions/scoringModel.ts`). */
  state?: Readonly<Record<string, unknown>>;
  // ---- 3c endattempt ----
  /** An end attempt button: a feedback block `HINT_<id>` follows it ("shows a hint"). */
  hint?: boolean;
  /** An end attempt button with a feedback block `END_<id>`: feedback after pressing it (B3). */
  end?: boolean;
}

const RULE_SCORE = 'SCORE';

const TEMPLATES = ['match_correct', 'map_response', 'map_response_point'] as const;
type TemplateName = (typeof TEMPLATES)[number];

/** Interactions a person scores: no rule, no key. */
const EXTERNAL = new Set([
  'qti-extended-text-interaction',
  'qti-drawing-interaction',
  'qti-upload-interaction',
]);

export const isExternalInteraction = (name: string): boolean => EXTERNAL.has(name);

// ---- XML helpers --------------------------------------------------------------------------------

const isEl = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && (name === undefined || n.name === name);

const q = (name: string, attrs: Record<string, string> = {}, kids: XmlNode[] = []): XmlElement =>
  createElement(name as 'qti-value', attrs as never, kids as never);

const textNode = (v: string): XmlNode => text(v);

/** A structural signature: names, sorted attributes and children; blanks and comments ignored. */
function sig(n: XmlNode): string {
  if (n.kind === 'text') return n.value.trim() === '' ? '' : JSON.stringify(n.value.trim());
  if (n.kind !== 'element') return '';
  const attrs = Object.entries(n.attributes)
    .filter((e): e is [string, string] => e[1] !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  return `<${n.name} ${attrs}>${n.children.map(sig).join('')}</>`;
}

const meaningful = (el: XmlElement): XmlNode[] =>
  el.children.filter((c) => c.kind === 'element' || (c.kind === 'text' && c.value.trim() !== ''));

const variable = (id: string) => q('qti-variable', { identifier: id });
const float = (v: string) => q('qti-base-value', { 'base-type': 'float' }, [textNode(v)]);
const setScore = (value: XmlElement) =>
  q('qti-set-outcome-value', { identifier: RULE_SCORE }, [value]);
const sumScore = (term: XmlElement) => setScore(q('qti-sum', {}, [variable(RULE_SCORE), term]));

const zeroing = () => setScore(float('0'));
const condition = (test: XmlElement, action: XmlElement) =>
  q('qti-response-condition', {}, [q('qti-response-if', {}, [test, action])]);

export type RuleKind = 'area' | 'mapping' | 'correct' | 'rounded';

/** A tolerance the author chose (ADR 0029 section 2, "marge"): `exact` is no margin. */
export interface MarginChoice {
  mode: 'absolute' | 'relative';
  /** One number (symmetric) or two, as written in `tolerance`. */
  tolerance: string;
  includeLower?: boolean;
  includeUpper?: boolean;
}

/** Decimals of a typed key (`12.5` is 1, `12` is 0); 2 for a computed key (ADR 0029 section 2d). */
export function decimalsOf(key: string | null): number {
  if (key === null) return 2;
  const m = /^\s*[-+]?\d*\.(\d+)\s*$/.exec(key);
  return m?.[1] ? m[1].length : 0;
}

function rule(kind: RuleKind, id: string, n = 1, digits = 2): XmlElement {
  if (kind === 'correct') {
    return condition(
      q('qti-match', {}, [variable(id), q('qti-correct', { identifier: id })]),
      sumScore(float(fmt(n))),
    );
  }
  if (kind === 'rounded') {
    // info 2.11.3.4: compare floats rounded; `decimalPlaces` is written because the default is figures.
    return condition(
      q('qti-equal-rounded', { 'rounding-mode': 'decimalPlaces', figures: String(digits) }, [
        q('qti-correct', { identifier: id }),
        variable(id),
      ]),
      sumScore(float(fmt(n))),
    );
  }
  const map = kind === 'area' ? 'qti-map-response-point' : 'qti-map-response';
  const mapped = q(map, { identifier: id });
  // Points for a right answer on a picture (select point, position object): the area mapping
  // gives at most its upper bound (1 in the standard form of ADR 0030), times n (info§2.11.3.16).
  return condition(
    q('qti-not', {}, [q('qti-is-null', {}, [variable(id)])]),
    sumScore(kind === 'area' && n !== 1 ? q('qti-product', {}, [float(fmt(n)), mapped]) : mapped),
  );
}

// ---- 3c scoring choice (overige.md section 3, 5.2, 5.4) ------------------------------------------

/** The scoring of a question: the author's choice, else the kind's default (a rule that exists wins over "none"). */
function modeOf(i: ScoredInteraction, children: readonly XmlNode[]): ScoringMode {
  const chosen = i.state?.['scoring'];
  const picked = SCORING_MODES.find((m) => m === chosen);
  if (picked) return picked;
  const fallback = defaultScoring(i.xml.name);
  return fallback === 'none' && ruleKindOf(responseDecl(children, i.id)) !== null
    ? 'auto'
    : fallback;
}

const isExternalMode = (m: ScoringMode | undefined): boolean =>
  m === 'human' || m === 'externalMachine';

/** Points the author set for a question that a person or another system scores. */
const explicitPoints = (i: ScoredInteraction): number | null => {
  const n = i.state?.['points'];
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Points the author set for an automatically scored question (n of match, range, margin, rounded). */
const autoPoints = (i: ScoredInteraction): number | null => {
  const n = i.state?.['points'];
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
};

/** `[lo, hi]` of the slider range the author chose, or `null`. */
function rangeOfState(i: ScoredInteraction): [number, number] | null {
  const r = i.state?.['range'];
  return Array.isArray(r) &&
    r.length === 2 &&
    typeof r[0] === 'number' &&
    typeof r[1] === 'number' &&
    r[0] <= r[1]
    ? [r[0], r[1]]
    : null;
}

/** The range rule of ADR 0029 section 2: `and(gte(R, lo), lte(R, hi))` adds `n` points. */
function rangeRule(id: string, lo: number, hi: number, baseType: string, n: number): XmlElement {
  const bound = (v: number) =>
    q('qti-base-value', { 'base-type': baseType }, [textNode(String(v))]);
  return condition(
    q('qti-and', {}, [
      q('qti-gte', {}, [variable(id), bound(lo)]),
      q('qti-lte', {}, [variable(id), bound(hi)]),
    ]),
    sumScore(float(fmt(n))),
  );
}

/** The margin rule of ADR 0029 section 2: `equal[tolerance](correct(R), R)` adds `n` points. */
function marginRule(id: string, m: MarginChoice, n: number): XmlElement {
  const attrs: Record<string, string> = { 'tolerance-mode': m.mode, tolerance: m.tolerance };
  if (m.includeLower === false) attrs['include-lower-bound'] = 'false';
  if (m.includeUpper === false) attrs['include-upper-bound'] = 'false';
  return condition(
    q('qti-equal', attrs, [q('qti-correct', { identifier: id }), variable(id)]),
    sumScore(float(fmt(n))),
  );
}

/** The margin the author chose in Properties (`state.margin`), or `null` (no margin). */
function marginOfState(i: ScoredInteraction): MarginChoice | null {
  const m = i.state?.['margin'];
  if (typeof m !== 'object' || m === null) return null;
  const r = m as Record<string, unknown>;
  const mode = r['mode'];
  const tol = r['tolerance'];
  if ((mode !== 'absolute' && mode !== 'relative') || typeof tol !== 'string') return null;
  if (!validTolerance(tol)) return null;
  return {
    mode,
    tolerance: tol.trim(),
    ...(r['includeLower'] === false ? { includeLower: false } : {}),
    ...(r['includeUpper'] === false ? { includeUpper: false } : {}),
  };
}

/** One or two non-negative numbers separated by white space (ADR 0018 nr. 7-10). */
export function validTolerance(t: string): boolean {
  const parts = t.trim().split(/\s+/);
  return (
    (parts.length === 1 || parts.length === 2) &&
    parts.every((p) => p !== '' && Number.isFinite(Number(p)) && Number(p) >= 0)
  );
}

/**
 * What the opened item says about who scores this question: `external-scored` on `SCORE_<rid>`, or
 * on `SCORE` when the item has one question (its points). Without it, "scored automatically" and
 * "not scored" are read from the rules (`readRuleScoring`). `null`: the default of its kind.
 */
export function readScoringState(
  root: XmlElement,
  xml: XmlElement,
  questions: number,
): { scoring: ScoringMode; points?: number } | null {
  const id = xml.attributes['response-identifier'] ?? '';
  const outcomes = elementsOf(root, 'qti-outcome-declaration').filter(
    (o) => o.attributes['external-scored'] !== undefined,
  );
  const others = elementsOf(root, 'qti-response-declaration')
    .map((r) => r.attributes['identifier'] ?? '')
    .filter((r) => r !== id);
  const exact = outcomes.find((o) => o.attributes['identifier'] === `SCORE_${id}`);
  // `SCORE_<rid>_<n>` (a clash) only when it is not another question's own `SCORE_<rid>`.
  const own =
    exact ??
    outcomes.find((o) => {
      const name = o.attributes['identifier'] ?? '';
      return (
        new RegExp(`^SCORE_${id.replaceAll(/\W/g, '\\$&')}_\\d+$`).test(name) &&
        !others.some((r) => name === `SCORE_${r}` || name.startsWith(`SCORE_${r}_`))
      );
    });
  const total = outcomes.find((o) => o.attributes['identifier'] === RULE_SCORE);
  const decl = own ?? (total && totalCovers(root, xml) ? total : undefined);
  if (!decl) return readRuleScoring(root, xml);
  const scoring = decl.attributes['external-scored'] === 'human' ? 'human' : 'externalMachine';
  const n = Number(decl.attributes['normal-maximum']);
  const known = decl.attributes['normal-maximum'] !== undefined && Number.isFinite(n);
  return { scoring, ...(known && (own || questions === 1) ? { points: n } : {}) };
}

/** Every interaction in the body, a stage's objects included. */
function interactionsIn(el: XmlElement): XmlElement[] {
  return el.children.flatMap((c) =>
    c.kind !== 'element'
      ? []
      : c.attributes['response-identifier'] !== undefined && c.name.endsWith('-interaction')
        ? [c, ...interactionsIn(c)]
        : interactionsIn(c),
  );
}

/**
 * Does `external-scored` on `SCORE` (the one total of the item) say something about this question?
 * - A question a person scores by default: yes.
 * - One a rule can check: only when no rule scores anything, so the whole item is scored outside.
 * - One that is not scored by default (a video, a custom question): only when the item has nothing
 *   else the total can be for. A hint button is never scored.
 */
function totalCovers(root: XmlElement, xml: XmlElement): boolean {
  const fallback = defaultScoring(xml.name);
  if (fallback === 'human') return true;
  if (fallback === 'auto') return recognise(root.children, []).form === 'none';
  return (
    xml.name !== 'qti-end-attempt-interaction' &&
    interactionsIn(root).every((i) => defaultScoring(i.name) === 'none')
  );
}

/**
 * The scoring of a question without `external-scored`, where it differs from the default of its kind:
 * the author chose "scored automatically" for a long answer, or "not scored" for any question. QTI has
 * no mark for "not scored": the question has no rule while the item is scored by the editor's own
 * form, or the item has no response processing and no SCORE at all. Own rules and adaptive items say
 * nothing about it (ADR 0029 section 4).
 */
function readRuleScoring(root: XmlElement, xml: XmlElement): { scoring: ScoringMode } | null {
  const id = xml.attributes['response-identifier'];
  const fallback = defaultScoring(xml.name);
  if (id === undefined || fallback === 'none') return null;
  const { children } = root;
  if (parseXsBoolean(root.attributes['adaptive']) === true && !hasHintRules(children)) return null;
  const known = recognise(
    children,
    elementsOf(root, 'qti-response-declaration').map((r) => r.attributes['identifier'] ?? ''),
  );
  if (known.form === 'custom') return null;
  const ruled =
    known.form === 'template' ? id === 'RESPONSE' : known.rules.some((r) => r.id === id);
  if (ruled) return fallback === 'auto' ? null : { scoring: 'auto' };
  if (known.form === 'none' && outcomeDecl(children, RULE_SCORE)) return null;
  // A question that is still without a key has no rule either: that is not a choice.
  if (fallback === 'auto' && !ruleKindOf(responseDecl(children, id), hasComputedKey(children, id)))
    return null;
  return { scoring: 'none' };
}

/**
 * What an opened item says about the points and the margin of an automatically scored question
 * (the standard form, ADR 0029 section 2): `points` only when other than 1, `margin` when the
 * rule is a tolerance. `null` when there is nothing to show.
 */
export function readAutoState(
  root: XmlElement,
  xml: XmlElement,
): { points?: number; margin?: MarginChoice } | null {
  const id = xml.attributes['response-identifier'];
  if (id === undefined) return null;
  const known = recognise(root.children, [id]);
  if (known.form !== 'standard') return null;
  const found = known.rules.find((r) => r.id === id);
  if (!found || found.kind === 'mapping') return null;
  const out: { points?: number; margin?: MarginChoice } = {};
  if (found.n !== 1) out.points = found.n;
  if (found.kind === 'margin') {
    const test = meaningful(meaningful(found.element)[0] as XmlElement)[0];
    const a = test && isEl(test) ? test.attributes : {};
    out.margin = {
      mode: a['tolerance-mode'] === 'relative' ? 'relative' : 'absolute',
      tolerance: (a['tolerance'] ?? '').trim(),
      ...(parseXsBoolean(a['include-lower-bound']) === false ? { includeLower: false } : {}),
      ...(parseXsBoolean(a['include-upper-bound']) === false ? { includeUpper: false } : {}),
    };
  }
  return Object.keys(out).length > 0 ? out : null;
}

// ---- reading the declarations -------------------------------------------------------------------

const responseDecl = (children: readonly XmlNode[], id: string): XmlElement | undefined =>
  children.find(
    (c): c is XmlElement =>
      isEl(c, 'qti-response-declaration') && c.attributes['identifier'] === id,
  );

const outcomeDecl = (children: readonly XmlNode[], id: string): XmlElement | undefined =>
  children.find(
    (c): c is XmlElement => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === id,
  );

/** The rule an interaction's declaration asks for (ADR 0029 section 2), or `null` without a key. */
export function ruleKindOf(decl: XmlElement | undefined, computedKey = false): RuleKind | null {
  if (!decl) return null;
  if (decl.attributes['base-type'] === 'point' && elementsOf(decl, 'qti-area-mapping').length > 0)
    return 'area';
  if (elementsOf(decl, 'qti-mapping').length > 0) return 'mapping';
  const correct = elementsOf(decl, 'qti-correct-response')[0];
  const keyed = (correct && elementsOf(correct, 'qti-value').length > 0) || computedKey;
  if (!keyed) return null;
  // ADR 0029 section 2d: a single float is compared rounded, never with match.
  return decl.attributes['base-type'] === 'float' && decl.attributes['cardinality'] === 'single'
    ? 'rounded'
    : 'correct';
}

/** A key that template processing sets (`qti-set-correct-response`, ADR 0029 sections 2d and 3). */
export function hasComputedKey(children: readonly XmlNode[], id: string): boolean {
  const walk = (n: XmlNode): boolean =>
    n.kind === 'element' &&
    ((n.name === 'qti-set-correct-response' && n.attributes['identifier'] === id) ||
      n.children.some(walk));
  return children.some((c) => isEl(c, 'qti-template-processing') && walk(c));
}

/** The values of the typed key of a response declaration, `null` without a key. */
export function typedKey(decl: XmlElement | undefined): string[] | null {
  const correct = decl ? elementsOf(decl, 'qti-correct-response')[0] : undefined;
  if (!correct) return null;
  return elementsOf(correct, 'qti-value').map((v) =>
    v.children
      .map((c) => (c.kind === 'text' ? c.value : ''))
      .join('')
      .trim(),
  );
}

const num = (v: string | undefined, fallback = 0): number => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) ? n : fallback;
};

/**
 * The highest score of one response (ADR 0029 section 3); `null` when it has no upper limit or
 * cannot be computed (a positive default value without `upper-bound`).
 */
export function maxOf(
  kind: RuleKind | 'range' | 'margin',
  decl: XmlElement | undefined,
  interaction: XmlElement,
  points = 1,
): number | null {
  if (kind === 'correct' || kind === 'range' || kind === 'margin' || kind === 'rounded')
    return points;
  const mapping = decl
    ? (elementsOf(decl, kind === 'area' ? 'qti-area-mapping' : 'qti-mapping')[0] ?? null)
    : null;
  if (!mapping) return 1;
  const entries = elementsOf(mapping, kind === 'area' ? 'qti-area-map-entry' : 'qti-map-entry').map(
    (e) => num(e.attributes['mapped-value']),
  );
  const defaultValue = num(mapping.attributes['default-value']);
  const upper = mapping.attributes['upper-bound'];
  const times = kind === 'area' ? points : 1;
  // The upper-bound bounds the result of the mapping (info§5.88.2, info§5.5.2): it is the maximum
  // only when the mapping can reach it.
  const bound = upper !== undefined && Number.isFinite(Number(upper)) ? Number(upper) : null;
  const bounded = (highest: number): number =>
    (bound === null ? highest : Math.min(bound, highest)) * times;
  if (defaultValue > 0) return bound === null ? null : bound * times;
  const cardinality = decl?.attributes['cardinality'];
  if (cardinality !== 'multiple' && cardinality !== 'ordered')
    return bounded(Math.max(0, defaultValue, ...entries));
  const limit = num(
    interaction.attributes['max-choices'] ?? interaction.attributes['max-associations'],
    0,
  );
  const positive = entries.filter((v) => v > 0).sort((a, b) => b - a);
  return bounded((limit > 0 ? positive.slice(0, limit) : positive).reduce((a, b) => a + b, 0));
}

// ---- recognising the response processing --------------------------------------------------------

/**
 * A scoring rule the editor knows. `n` is the number of points of a match, range or margin rule
 * (ADR 0029: float n > 0; the editor writes 1 itself and keeps any other n it reads).
 */
type Known = {
  kind: RuleKind | 'range' | 'margin';
  id: string;
  element: XmlElement;
  n: number;
  /** Decimals of a `rounded` rule. */
  d?: number;
};

interface Recognised {
  form: 'none' | 'template' | 'standard' | 'custom';
  template?: TemplateName;
  rules: Known[];
  /** `qti-lookup-outcome-value` rules after the scoring rules (kept as they are, not in MAXSCORE). */
  lookups: XmlNode[];
  /** Feedback conditions after the lookups (kept as they are). */
  tail: XmlNode[];
}

const templateOf = (rpEl: XmlElement): TemplateName | null => {
  const uri = rpEl.attributes['template'];
  if (uri === undefined || meaningful(rpEl).length > 0) return null;
  return TEMPLATES.find((t) => uri === `${rp.RPTEMPLATE_BASE}${t}.xml`) ?? null;
};

const mentionsScore = (n: XmlNode): boolean =>
  n.kind === 'element' &&
  ((n.name === 'qti-set-outcome-value' && n.attributes['identifier'] === RULE_SCORE) ||
    n.children.some(mentionsScore));

const POINTS_TYPES = new Set(['float', 'integer']);

/** The points `n` of a `qti-base-value` (float or integer, n > 0), else `null`. */
function pointsOf(el: XmlElement | undefined): number | null {
  if (!el || el.name !== 'qti-base-value' || !POINTS_TYPES.has(el.attributes['base-type'] ?? ''))
    return null;
  const n = Number(
    el.children
      .map((c) => (c.kind === 'text' ? c.value : ''))
      .join('')
      .trim(),
  );
  return Number.isFinite(n) && n > 0 ? n : null;
}

const textOfEl = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();

const idOfVariable = (el: XmlNode | undefined, name = 'qti-variable'): string | undefined =>
  el && isEl(el, name) ? el.attributes['identifier'] : undefined;

/**
 * One scoring condition of the standard form (ADR 0029 section 2): match (with n points), mapping,
 * area mapping, range and tolerance. Anything else is not a scoring rule of the editor.
 */
function knownRule(el: XmlElement, ids: readonly string[]): Known | null {
  if (el.name !== 'qti-response-condition') return null;
  const parts = meaningful(el);
  const only = parts[0];
  if (parts.length !== 1 || !only || !isEl(only, 'qti-response-if')) return null;
  const [test, action] = meaningful(only);
  if (!test || !action || !isEl(test) || !isEl(action, 'qti-set-outcome-value')) return null;
  if (action.attributes['identifier'] !== RULE_SCORE) return null;
  const sum = meaningful(action)[0];
  if (!sum || !isEl(sum, 'qti-sum')) return null;
  const [self, term] = meaningful(sum);
  if (!self || sig(self) !== sig(variable(RULE_SCORE)) || !term || !isEl(term)) return null;

  const operands = meaningful(test).filter((c): c is XmlElement => isEl(c));
  const known = (kind: Known['kind'], id: string | undefined, n = 1): Known | null =>
    id !== undefined && ids.includes(id) ? { kind, id, element: el, n } : null;

  if (test.name === 'qti-match') {
    const id = idOfVariable(operands[0]);
    const n = pointsOf(term);
    if (id !== undefined && n !== null && idOfVariable(operands[1], 'qti-correct') === id)
      return known('correct', id, n);
  }
  if (test.name === 'qti-not') {
    const inner = operands[0];
    const id = inner && isEl(inner, 'qti-is-null') ? idOfVariable(meaningful(inner)[0]) : undefined;
    for (const [mapName, kind] of [
      ['qti-map-response', 'mapping'],
      ['qti-map-response-point', 'area'],
    ] as const) {
      if (id !== undefined && term.name === mapName && term.attributes['identifier'] === id)
        return known(kind, id);
    }
    // `qti-product(n, map-response-point(R))`: the area mapping times the points for a right answer.
    const [factor, inner2] = term.name === 'qti-product' ? meaningful(term) : [];
    const n = pointsOf(factor && isEl(factor) ? factor : undefined);
    if (
      id !== undefined &&
      n !== null &&
      meaningful(term).length === 2 &&
      inner2 &&
      isEl(inner2, 'qti-map-response-point') &&
      inner2.attributes['identifier'] === id
    )
      return known('area', id, n);
  }
  if (test.name === 'qti-and') {
    const [gte, lte] = operands;
    const id = gte ? idOfVariable(meaningful(gte)[0]) : undefined;
    const n = pointsOf(term);
    // Exactly `gte(R, lo)` and `lte(R, hi)` with constants: anything wider is the author's own.
    const bounded = (op: XmlElement | undefined, name: string): boolean => {
      const kids = op ? meaningful(op) : [];
      const bound = kids[1];
      return (
        op?.name === name &&
        operands.length === 2 &&
        kids.length === 2 &&
        idOfVariable(kids[0]) === id &&
        bound !== undefined &&
        isEl(bound, 'qti-base-value') &&
        Number.isFinite(Number(textOfEl(bound)))
      );
    };
    if (id !== undefined && n !== null && bounded(gte, 'qti-gte') && bounded(lte, 'qti-lte'))
      return known('range', id, n);
  }
  if (test.name === 'qti-equal' && test.attributes['tolerance-mode'] !== undefined) {
    const id = idOfVariable(operands[1]);
    const n = pointsOf(term);
    const mode = test.attributes['tolerance-mode'];
    const allowed = new Set([
      'tolerance-mode',
      'tolerance',
      'include-lower-bound',
      'include-upper-bound',
    ]);
    if (
      id !== undefined &&
      n !== null &&
      operands.length === 2 &&
      (mode === 'absolute' || mode === 'relative') &&
      validTolerance(test.attributes['tolerance'] ?? '') &&
      Object.keys(test.attributes).every((a) => allowed.has(a)) &&
      idOfVariable(operands[0], 'qti-correct') === id
    )
      return known('margin', id, n);
  }
  if (test.name === 'qti-equal-rounded') {
    const id = idOfVariable(operands[1]);
    const n = pointsOf(term);
    const figures = Number(test.attributes['figures']);
    if (
      id !== undefined &&
      n !== null &&
      operands.length === 2 &&
      test.attributes['rounding-mode'] === 'decimalPlaces' &&
      Number.isInteger(figures) &&
      figures >= 0 &&
      idOfVariable(operands[0], 'qti-correct') === id
    ) {
      const k = known('rounded', id, n);
      return k ? { ...k, d: figures } : null;
    }
  }
  return null;
}

/** A lookup of the score: exactly one child, `qti-variable SCORE`; the outcome has a table. */
function isLookup(el: XmlElement, children: readonly XmlNode[]): boolean {
  if (el.name !== 'qti-lookup-outcome-value') return false;
  const id = el.attributes['identifier'];
  const kids = meaningful(el);
  const target = outcomeDecl(children, id ?? '');
  return (
    id !== undefined &&
    id !== RULE_SCORE &&
    id !== 'MAXSCORE' &&
    kids.length === 1 &&
    sig(kids[0] as XmlNode) === sig(variable(RULE_SCORE)) &&
    target !== undefined &&
    target.attributes['external-scored'] === undefined &&
    elementsOf(target, 'qti-interpolation-table').length > 0
  );
}

/** What the response processing is, against the response identifiers of the item. */
export function recognise(children: readonly XmlNode[], ids: readonly string[]): Recognised {
  const none: Recognised = { form: 'none', rules: [], lookups: [], tail: [] };
  const custom: Recognised = { ...none, form: 'custom' };
  const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  if (!rpEl) return none;
  if (rpEl.attributes['template'] !== undefined) {
    const template = templateOf(rpEl);
    return template ? { ...none, form: 'template', template } : custom;
  }
  // ---- 3c endattempt ---- only hint and completion rules: nothing scores automatically
  const all = meaningful(rpEl);
  if (all.length > 0 && all.every((p) => isHintRule(p) || isGuardGroup(p)))
    return { ...none, tail: all };
  const [first, ...rest] = all;
  if (!first || sig(first) !== sig(zeroing())) return custom;
  const rules: Known[] = [];
  const lookups: XmlNode[] = [];
  const tail: XmlNode[] = [];
  const seen = new Set<string>();
  for (const part of rest) {
    if (!isEl(part)) return custom;
    const known = lookups.length === 0 && tail.length === 0 ? knownRule(part, ids) : null;
    if (known) {
      if (seen.has(known.id)) return custom;
      seen.add(known.id);
      rules.push(known);
    } else if (tail.length === 0 && isLookup(part, children)) lookups.push(part);
    else if (part.name === 'qti-response-condition' && !mentionsScore(part)) tail.push(part);
    else if (isAnswerFeedbackCopy(part, ids)) tail.push(part);
    // Try again (ADR 0029 section 2c): the answer feedback starts empty at every submission.
    else if (isAttemptReset(part)) tail.push(part);
    else return custom;
  }
  return { form: 'standard', rules, lookups, tail };
}

// ---- writing ------------------------------------------------------------------------------------

function outcome(
  id: string,
  attrs: Record<string, string>,
  defaultValue: string | null,
): XmlElement {
  return q(
    'qti-outcome-declaration',
    { identifier: id, cardinality: 'single', 'base-type': 'float', ...attrs },
    defaultValue === null
      ? []
      : [q('qti-default-value', {}, [q('qti-value', {}, [textNode(defaultValue)])])],
  );
}

/** Sets or removes an attribute of the outcome declaration `id`, creating it when it is missing. */
function putOutcome(
  children: XmlNode[],
  id: string,
  edit: (decl: XmlElement) => XmlElement,
  fresh: () => XmlElement,
): void {
  const at = children.findIndex(
    (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === id,
  );
  if (at < 0) {
    insertInItemOrder(children, edit(fresh()));
    return;
  }
  const decl = children[at];
  if (decl && isEl(decl)) children[at] = edit(decl);
}

const withAttr = (el: XmlElement, name: string, value: string | null): XmlElement => {
  const attributes = { ...el.attributes };
  if (value === null) Reflect.deleteProperty(attributes, name);
  else attributes[name] = value;
  return { ...el, attributes };
};

const withDefault = (el: XmlElement, value: string | null): XmlElement => {
  const rest = el.children.filter((c) => !isEl(c, 'qti-default-value'));
  return {
    ...el,
    children:
      value === null
        ? rest
        : [q('qti-default-value', {}, [q('qti-value', {}, [textNode(value)])]), ...rest],
  };
};

/**
 * The template-location to keep when the template is written again (ADR 0049 point 4, info§4.6.2):
 * the same template keeps it; the local copy `rptemplates/<old>.xml` follows a new template name;
 * another address for another template is dropped.
 */
export function keptLocation(children: XmlNode[], name: string): string | undefined {
  const old = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  const loc = old?.attributes['template-location'];
  const was = old?.attributes['template'];
  if (!loc || !was) return undefined;
  if (rp.rpTemplateName(was) === name) return loc;
  const local = /^(.*\/)?rptemplates\/[A-Za-z0-9_]+\.xml$/.exec(loc);
  return local ? `${local[1] ?? ''}rptemplates/${name}.xml` : undefined;
}

function setRp(children: XmlNode[], next: XmlElement | null): void {
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  if (next === null) {
    if (at >= 0) children.splice(at, 1);
  } else if (at >= 0) children[at] = next;
  else insertInItemOrder(children, next);
}

const fmt = (n: number): string => String(Math.round(n * 1e6) / 1e6);

/**
 * Adds the lookup of the score into outcome `id` (`qti-lookup-outcome-value` with `qti-variable
 * SCORE`, info§5.87) to the response processing the editor writes (ADR 0029 section 2.3): after the
 * scoring rules and the other lookups, before the feedback rules. A template has no room for it,
 * so it is first written out as the standard form that does the same (match: 1 point, mapping,
 * area mapping). The declaration of `id` must have its interpolation table already (that is what
 * makes the lookup recognised).
 *
 * Returns the form the response processing had: `template` (now the standard form, without
 * MAXSCORE: the caller writes it), `standard`, or `null` when it is not the editor's (own rules,
 * none): then nothing is changed and the caller adds a Look up rule of its own.
 */
export function addScoreLookup(children: XmlNode[], id: string): 'template' | 'standard' | null {
  const ids = children
    .filter((c): c is XmlElement => isEl(c, 'qti-response-declaration'))
    .map((c) => c.attributes['identifier'] ?? '');
  const known = recognise(children, ids);
  const lookup = q('qti-lookup-outcome-value', { identifier: id }, [variable(RULE_SCORE)]);
  if (known.form === 'template') {
    if (!ids.includes('RESPONSE')) return null;
    const kind: RuleKind =
      known.template === 'map_response'
        ? 'mapping'
        : known.template === 'map_response_point'
          ? 'area'
          : 'correct';
    setRp(
      children,
      q('qti-response-processing', {}, [zeroing(), rule(kind, 'RESPONSE', 1), lookup]),
    );
    return 'template';
  }
  if (known.form !== 'standard' || known.rules.length === 0) return null;
  if (known.lookups.some((l) => isEl(l) && l.attributes['identifier'] === id)) return 'standard';
  setRp(
    children,
    q('qti-response-processing', {}, [
      zeroing(),
      ...known.rules.map((r) => r.element),
      ...known.lookups,
      lookup,
      ...known.tail,
    ]),
  );
  return 'standard';
}

export interface SyncOptions {
  adaptive: boolean;
  interactions: readonly ScoredInteraction[];
  /** Response identifiers of the interactions of the opened item (rules of removed ones are dropped). */
  previousIds?: readonly string[];
  /** How many interactions of the opened item were scored by a person. */
  previousExternal?: number;
  /** The interactions or their response declarations differ from the opened item. */
  changed: boolean;
  /** `adaptive` of the opened item (a switch to adaptive without hint buttons makes the scoring custom). */
  adaptiveBefore?: boolean;
  // ---- 3c endattempt ----
  /** The hint buttons, their purpose or their count-attempt, or `adaptive` differ from the opened item. */
  hintsChanged?: boolean;
  /** Never write a response processing template (used when the hint rules follow the standard form). */
  noTemplate?: boolean;
}

const textOf0 = (el: XmlElement | undefined): string => {
  const value = el ? elementsOf(el, 'qti-default-value')[0] : undefined;
  const v = value ? elementsOf(value, 'qti-value')[0] : undefined;
  return v
    ? v.children
        .map((c) => (c.kind === 'text' ? c.value : ''))
        .join('')
        .trim()
    : '';
};

/** lo and hi of a range rule (`and(gte(R, lo), lte(R, hi))`). */
function rangeBounds(rule: XmlElement): [number | null, number | null] {
  const test = rule.children
    .filter((c): c is XmlElement => isEl(c, 'qti-response-if'))[0]
    ?.children.filter((c): c is XmlElement => isEl(c))[0];
  const [gte, lte] = (test?.children ?? []).filter((c): c is XmlElement => isEl(c));
  const bound = (op: XmlElement | undefined): number | null => {
    const base = op?.children.filter((c): c is XmlElement => isEl(c, 'qti-base-value'))[0];
    const n = Number(
      base?.children
        .map((c) => (c.kind === 'text' ? c.value : ''))
        .join('')
        .trim(),
    );
    return base && Number.isFinite(n) ? n : null;
  };
  return [bound(gte), bound(lte)];
}

const declKeyNumber = (decl: XmlElement): number | null => {
  const value = elementsOf(elementsOf(decl, 'qti-correct-response')[0] ?? decl, 'qti-value')[0];
  const n = Number(
    value?.children
      .map((c) => (c.kind === 'text' ? c.value : ''))
      .join('')
      .trim(),
  );
  return value && Number.isFinite(n) ? n : null;
};

/** The sum of the maxima of the recognised rules (ADR 0029 section 3); `null` when unbounded. */
function ruleTotal(
  children: readonly XmlNode[],
  rules: readonly Known[],
  interactions: readonly ScoredInteraction[],
): number | null {
  let total = 0;
  for (const r of rules) {
    const interaction = interactions.find((i) => i.id === r.id);
    const max = maxOf(
      r.kind,
      responseDecl(children, r.id),
      interaction?.xml ?? ({} as XmlElement),
      r.n,
    );
    if (max === null) return null;
    total += max;
  }
  return total;
}

/**
 * A hint rule without its guard (`if H: FEEDBACK := multiple(FEEDBACK, HINT_H)`) adds the hint
 * again at every attempt; it is rewritten with the guard of ADR 0029 section 2a.
 */
function upgradeHints(children: XmlNode[], info: ScoringInfo): void {
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  const rpEl = children[at];
  if (!rpEl || !isEl(rpEl)) return;
  const upgraded: boolean[] = [];
  const next = rpEl.children.map((part) => {
    if (!isEl(part, 'qti-response-condition')) return part;
    const only = meaningful(part);
    const branch = only[0];
    if (only.length !== 1 || !branch || !isEl(branch, 'qti-response-if')) return part;
    const [test, action] = meaningful(branch);
    if (!test || !action || !isEl(test, 'qti-variable') || !isEl(action, 'qti-set-outcome-value'))
      return part;
    if (action.attributes['identifier'] !== 'FEEDBACK') return part;
    const multiple = meaningful(action)[0];
    const [self, hint] = multiple && isEl(multiple, 'qti-multiple') ? meaningful(multiple) : [];
    if (!self || sig(self) !== sig(variable('FEEDBACK')) || !hint || !isEl(hint, 'qti-base-value'))
      return part;
    upgraded.push(true);
    const guard = q('qti-and', {}, [
      test,
      q('qti-or', {}, [
        q('qti-is-null', {}, [variable('FEEDBACK')]),
        q('qti-not', {}, [q('qti-member', {}, [hint, variable('FEEDBACK')])]),
      ]),
    ]);
    return q('qti-response-condition', {}, [q('qti-response-if', {}, [guard, action])]);
  });
  if (upgraded.length === 0) return;
  children[at] = { ...rpEl, children: next };
  info.notices.push('editor.scoring.notice.hintGuard');
}

/** The scoring form of the item as it stands. */
export function formOf(children: readonly XmlNode[], ids: readonly string[]): ScoringForm {
  const known = recognise(children, ids);
  if (known.form === 'custom') return 'custom';
  if (known.form === 'none') {
    return outcomeDecl(children, RULE_SCORE)?.attributes['external-scored'] ? 'external' : 'none';
  }
  return known.form;
}

/**
 * Brings the response processing and the score declarations in step with the interactions. Works
 * on `children` in place. Never touches an adaptive item or a response processing it does not
 * recognise (ADR 0029 section 4).
 */
export function syncScoring(children: XmlNode[], inputOptions: SyncOptions): ScoringInfo {
  // ---- 3c endattempt ---- a change of the hint buttons counts as a change of the interactions
  const options: SyncOptions = inputOptions.hintsChanged
    ? { ...inputOptions, changed: true }
    : inputOptions;
  const { interactions } = options;
  const ids = interactions.map((i) => i.id);
  const before = recognise(children, [...new Set([...ids, ...(options.previousIds ?? [])])]);
  const info: ScoringInfo = {
    form: 'none',
    maxKnown: true,
    notices: [],
    unreferenced: [],
    rangeOutside: [],
    maxMismatch: null,
    split: null,
  };
  const finish = (): ScoringInfo => {
    info.form = formOf(children, ids);
    const scoreDecl = outcomeDecl(children, RULE_SCORE);
    info.maxKnown =
      info.form === 'standard'
        ? outcomeDecl(children, 'MAXSCORE') !== undefined
        : info.form === 'external'
          ? scoreDecl?.attributes['normal-maximum'] !== undefined
          : true;
    if (info.form === 'standard') {
      const known = recognise(children, ids);
      for (const r of known.rules) {
        if (r.kind !== 'range') continue;
        const [lo, hi] = rangeBounds(r.element);
        const decl = responseDecl(children, r.id);
        const key = decl ? declKeyNumber(decl) : null;
        if (lo !== null && hi !== null && key !== null && (key < lo || key > hi))
          info.rangeOutside.push(r.id);
      }
      const total = ruleTotal(children, known.rules, interactions);
      const found = Number(
        (outcomeDecl(children, 'MAXSCORE') ? textOf0(outcomeDecl(children, 'MAXSCORE')) : '') ||
          NaN,
      );
      if (total !== null && Number.isFinite(found) && Math.abs(found - total) > 1e-9)
        info.maxMismatch = { found, computed: total };
    }
    if (info.form === 'custom') {
      const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
      const body = rpEl ? JSON.stringify(rpEl) : '';
      info.unreferenced = ids.filter(
        (id) => !body.includes(`"identifier":"${id}"`) && responseDecl(children, id) !== undefined,
      );
    }
    return info;
  };

  // Not adaptive: a try again that was turned off leaves no unused declaration (section 2c).
  if (!options.adaptive) dropUnusedAttemptFeedback(children);
  if (options.adaptive) {
    // Try again after a wrong answer (ADR 0029 section 2c): a standard form of its own.
    const retry = retryOf(children);
    if (retry) {
      syncRetry(children, options, info, retry);
      return finish();
    }
    // Adaptive items keep their response processing; only a hint rule without its guard is mended.
    if (options.changed) upgradeHints(children, info);
    // ---- 3c endattempt ---- hint buttons added, removed or changed: the hint rules follow (2a).
    // Also when the rules are missing, as after "try again" is turned off.
    // A changed question changes the scoring in front of them, as long as they are the editor's own.
    if (
      options.hintsChanged ||
      (options.interactions.some(isHintButton) &&
        (!hasHintRules(children) || (options.changed && hintRulesAreStandard(children, options))))
    )
      syncHintRules(children, options, info);
    // ADR 0029 section 1: an adaptive item without hint buttons has rules of its own.
    if (!interactions.some((i) => i.xml.name === 'qti-end-attempt-interaction')) {
      if (options.adaptiveBefore === false)
        info.notices.push('editor.scoring.notice.adaptiveCustom');
      const done = finish();
      done.form = 'custom';
      return done;
    }
    return finish();
  }
  // ---- 3c endattempt ---- not adaptive any more: the hint rules of the adaptive form go.
  if (options.hintsChanged && hasHintRules(children)) {
    // The rules of feedback after pressing (B3) come back with the feedback rules; only the
    // hint and completion rules of the adaptive form are worth a notice.
    const rpBefore = JSON.stringify(children.find((c) => isEl(c, 'qti-response-processing')));
    const adaptiveRules = rpBefore.includes('"HINT_') || rpBefore.includes('"completionStatus"');
    if (stripHintRules(children) && adaptiveRules)
      info.notices.push('editor.scoring.notice.hintsRemoved');
  }
  if (before.form === 'custom' || !options.changed) return finish();
  const priorMismatch = (() => {
    const total = ruleTotal(children, before.rules, interactions);
    const found = Number(textOf0(outcomeDecl(children, 'MAXSCORE')) || NaN);
    return (
      before.form === 'standard' &&
      total !== null &&
      Number.isFinite(found) &&
      Math.abs(found - total) > 1e-9
    );
  })();

  const modes = new Map(interactions.map((i) => [i.id, modeOf(i, children)]));
  const external = interactions.filter((i) => isExternalMode(modes.get(i.id)));
  const automatic = interactions.filter((i) => modes.get(i.id) === 'auto');
  // Rules the editor cannot make itself (a range, a margin, other points than 1) are kept as read.
  const keptRules = new Map(
    before.rules
      .filter((r) => r.kind === 'range' || r.kind === 'margin' || r.kind === 'rounded' || r.n !== 1)
      .map((r) => [r.id, r]),
  );
  const planned = automatic.flatMap(
    (i): { i: ScoredInteraction; kind: RuleKind | 'range' | 'margin'; n: number }[] => {
      const kept = keptRules.get(i.id);
      const decl = responseDecl(children, i.id);
      const kind = ruleKindOf(decl, hasComputedKey(children, i.id));
      const chosenRange = rangeOfState(i);
      const keyed = kind === 'correct' || kind === 'rounded';
      // Points the author set, else those of the rule as read, else 1 (ADR 0029 section 2).
      const n = autoPoints(i) ?? (kept && kept.kind !== 'mapping' ? kept.n : 1);
      if (marginOfState(i) && keyed) return [{ i, kind: 'margin', n }];
      if (chosenRange && keyed) return [{ i, kind: 'range', n }];
      if (kept?.kind === 'range' && i.state?.['range'] !== null && !chosenRange)
        return [{ i, kind: 'range', n }];
      if (kept?.kind === 'margin' && i.state?.['margin'] !== null && keyed)
        return [{ i, kind: 'margin', n }];
      return kind ? [{ i, kind, n }] : [];
    },
  );

  // ---- external scoring (section 5) ----
  const scoreBefore = outcomeDecl(children, RULE_SCORE);
  const externalBefore = scoreBefore?.attributes['external-scored'] !== undefined;
  const splitBefore = children.filter(
    (c): c is XmlElement =>
      isEl(c, 'qti-outcome-declaration') &&
      (c.attributes['identifier'] ?? '').startsWith('SCORE_') &&
      c.attributes['external-scored'] !== undefined,
  );
  const onlyExternal = external.length > 0 && planned.length === 0 && automatic.length === 0;
  const mixed = external.length > 0 && !onlyExternal;
  // Outcomes `SCORE_<rid>` of questions that are gone, or that are scored with SCORE again.
  const wanted = new Map<string, string>();
  if (mixed) {
    const taken = new Set(
      children
        .filter((c): c is XmlElement => isEl(c, 'qti-outcome-declaration'))
        .map((c) => c.attributes['identifier'] ?? ''),
    );
    for (const e of external) {
      const existing = splitBefore.find((o) => o.attributes['identifier'] === `SCORE_${e.id}`);
      let name = `SCORE_${e.id}`;
      if (!existing) {
        for (let n = 2; taken.has(name); n += 1) name = `SCORE_${e.id}_${String(n)}`;
        taken.add(name);
      }
      wanted.set(e.id, name);
    }
  }
  for (const old of splitBefore) {
    const name = old.attributes['identifier'] ?? '';
    if ([...wanted.values()].includes(name)) continue;
    const at = children.indexOf(old);
    if (at >= 0) children.splice(at, 1);
  }
  // Outcomes of questions that already had one stay as they are; new ones get 1 point, except the
  // move from SCORE (one total for everything) to SCORE_<rid> (below).
  const points = (o: XmlElement | undefined): number | null => {
    const n = Number(o?.attributes['normal-maximum']);
    return o?.attributes['normal-maximum'] !== undefined && Number.isFinite(n) ? n : null;
  };
  const oldTotal = points(scoreBefore);
  const fresh = [...wanted].filter(
    ([id]) => !splitBefore.some((o) => o.attributes['identifier'] === wanted.get(id)),
  );
  for (const [index, [id, name]] of fresh.entries()) {
    let normal: string | null = '1';
    if (externalBefore && splitBefore.length === 0 && oldTotal !== null) {
      // From "everything is scored by a person" to a mix: keep the author's total (ADR 0029 section 5).
      if (oldTotal === external.length) normal = '1';
      else if (external.length === 1) normal = fmt(oldTotal);
      else if (index === 0) {
        normal = fmt(oldTotal);
        info.split = { total: oldTotal, question: id };
      } else normal = null;
    }
    putOutcome(
      children,
      name,
      (d) => {
        const marked = withAttr(d, 'external-scored', 'human');
        return withAttr(marked, 'normal-maximum', normal);
      },
      () => outcome(name, {}, null),
    );
  }
  // Who scores each question and its points, as the author chose (overige.md section 3).
  if (mixed) {
    for (const e of external) {
      const name = wanted.get(e.id);
      if (!name) continue;
      const pts = explicitPoints(e);
      const by = modes.get(e.id) === 'externalMachine' ? 'externalMachine' : 'human';
      putOutcome(
        children,
        name,
        (d) =>
          withAttr(
            pts === null ? d : withAttr(d, 'normal-maximum', fmt(pts)),
            'external-scored',
            by,
          ),
        () => outcome(name, {}, null),
      );
    }
  }
  // The first automatically scored question moves `external-scored` from SCORE to SCORE_<rid>.
  if (mixed && externalBefore) info.notices.push('editor.scoring.notice.externalMoved');
  // The last one gone: the SCORE_<rid> outcomes go back into SCORE.
  if (onlyExternal && splitBefore.length > 0)
    info.notices.push('editor.scoring.notice.externalMerged');

  if (onlyExternal) {
    // The total: the sum of the points of the questions (merged back), or what the author had,
    // plus 1 for every question added; 1 per question for a new item.
    let total: number | null;
    if (splitBefore.length > 0) {
      const found = external.map((e) =>
        points(
          splitBefore.find((o) => (o.attributes['identifier'] ?? '').startsWith(`SCORE_${e.id}`)),
        ),
      );
      total = found.every((v): v is number => v !== null) ? found.reduce((a, b) => a + b, 0) : null;
    } else if (externalBefore && oldTotal !== null) {
      const previous = options.previousExternal ?? 0;
      total =
        oldTotal === previous
          ? external.length
          : oldTotal + Math.max(0, external.length - previous);
    } else total = external.length;
    if (external.some((e) => explicitPoints(e) !== null)) {
      // The author's points per question; for the others what the opened item says, else 1 (new).
      const parts = external.map((e): number | null => {
        const own = explicitPoints(e);
        if (own !== null) return own;
        if (splitBefore.length > 0)
          return points(
            splitBefore.find((o) => (o.attributes['identifier'] ?? '').startsWith(`SCORE_${e.id}`)),
          );
        if (externalBefore) return external.length === 1 ? oldTotal : null;
        return 1;
      });
      total = parts.every((v): v is number => v !== null) ? parts.reduce((a, b) => a + b, 0) : null;
    }
    const by = external.some((e) => modes.get(e.id) === 'human') ? 'human' : 'externalMachine';
    const text = total === null ? null : fmt(total);
    putOutcome(
      children,
      RULE_SCORE,
      (d) =>
        withDefault(withAttr(withAttr(d, 'external-scored', by), 'normal-maximum', text), null),
      () => outcome(RULE_SCORE, {}, null),
    );
    if (text === null) ensureMaxScoreOff(children);
    else
      putOutcome(
        children,
        'MAXSCORE',
        (d) => withDefault(d, text),
        () => outcome('MAXSCORE', {}, text),
      );
    // Feedback rules after the scoring stay where they are; without any, no response processing.
    if (before.tail.length === 0) setRp(children, null);
    return finish();
  }

  // ---- automatic scoring ----
  const single =
    !options.noTemplate &&
    interactions.length === 1 &&
    interactions[0]?.id === 'RESPONSE' &&
    automatic.length === 1 &&
    // A point response without an area mapping has nothing to score yet: no template, no rule.
    !(
      planned.length === 0 &&
      responseDecl(children, 'RESPONSE')?.attributes['base-type'] === 'point'
    ) &&
    external.length === 0 &&
    before.tail.length === 0 &&
    before.lookups.length === 0 &&
    // A template does exactly what one rule says: match with 1 point, mapping, area mapping.
    planned.every(
      (p) => p.kind === 'mapping' || ((p.kind === 'area' || p.kind === 'correct') && p.n === 1),
    );

  if (interactions.length === 0) {
    if (before.form === 'standard' || before.form === 'template') setRp(children, null);
    return finish();
  }

  const ensureScore = (edit: (d: XmlElement) => XmlElement) => {
    putOutcome(children, RULE_SCORE, edit, () => outcome(RULE_SCORE, {}, '0'));
  };

  if (single) {
    const kind = planned[0]?.kind;
    const name: TemplateName =
      kind === 'area'
        ? 'map_response_point'
        : kind === 'mapping'
          ? 'map_response'
          : 'match_correct';
    if (before.form === 'standard') info.notices.push('editor.scoring.notice.standardToTemplate');
    const uri = `${rp.RPTEMPLATE_BASE}${name}.xml`;
    const location = keptLocation(children, name);
    setRp(
      children,
      q(
        'qti-response-processing',
        location ? { template: uri, 'template-location': location } : { template: uri },
      ),
    );
    // The response processing sets SCORE: never `external-scored` on it; its default stays.
    // A template declares no maximum, so SCORE carries it (ADR 0029 section 3, addendum): a test's
    // qti-outcome-maximum then knows it (info§2.11.2.7). Unbounded or 0: no normal-maximum.
    const first = planned[0];
    const size = first
      ? maxOf(first.kind, responseDecl(children, first.i.id), first.i.xml, first.n)
      : null;
    ensureScore((d) =>
      withAttr(
        withAttr(d, 'external-scored', null),
        'normal-maximum',
        // info§4.5.7: a positive value; 0 (nothing to score) gets no attribute.
        size === null || size <= 0 ? null : fmt(size),
      ),
    );
    return finish();
  }

  // The standard form: zeroing, one rule per keyed response in document order, then feedback.
  const rules = planned.map((p) => {
    const kept = keptRules.get(p.i.id);
    const decl = responseDecl(children, p.i.id);
    if (p.kind === 'range') {
      const chosen = rangeOfState(p.i);
      const old = kept?.kind === 'range' ? rangeBounds(kept.element) : null;
      if (
        kept &&
        old &&
        p.n === kept.n &&
        (!chosen || (old[0] === chosen[0] && old[1] === chosen[1]))
      )
        return kept.element;
      if (chosen)
        return rangeRule(
          p.i.id,
          chosen[0],
          chosen[1],
          decl?.attributes['base-type'] ?? 'integer',
          p.n,
        );
    }
    if (p.kind === 'margin') {
      const chosen = marginOfState(p.i);
      if (chosen) return marginRule(p.i.id, chosen, p.n);
      if (kept?.kind === 'margin' && kept.n === p.n) return kept.element;
    }
    const digits = decimalsOf(
      hasComputedKey(children, p.i.id) ? null : (typedKey(decl)?.[0] ?? null),
    );
    if (
      kept &&
      p.kind === kept.kind &&
      kept.n === p.n &&
      (p.kind !== 'rounded' || kept.d === digits)
    )
      return kept.element;
    const kind: RuleKind = p.kind === 'range' || p.kind === 'margin' ? 'correct' : p.kind;
    return rule(kind, p.i.id, p.n, digits);
  });
  if (rules.length === 0 && before.tail.length === 0 && before.lookups.length === 0) {
    if (before.form === 'standard' || before.form === 'template') setRp(children, null);
    ensureMaxScoreOff(children);
    // "Not scored" for everything: a SCORE that stays 0 would read as a question still to score.
    if (automatic.length === 0 && external.length === 0 && interactions.some(chosenUnscored))
      dropUnusedScore(children);
    return finish();
  }
  if (before.form === 'template') info.notices.push('editor.scoring.notice.templateToStandard');
  setRp(
    children,
    q('qti-response-processing', {}, [zeroing(), ...rules, ...before.lookups, ...before.tail]),
  );

  const sizes = planned.map((p) => maxOf(p.kind, responseDecl(children, p.i.id), p.i.xml, p.n));
  const numbers = sizes.filter((s): s is number => s !== null);
  const total = numbers.length === sizes.length ? fmt(numbers.reduce((a, b) => a + b, 0)) : null;
  ensureScore((d) => {
    let next = withAttr(d, 'external-scored', null);
    next = elementsOf(next, 'qti-default-value').length > 0 ? next : withDefault(next, '0');
    return withAttr(next, 'normal-maximum', total);
  });
  if (priorMismatch) info.notices.push('editor.scoring.notice.maxUpdated');
  if (total === null) ensureMaxScoreOff(children);
  else
    putOutcome(
      children,
      'MAXSCORE',
      (d) => withDefault(d, total),
      () => outcome('MAXSCORE', {}, total),
    );
  return finish();
}

/** The author chose "not scored" for a question that is scored by default. */
const chosenUnscored = (i: ScoredInteraction): boolean =>
  i.state?.['scoring'] === 'none' && defaultScoring(i.xml.name) !== 'none';

/** Removes SCORE when nothing in the item refers to it (a printed variable, feedback, a rule). */
function dropUnusedScore(children: XmlNode[]): void {
  const uses = (n: XmlNode): boolean =>
    n.kind === 'element' &&
    (Object.values(n.attributes).includes(RULE_SCORE) || n.children.some(uses));
  const at = children.findIndex(
    (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === RULE_SCORE,
  );
  if (at >= 0 && !children.some((c, i) => i !== at && uses(c))) children.splice(at, 1);
}

function ensureMaxScoreOff(children: XmlNode[]): void {
  const at = children.findIndex(
    (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === 'MAXSCORE',
  );
  if (at >= 0) children.splice(at, 1);
  const score = outcomeDecl(children, RULE_SCORE);
  if (score?.attributes['normal-maximum'] !== undefined) {
    const i = children.indexOf(score);
    children[i] = withAttr(score, 'normal-maximum', null);
  }
}

// ---- 3c endattempt ----

const isHintButton = (i: ScoredInteraction): boolean =>
  i.xml.name === 'qti-end-attempt-interaction';

/**
 * Are the hint and completion rules word for word what the editor writes for these buttons? An
 * author's own rule can look like one (complete the item only at a score of 1): such an item
 * keeps its rules when a question changes.
 */
function hintRulesAreStandard(children: readonly XmlNode[], options: SyncOptions): boolean {
  const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  if (!rpEl) return false;
  const buttons = options.interactions.filter(isHintButton);
  const hinted = buttons.filter((b) => b.hint === true).map((b) => b.id);
  const ours = new Set([
    ...hinted.map((id) => sig(hintRule(id))),
    ...buttons.filter((b) => b.end === true).map((b) => sig(hintRule(b.id, endBlockId(b.id)))),
    sig(completionRule(hinted)),
  ]);
  const found = meaningful(rpEl).filter(isHintRule);
  return found.length === ours.size && found.every((r) => ours.has(sig(r)));
}

/**
 * Adaptive-safe form (ADR 0029 section 2a): the standard form of the questions that are not hint
 * buttons, then one hint rule per button with a hint block, then the completion rule. A response
 * processing of the author's own (not the standard form) is left alone.
 */
function syncHintRules(children: XmlNode[], options: SyncOptions, info: ScoringInfo): void {
  const hadRules = hasHintRules(children);
  const rpBefore = children.find((c) => isEl(c, 'qti-response-processing'));
  const stripped = children.slice();
  const ok = stripHintRules(stripped);
  const template = rpBefore !== undefined && isEl(rpBefore) && rpBefore.attributes['template'];
  const own = rpBefore !== undefined && !ok && !template && !hadRules;
  // An own response processing (not starting with the zeroing of SCORE) is never rewritten.
  if (
    own &&
    recognise(
      children,
      options.interactions.map((i) => i.id),
    ).form === 'custom'
  )
    return;
  if (ok) {
    children.splice(0, children.length, ...stripped);
  } else if (hadRules) return;
  const buttons = options.interactions.filter(isHintButton);
  if (buttons.length === 0) {
    // The last button is gone: its rules go, nothing new is written for an adaptive item; the
    // author is offered adaptive=false (the plain form follows when it is turned off).
    if (hadRules) info.notices.push('editor.scoring.notice.hintsLastGone');
    return;
  }
  const questions = options.interactions.filter((i) => !isHintButton(i));
  const inner = syncScoring(children, {
    ...options,
    adaptive: false,
    hintsChanged: false,
    changed: true,
    noTemplate: true,
    interactions: questions,
  });
  info.notices.push(...inner.notices);
  info.split = info.split ?? inner.split;
  const list: HintButton[] = buttons.map((b) => ({
    id: b.id,
    hint: b.hint === true,
    end: b.end === true,
  }));
  // The feedback rules of the standard form go inside the guard (ADR 0029 section 2b).
  const known = recognise(
    children,
    options.interactions.map((i) => i.id),
  );
  appendHintRules(children, list, known.form === 'standard' ? known.tail.length : 0);
  // The same rules as before: the element as it was read, with its white space and comments.
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  const written = children[at];
  if (rpBefore && written && sig(rpBefore) === sig(written)) children[at] = rpBefore;
}

// ---- try again after a wrong answer (ADR 0029 section 2c) -------------------------------------

/** "Try again" is on: the outcome ATTEMPT_FEEDBACK is declared. Its limit: `numAttempts >= n`. */
export function retryOf(children: readonly XmlNode[]): { limit: number | null } | null {
  if (!outcomeDecl(children, ATTEMPT_FEEDBACK)) return null;
  const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  let limit: number | null = null;
  const walk = (el: XmlElement) => {
    if (el.name === 'qti-gte') {
      const [a, b] = meaningful(el);
      if (idOfVariable(a) === 'numAttempts' && b && isEl(b, 'qti-base-value')) {
        const n = Number(textOfEl(b));
        if (Number.isInteger(n) && n > 0) limit = n;
      }
    }
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  if (rpEl) walk(rpEl);
  return { limit };
}

/**
 * The form "try again" (section 2c): the standard form of the questions, their answer feedback in
 * ATTEMPT_FEEDBACK made empty at every submission, the hint rules of the buttons, and the item ends
 * when all is right or after the limit of attempts. A response processing of the author's own is
 * left alone.
 */
function syncRetry(
  children: XmlNode[],
  options: SyncOptions,
  info: ScoringInfo,
  retry: { limit: number | null },
): void {
  const ids = options.interactions.map((i) => i.id);
  const stripped = children.slice();
  if (stripHintRules(stripped)) children.splice(0, children.length, ...stripped);
  else if (recognise(children, ids).form === 'custom') return;
  const buttons = options.interactions.filter(isHintButton);
  const questions = options.interactions.filter((i) => !isHintButton(i));
  const inner = syncScoring(children, {
    ...options,
    adaptive: false,
    hintsChanged: false,
    changed: true,
    noTemplate: true,
    interactions: questions,
  });
  info.notices.push(...inner.notices);
  info.split = info.split ?? inner.split;
  syncFeedbackRules(
    children,
    questions.map((i) => i.id),
  );
  const known = recognise(children, ids);
  if (known.form !== 'standard' && known.form !== 'none') return;
  const rights = questions.flatMap((i) => {
    const test = rightTest(children, i.id, known);
    return test ? [structuredClone(test)] : [];
  });
  appendHintRules(
    children,
    buttons.map((b) => ({ id: b.id, hint: b.hint === true, end: b.end === true })),
    known.tail.length,
    { limit: retry.limit, rights },
  );
}

// ---- feedback in an answer (ADR 0029 section 2b, "Per gekozen antwoord") ----------------------

/** `FEEDBACK_<R> := qti-variable R`: the feedback outcome of an answer copies the response. */
function isAnswerFeedbackCopy(part: XmlElement, ids: readonly string[]): boolean {
  if (part.name !== 'qti-set-outcome-value') return false;
  const m = /^FEEDBACK_(.+)$/.exec(part.attributes['identifier'] ?? '');
  const [value, ...more] = meaningful(part);
  return (
    m?.[1] !== undefined &&
    ids.includes(m[1]) &&
    more.length === 0 &&
    value !== undefined &&
    isEl(value, 'qti-variable') &&
    value.attributes['identifier'] === m[1]
  );
}

/** The feedback elements of the body of an answer: outcome `FEEDBACK_<R>` of an identifier response. */
export function answerFeedbackOutcomes(
  children: readonly XmlNode[],
  ids: readonly string[],
): { outcome: string; response: string }[] {
  const out: { outcome: string; response: string }[] = [];
  const walk = (el: XmlElement) => {
    if (el.name === 'qti-feedback-block' || el.name === 'qti-feedback-inline') {
      const outcome = el.attributes['outcome-identifier'];
      const m = outcome === undefined ? null : /^FEEDBACK_(.+)$/.exec(outcome);
      const response = m?.[1];
      const decl = response === undefined ? undefined : responseDecl(children, response);
      if (
        outcome &&
        response &&
        ids.includes(response) &&
        decl?.attributes['base-type'] === 'identifier' &&
        ['single', 'multiple'].includes(decl.attributes['cardinality'] ?? '') &&
        !out.some((o) => o.outcome === outcome)
      )
        out.push({ outcome, response });
    }
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  for (const c of children) if (isEl(c, 'qti-item-body')) walk(c);
  return out;
}

/** The elements that show feedback: in the body, and the pop-up after submitting (ADR 0042). */
const FEEDBACK_ELEMENTS = new Set([
  'qti-feedback-block',
  'qti-feedback-inline',
  'qti-modal-feedback',
]);

// ---- feedback marks (ADR 0029 section 2b, ADR 0042) -------------------------------------------

/** A feedback element of the item body with a mark of the form `<R>_RIGHT|WRONG|EMPTY`. */
export interface FeedbackMark {
  outcome: string;
  mark: string;
  response: string;
  kind: 'RIGHT' | 'WRONG' | 'EMPTY';
}

/** The feedback marks the item body uses, in document order, for the given responses. */
export function feedbackMarks(
  children: readonly XmlNode[],
  ids: readonly string[],
): FeedbackMark[] {
  const out: FeedbackMark[] = [];
  const walk = (el: XmlElement) => {
    if (FEEDBACK_ELEMENTS.has(el.name)) {
      const outcome = el.attributes['outcome-identifier'];
      const mark = el.attributes['identifier'];
      const m = mark === undefined ? null : /^(.+)_(RIGHT|WRONG|EMPTY)$/.exec(mark);
      const response = m?.[1];
      const kind = m?.[2] as FeedbackMark['kind'] | undefined;
      if (outcome && mark && response && kind && ids.includes(response))
        if (!out.some((o) => o.mark === mark && o.outcome === outcome))
          out.push({ outcome, mark, response, kind });
    }
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  for (const c of children) if (isEl(c, 'qti-item-body') || isEl(c, 'qti-modal-feedback')) walk(c);
  return out;
}

/** The identifiers of the feedback elements of the body that have no declared outcome. */
function undeclaredFeedbackOutcomes(children: readonly XmlNode[]): string[] {
  const used = new Set<string>();
  const walk = (el: XmlElement) => {
    if (FEEDBACK_ELEMENTS.has(el.name)) {
      const id = el.attributes['outcome-identifier'];
      if (id) used.add(id);
    }
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  for (const c of children) if (isEl(c, 'qti-item-body') || isEl(c, 'qti-modal-feedback')) walk(c);
  return [...used].filter((id) => outcomeDecl(children, id) === undefined);
}

/**
 * The buttons (end attempt responses among `ids`) with a feedback element `END_<id>` on the
 * outcome FEEDBACK: feedback after the attempt the button ended (B3, info§5.45).
 */
export function endFeedbackButtons(children: readonly XmlNode[], ids: readonly string[]): string[] {
  const marks = new Set<string>();
  const buttons = new Set<string>();
  const walk = (el: XmlElement) => {
    if (FEEDBACK_ELEMENTS.has(el.name) && el.attributes['outcome-identifier'] === 'FEEDBACK')
      marks.add(el.attributes['identifier'] ?? '');
    if (el.name === 'qti-end-attempt-interaction')
      buttons.add(el.attributes['response-identifier'] ?? '');
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  for (const c of children) if (isEl(c, 'qti-item-body') || isEl(c, 'qti-modal-feedback')) walk(c);
  return ids.filter((id) => buttons.has(id) && marks.has(endBlockId(id)));
}

/**
 * Whether the item needs the response processing to set feedback marks that are not set yet;
 * in that case a response processing template must become the standard form first.
 */
export function feedbackNeedsRules(children: readonly XmlNode[], ids: readonly string[]): boolean {
  const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  const body = rpEl ? JSON.stringify(rpEl) : '';
  return (
    feedbackMarks(children, ids).some((m) => !body.includes(`"${m.mark}"`)) ||
    endFeedbackButtons(children, ids).some((id) => !body.includes(`"${endBlockId(id)}"`)) ||
    answerFeedbackOutcomes(children, ids).some((a) => !body.includes(`"${a.outcome}"`))
  );
}

/** The question of the item body that is bound to the response `id`. */
function interactionOf(children: readonly XmlNode[], id: string): XmlElement | null {
  let found: XmlElement | null = null;
  const walk = (el: XmlElement) => {
    if (found) return;
    if (el.name.endsWith('-interaction') && el.attributes['response-identifier'] === id) found = el;
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  for (const c of children) if (isEl(c, 'qti-item-body')) walk(c);
  return found;
}

/**
 * The test that makes `R` right: the test of its scoring rule (ADR 0029 section 2b). With own
 * rules the scoring is the author's, so the answer is right when it matches its key, as in
 * `match_correct`; without a key there is no right answer.
 */
function rightTest(children: readonly XmlNode[], id: string, known: Recognised): XmlElement | null {
  if (known.form === 'custom') {
    const decl = responseDecl(children, id);
    const key = decl?.children.some((c) => isEl(c, 'qti-correct-response')) === true;
    return key ? q('qti-match', {}, [variable(id), q('qti-correct', { identifier: id })]) : null;
  }
  const found = known.rules.find((r) => r.id === id);
  if (!found) return null;
  if (found.kind === 'mapping' || found.kind === 'area') {
    // A mapping has no "match": the answer is right when it earns the highest score (walkthrough
    // 2026-12-19, B3). Without an upper limit there is no highest score, so no rule.
    const interaction = interactionOf(children, id);
    const max = interaction ? maxOf(found.kind, responseDecl(children, id), interaction) : null;
    if (max === null) return null;
    const map = found.kind === 'area' ? 'qti-map-response-point' : 'qti-map-response';
    return q('qti-gte', {}, [q(map, { identifier: id }), float(fmt(max))]);
  }
  const branch = meaningful(found.element)[0];
  const test = branch && isEl(branch) ? meaningful(branch)[0] : undefined;
  return test && isEl(test) ? test : null;
}

/**
 * The declarations and rules that the feedback elements of the body need, written so that the
 * editor never leaves a feedback element without a way to be shown: the outcome (`multiple`
 * `identifier`, no default, SHOW-01) and, for the marks of ADR 0029 section 2b, one rule per mark
 * after the scoring. Rules the author wrote (any rule that already mentions the mark) are never
 * changed. Works on `children` in place; the response processing must be the standard form or
 * own rules.
 */
export function syncFeedbackRules(children: XmlNode[], ids: readonly string[]): void {
  const perAnswer = answerFeedbackOutcomes(children, ids);
  for (const id of undeclaredFeedbackOutcomes(children)) {
    // The feedback of an answer has the cardinality of its response (SHOW-01).
    const copy = perAnswer.find((a) => a.outcome === id);
    const cardinality = copy
      ? (responseDecl(children, copy.response)?.attributes['cardinality'] ?? 'multiple')
      : 'multiple';
    insertInItemOrder(
      children,
      q('qti-outcome-declaration', { identifier: id, cardinality, 'base-type': 'identifier' }),
    );
  }
  const known = recognise(children, ids);
  // Own rules: only the scoring is the author's, the feedback rules stay the editor's (ADR 0042).
  if (known.form !== 'standard' && known.form !== 'custom') return;
  const marks = feedbackMarks(children, ids);
  const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  if (!rpEl) return;
  const body = JSON.stringify(rpEl);
  const added: XmlElement[] = [];
  for (const m of marks) {
    if (body.includes(`"${m.mark}"`)) continue;
    const test = rightTest(children, m.response, known);
    if (!test) continue;
    const empty = q('qti-is-null', {}, [variable(m.response)]);
    const hasEmpty = marks.some((x) => x.response === m.response && x.kind === 'EMPTY');
    const when =
      m.kind === 'RIGHT'
        ? test
        : m.kind === 'EMPTY'
          ? empty
          : hasEmpty
            ? q('qti-and', {}, [q('qti-not', {}, [empty]), q('qti-not', {}, [test])])
            : q('qti-or', {}, [empty, q('qti-not', {}, [test])]);
    added.push(
      condition(
        when,
        q('qti-set-outcome-value', { identifier: m.outcome }, [
          q('qti-multiple', {}, [
            variable(m.outcome),
            q('qti-base-value', { 'base-type': 'identifier' }, [textNode(m.mark)]),
          ]),
        ]),
      ),
    );
  }
  for (const a of perAnswer) {
    if (body.includes(`"${a.outcome}"`)) continue;
    added.push(q('qti-set-outcome-value', { identifier: a.outcome }, [variable(a.response)]));
  }
  // B3: the feedback after pressing a button, in the shape of the hint rule (ADR 0029 section 2a).
  for (const id of endFeedbackButtons(children, ids))
    if (!body.includes(`"${endBlockId(id)}"`)) added.push(hintRule(id, endBlockId(id)));
  if (added.length === 0) return;
  const at = children.indexOf(rpEl);
  children[at] = { ...rpEl, children: [...rpEl.children, ...added] };
}

// ---- the highest score as the editor computes it ----------------------------------------------

/**
 * The highest score of an item that is scored automatically (ADR 0029 section 3), computed from
 * its questions: for the response processing templates, which have no MAXSCORE declaration, and
 * for an item whose MAXSCORE is missing. `null` when it cannot be computed (unbounded, a key from
 * template processing, own rules, a person scoring).
 */
export function computedMaxScore(root: XmlElement): number | null {
  const interactions = new Map<string, XmlElement>();
  const walk = (el: XmlElement) => {
    const id = el.attributes['response-identifier'];
    if (el.name.endsWith('-interaction') && id !== undefined && !interactions.has(id))
      interactions.set(id, el);
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  for (const c of root.children) if (isEl(c, 'qti-item-body')) walk(c);
  if (interactions.size === 0) return null;
  const known = recognise(root.children, [...interactions.keys()]);
  if (known.form === 'standard') {
    const rules = known.rules;
    return rules.length === 0 ? null : ruleTotal(root.children, rules, scoredOf(interactions));
  }
  if (known.form !== 'template' || interactions.size !== 1) return null;
  const [id, xml] = [...interactions][0] as [string, XmlElement];
  const decl = responseDecl(root.children, id);
  const kind = ruleKindOf(decl);
  return kind ? maxOf(kind, decl, xml, 1) : null;
}

/**
 * A one-question item with a response processing template and no correct answer yet (a to-do),
 * and none from template processing: the template never gives a point (info§2.11.1.4: qti-correct
 * is NULL, so the match is NULL and SCORE is set to 0). In a test its maximum is 0, so the maximum
 * of the test is not empty (desktop walkthrough 2026-12-24, M1). Try it on the item keeps saying
 * only the score: there the missing key is the to-do.
 */
function scoresNothingYet(root: XmlElement): boolean {
  const ids = new Set<string>();
  const walk = (el: XmlElement) => {
    const id = el.attributes['response-identifier'];
    if (el.name.endsWith('-interaction') && id !== undefined) ids.add(id);
    for (const c of el.children) if (isEl(c)) walk(c);
  };
  for (const c of root.children) if (isEl(c, 'qti-item-body')) walk(c);
  if (ids.size !== 1) return false;
  const [id] = [...ids] as [string];
  if (recognise(root.children, [id]).form !== 'template') return false;
  const decl = responseDecl(root.children, id);
  return !!decl && ruleKindOf(decl) === null && !hasComputedKey(root.children, id);
}

/**
 * The item as Try the test runs it (ADR 0046): SCORE gets `normal-maximum` from
 * {@link computedMaxScore} when it has none. A response processing template writes no maximum,
 * and the test's `qti-outcome-maximum` is NULL as soon as one item has none (info§2.11.2.7), so
 * the maximum of the try would be empty. The item itself is not changed; the copy is only run.
 */
export function withComputedMaximum(root: XmlElement): XmlElement {
  const at = root.children.findIndex(
    (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === RULE_SCORE,
  );
  const score = root.children[at];
  if (at < 0 || !score || !isEl(score) || score.attributes['normal-maximum'] !== undefined)
    return root;
  const max = computedMaxScore(root) ?? (scoresNothingYet(root) ? 0 : null);
  if (max === null) return root;
  const children = [...root.children];
  children[at] = withAttr(score, 'normal-maximum', fmt(max));
  return { ...root, children };
}

const scoredOf = (interactions: ReadonlyMap<string, XmlElement>): ScoredInteraction[] =>
  [...interactions].map(([id, xml]) => ({ id, xml }));
