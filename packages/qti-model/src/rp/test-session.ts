/**
 * A test session: the run through an assessment test (info§2.8 test structure, info§2.9 outcome
 * processing, info§5.129 selection, info§5.98 ordering, info§5.23 branch rules, info§7.19 item
 * session control) on top of `createItemSession`. It plans the test with a seed (selection and
 * ordering), then moves the candidate through it: `submit` ends an attempt at the current item,
 * `next` moves on (evaluating pre-conditions and branch rules in linear parts), and outcome
 * processing runs at the moment the submission mode says.
 *
 * Readings of the specification (ADR 0036 and ADR 0037 decide the open ones; the rest is listed
 * here for the spec analyst):
 * 1. Plan (info§2.8.4): selection first, then ordering, per section, in document order, from one
 *    seeded random stream. `required` children are always chosen; the others are drawn without
 *    replacement, or with replacement (`with-replacement`, a child can be chosen more than once;
 *    the chosen children keep document order, repeats side by side). A sub-section counts as one.
 *    Ordering shuffles the chosen children but leaves the `fixed` ones where they are. An invisible
 *    section with `keep-together="false"` is dissolved into its parent before the shuffle (its
 *    children are shuffled with the others) unless it has pre-conditions or branch rules.
 *    `qti-adaptive-selection` is not simulated (a message, no items); `xi:include` is followed
 *    through `options.fragments` (xinclude.ts) and left as it is without them;
 *    `qti-assessment-section-ref` is inlined from `options.sections`.
 * 2. Pre-conditions and branch rules only work in linear parts (info§2.8.3); on a test part they
 *    always work. A false pre-condition skips the part, section or item. A branch rule is
 *    evaluated after the item or section was left (the part: after it was submitted); the first
 *    rule that is true decides. The target is an item or section later in the same test part (a
 *    part: a later part), or `EXIT_SECTION`, `EXIT_TESTPART`, `EXIT_TEST`. `EXIT_SECTION` on an item
 *    leaves the section it is in, on a section the section around it, and on a section directly in
 *    the test part it does nothing (ADR 0037). An invalid target is reported and ignored.
 * 3. ADR 0036: an item that is skipped (rule or pre-condition) or not reached is still selected,
 *    but not attempted: `qti-number-selected` and `qti-outcome-maximum` count it, `qti-number-presented`
 *    and the others do not. An item that is not selected has no session at all.
 * 4. Individual submission: response processing of the item and then outcome processing, at every
 *    `submit`. Simultaneous: `submit` only keeps the responses (they can be changed until the part
 *    ends); when the part ends (the candidate leaves its last item, or `finish`), response processing
 *    runs once for every item that was presented, then outcome processing once (info§2.8.2, §2.9).
 *    Outcome processing starts from the declared defaults every time (info§2.9).
 * 5. Item session control (info§7.19): the nearest level that specifies an attribute decides, per
 *    attribute (item, then its sections, then the part). `max-attempts` goes to the item session
 *    (absent: 1; 0: unlimited; ignored for an adaptive item). `allow-skipping="false"` (info§7.19.6,
 *    individual parts only) refuses a `submit` in which every response variable is NULL or at its
 *    default (`rp.skipping-not-allowed`, no attempt is made, the item can still be answered) and
 *    stops `next` on an item that was not submitted. An item without response variables cannot be
 *    skipped, so nothing blocks it (the spec says "by definition ... cannot be skipped"; read as:
 *    the rule does not apply). `validate-responses="true"` (info§7.19.7, individual parts only)
 *    refuses a `submit` whose responses break a constraint of their interaction
 *    (`checkResponses`, blocking violations): `rp.responses-invalid` followed by the
 *    `response.*` violations, no attempt is made, the item can be answered again.
 *    `show-feedback`, `allow-review`, `show-solution` and `allow-comment` are reported in the
 *    position for the player and not enforced here (the review and solution states and the
 *    comment box belong to the player).
 * 6. Time limits (info§2.8.5, info§7.40, impl§4.3). They are always data (`position.timeLimits`).
 *    With a clock (`options.now`, seconds) the session also keeps time and enforces them; without
 *    one nothing changes. The model never reads a system clock itself (no `Date.now`,
 *    no `performance.now`): whoever builds the session decides what time it is, so a preview can
 *    set or jump the clock. The time of the test runs from the start of the session to its end;
 *    of a part or section while the candidate is in it (also on a navigation screen, impl§4.3); of
 *    an item while it is presented. Elapsed time is read per call, there are no timers; `time()`
 *    reports it. `options.extraTime` (PNP additional testing time, impl§5.2.4, info§2.8.5)
 *    changes the max-time on the clock side: `multiplier` scales every max-time (impl§5.2.4: the
 *    number multiplies the original time), `fixedMinutes` is added to the max-time of the test
 *    (only the test has the "total testing time"), `unlimited` stops max-time from being enforced
 *    at any level. min-time is never changed. Durations are readable in outcome processing: `duration` (test) and
 *    `PART.duration` / `SECTION.duration` (impl§4.3). An item attempt without own `duration` gets
 *    the time since it was presented or last submitted.
 *    From the spec: the controlled time of an item is its duration (info§2.2.2.2); `max-time` is
 *    the duration allocated (info§7.40.2); a response beyond it is accepted only with
 *    `allow-late-submission` (info§7.40.3, default false); min-time applies to sections and items
 *    only in linear navigation, and always to a test part and the test (info§7.40.1, §2.8.5).
 *    Choices where the specification is silent (for the spec analyst):
 *    a. Exceeded means `elapsed > max-time` (not `>=`): at exactly max-time nothing is lost yet.
 *    b. Nested levels: a late response is accepted only when every expired level around the item
 *       allows late submission; one level that does not is enough to refuse it.
 *    c. After the time ran out the scope is locked (`position.locked`, outermost expired level) and
 *       the model does not move the candidate. `next` leaves the expired scope: the rest of a part
 *       or section is skipped (`timedOutBy`), also with `allow-skipping="false"` (that is about
 *       handing in without an answer, impl§4.4.2.6, not about items that are no longer shown);
 *       an expired test ends.
 *    d. An expired max-time wins over a min-time that is still running: a locked scope can always
 *       be left.
 *    Leaving is checked against the real next step: `next` evaluates the branch rules and
 *    pre-conditions ahead (a dry run, nothing changes) and refuses with `rp.min-time-not-reached`
 *    when the item, a section, the part (also a jump into another part) or the test (its end,
 *    also `finish`) that would be left has not been open for its min-time.
 *
 * 7. A part that is nonlinear lets the candidate go to any item of the part (`goto`); `next` then
 *    follows the planned order and ignores the rules of items and sections.
 * 8. `qti-template-default` is evaluated in the test (with the outcomes so far) when the item
 *    session is created: at the first visit in a linear part, at the start of the part in a
 *    nonlinear one (info§5.152).
 * 9. `REF.n.VAR` (n-th occurrence of a repeated item reference) reads the n-th occurrence; `REF.VAR`
 *    reads the last occurrence that was attempted, else the first.
 */
import type { ModelMessage } from '../messages';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import { sumOfMaxima } from './maximum';
import { evaluate } from './operators';
import { createItemSession, type AttemptResult, type ItemAttemptSession } from './item-session';
import { resolveIncludes } from '../xinclude';
import { checkResponses } from './response-validity';
import { qtiContextValue } from './context-variables';
import { createContext, evaluateRuleCondition, runOutcomeProcessing } from './processing';
import { createTestEnvironment, type ItemSession as EnvironmentItem } from './test-environment';
import type { TestEnvironment } from './context';
import type { TraceEvent, TraceSink } from './trace';
import { readDeclarations, type Declaration } from './declarations';
import { float, valueEquals, type Value } from './value';
import { parseXsBoolean } from '../model';

// ---- public types ---------------------------------------------------------------------------

/** PNP additional testing time (impl§5.2.4: `time-multiplier`, `fixed-minutes`, `unlimited`). */
export type ExtraTime =
  | { readonly multiplier: number }
  | { readonly fixedMinutes: number }
  | { readonly unlimited: true };

export interface TestSessionOptions {
  /** The item documents (`qti-assessment-item` elements) by the `href` of the item reference. */
  items: Readonly<Record<string, XmlElement>>;
  /** Section documents (`qti-assessment-section` elements) by the `href` of a section reference. */
  sections?: Readonly<Record<string, XmlElement>>;
  /** Seed of the random stream (selection, ordering, item sessions). Default 0. */
  seed?: number;
  /** Own random numbers in [0, 1); wins over `seed`. */
  random?: () => number;
  /** Trace of outcome processing, rule evaluation and the item sessions, with `context` set. */
  trace?: TraceSink;
  /** `resolveTemplate` of the item sessions (response processing templates). */
  resolveTemplate?: (uri: string) => string;
  /**
   * A clock in seconds (monotonic, any origin). With it the session keeps time and enforces the
   * time limits of the test (reading 6 above); without it time limits are data only.
   */
  now?: () => number;
  /**
   * Additional testing time of the candidate (PNP `additional-testing-time`, impl§5.2.4;
   * info§2.8.5: "the durations may be changed depending on the relevant accessibility values").
   * Only `max-time` changes, on the clock side: `multiplier` multiplies every max-time (1.5 turns
   * 60 minutes into 90), `fixedMinutes` is added to the max-time of the test, `unlimited` means no
   * max-time is enforced. `min-time` stays as declared. `position.timeLimits` keep the declared
   * values, `time()` reports the effective ones. A `multiplier` or `fixedMinutes` that is not a
   * positive finite number is ignored.
   */
  extraTime?: ExtraTime;
  /**
   * Fragments (by `href`) for the `xi:include` elements of the test, its sections and its items
   * (info§6.4.23, xinclude.ts): whole sections, items and rules can be included. Followed before
   * the test is planned; what could not be followed is reported in `plan.messages`. The `href` of
   * an include is read as given, then relative to the document it stands in.
   */
  fragments?: Readonly<Record<string, XmlElement>>;
  /** `href` of the test document, for relative `xi:include` hrefs in the test itself. */
  base?: string;
  /**
   * What the delivery engine binds to the test (info§2.2.2.1): the `QTI_CONTEXT` fields
   * `candidateIdentifier` and `environmentIdentifier` (the test identifier is the test's own),
   * and values for the context variables the test and its items declare. Every item session and
   * every run of rules and outcome processing sees them. Without it `QTI_CONTEXT` still resolves,
   * with empty candidate and environment fields.
   */
  context?: {
    candidateIdentifier?: string;
    environmentIdentifier?: string;
    variables?: Readonly<Record<string, Value>>;
  };
}

export type NavigationMode = 'linear' | 'nonlinear';
export type SubmissionMode = 'individual' | 'simultaneous';

export interface PlanNode {
  readonly kind: 'part' | 'section' | 'item';
  readonly identifier: string;
  /** 1-based occurrence of this identifier (above 1 only with `with-replacement`). */
  readonly occurrence: number;
  readonly title?: string;
  readonly visible?: boolean;
  readonly href?: string;
  readonly children: readonly PlanNode[];
}

export interface TestPlan {
  readonly parts: readonly PlanNode[];
  /** Children that selection left out (a whole sub-section counts as one entry). */
  readonly notSelected: ReadonlyArray<{
    readonly identifier: string;
    readonly kind: 'section' | 'item';
    readonly reason: 'not-selected' | 'unavailable';
  }>;
  readonly messages: readonly ModelMessage[];
}

export interface ItemControl {
  readonly maxAttempts: number | undefined;
  readonly showFeedback: boolean;
  readonly allowReview: boolean;
  readonly showSolution: boolean;
  readonly allowComment: boolean;
  readonly allowSkipping: boolean;
  readonly validateResponses: boolean;
}

export interface TimeLimit {
  readonly level: 'test' | 'part' | 'section' | 'item';
  readonly identifier: string;
  readonly minTime?: number;
  readonly maxTime?: number;
  readonly allowLateSubmission: boolean;
}

export interface TestPosition {
  readonly item: string;
  readonly occurrence: number;
  readonly href: string;
  readonly part: string;
  /** Sections around the item, outermost first. */
  readonly sections: readonly string[];
  readonly navigationMode: NavigationMode;
  readonly submissionMode: SubmissionMode;
  readonly control: ItemControl;
  readonly timeLimits: readonly TimeLimit[];
  /** With a clock: the outermost level whose `max-time` is exceeded; the candidate is locked. */
  readonly locked?: { readonly level: TimeLimit['level']; readonly identifier: string };
  readonly session: ItemAttemptSession;
}

export interface TimeStatus {
  readonly level: TimeLimit['level'];
  readonly identifier: string;
  /** Seconds spent in this scope so far. */
  readonly elapsed: number;
  readonly minTime?: number;
  readonly maxTime?: number;
  /** Seconds left of `maxTime` (0 once exceeded). */
  readonly remaining?: number;
  /** Seconds the candidate still has to stay (`min-time`, only sections and items, linear). */
  readonly minRemaining?: number;
  readonly allowLateSubmission: boolean;
  /** `expired`: elapsed is beyond `maxTime`; `must-wait`: `min-time` not reached yet. */
  readonly state: 'running' | 'must-wait' | 'expired';
}

export interface TimeReport {
  /** Test, part, section(s) and item around the current position, outermost first. */
  readonly levels: readonly TimeStatus[];
  readonly locked?: { readonly level: TimeLimit['level']; readonly identifier: string };
}

export type ItemStatus = 'not-selected' | 'pending' | 'presented' | 'skipped';

export interface ItemRecord {
  readonly identifier: string;
  readonly occurrence: number;
  readonly status: ItemStatus;
  /** At least one attempt was processed (ADR 0036: skipped is not attempted). */
  readonly attempted: boolean;
  /**
   * The time of a scope ran out (`max-time`) before the item was handed in: the item on screen at
   * that moment, once it is left and a level refuses a late response (still `presented`), and the
   * items after it in the scope (`skipped`).
   */
  readonly timedOutBy?: { readonly level: TimeLimit['level']; readonly identifier: string };
  /** For a skipped item: what skipped it. */
  readonly skippedBy?: {
    readonly rule: 'pre-condition' | 'branch-rule';
    readonly owner: string;
    /** Position of the rule among the owner's pre-conditions and branch rules (document order). */
    readonly index: number;
  };
}

/** One evaluation of a pre-condition or branch rule. */
export interface Decision {
  readonly kind: 'pre-condition' | 'branch-rule';
  readonly owner: string;
  readonly ownerKind: 'part' | 'section' | 'item';
  /** Occurrence of the owner (above 1 only for an item with `with-replacement`). */
  readonly occurrence: number;
  /**
   * Position of the rule among the owner's `qti-pre-condition` and `qti-branch-rule` elements
   * together, in document order (the same counting as `rp.setPathRule`).
   */
  readonly index: number;
  readonly result: boolean;
  /** Values of the variables the condition read, at the moment it was evaluated. */
  readonly values: Readonly<Record<string, Value>>;
  /** Items this rule skipped (a jump, or a failed pre-condition). */
  readonly skipped: ReadonlyArray<{ readonly identifier: string; readonly occurrence: number }>;
  readonly target?: string;
  /** What followed: `skip`, `jump`, `exit-section`, `exit-testpart`, `exit-test`, `ignored`. */
  readonly effect?: string;
}

export interface SubmitResult {
  /** The item attempt; `null` when the part is simultaneous (nothing is processed yet). */
  readonly attempt: AttemptResult | null;
  /** Test outcomes after this submission (unchanged in a simultaneous part). */
  readonly outcomes: Readonly<Record<string, Value>>;
  readonly messages: readonly ModelMessage[];
  /** The item can take another attempt. */
  readonly canRetry: boolean;
  /** The highest score of the item (info§4.5.7), `null` when it declares none. */
  readonly maximum?: number | null;
  /** With a clock: the response arrived after `max-time` and was accepted (`allow-late-submission`). */
  readonly late?: boolean;
}

export interface NavigationResult {
  /** Where the candidate is now; `null` when the test has ended. */
  readonly position: TestPosition | null;
  /** Items skipped on the way, with the rule that did it. */
  readonly skipped: ReadonlyArray<{
    readonly identifier: string;
    readonly occurrence: number;
    readonly rule: 'pre-condition' | 'branch-rule';
    readonly owner: string;
    readonly index: number;
  }>;
  /** Items skipped because a scope ran out of time, with the scope. */
  readonly timedOut?: ReadonlyArray<{
    readonly identifier: string;
    readonly occurrence: number;
    readonly level: TimeLimit['level'];
    readonly owner: string;
  }>;
  readonly messages: readonly ModelMessage[];
}

export interface TestSession {
  readonly plan: TestPlan;
  readonly state: 'interacting' | 'closed';
  readonly position: TestPosition | null;
  /** Test outcome variables after the last outcome processing. */
  readonly outcomes: Readonly<Record<string, Value>>;
  /** Every selected item in planned order, with its status. */
  items(): ItemRecord[];
  /** Every pre-condition and branch rule evaluated so far, in order. */
  readonly decisions: readonly Decision[];
  /** Ends an attempt at the current item. */
  submit(
    responses?: Readonly<Record<string, Value>>,
    options?: { duration?: number },
  ): SubmitResult;
  /** Moves on (skipping the current item if it was not submitted, when that is allowed). */
  next(): NavigationResult;
  /** Nonlinear parts only: go to an item of the current part. */
  goto(item: string, occurrence?: number): NavigationResult;
  /**
   * Whether `goto` would take the candidate to this item now: an item of the current nonlinear part
   * outside every scope whose time ran out (reading 6). It changes nothing.
   */
  reachable(item: string, occurrence?: number): boolean;
  /** Ends the test: a simultaneous part is submitted, the rest is skipped. */
  finish(): NavigationResult;
  /** The time spent and left per level (needs `options.now`; without it `levels` is empty). */
  time(): TimeReport;
  /**
   * The highest score of the test: what `qti-sum(qti-outcome-maximum SCORE)` gives (info§2.11.2.7),
   * `null` when one item has no `normal-maximum`. It is the unweighted sum: a `weight-identifier`
   * of `qti-outcome-maximum` (info§7.28.5) is not applied here. That only the selected items count
   * is a choice, the same as the engine makes; §2.11.2.7 says "the items referred to in a test".
   */
  maximum(): number | null;
}

// ---- helpers --------------------------------------------------------------------------------

const isQti = (c: { kind: string }): c is XmlElement => c.kind === 'element';
const kids = (el: XmlElement, ...names: string[]): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement =>
      isQti(c) && c.ns === QTI_ASI_NAMESPACE && (names.length === 0 || names.includes(c.name)),
  );
const first = (el: XmlElement, name: string): XmlElement | undefined => kids(el, name)[0];
const truthy = (v: string | undefined): boolean => parseXsBoolean(v) === true;
const intAttr = (v: string | undefined): number | undefined =>
  v !== undefined && /^\s*[+-]?\d+\s*$/.test(v) ? Number(v) : undefined;

interface Node {
  readonly kind: 'part' | 'section' | 'item';
  readonly id: string;
  /** The element with the rules, item session control and time limits. */
  readonly el: XmlElement;
  parent: Node | undefined;
  children: Node[];
  occurrence: number;
  /** The test part this node is in (a part is its own). */
  part: Node;
  /** Item reference element (items). */
  ref?: XmlElement;
  href?: string | undefined;
}

/**
 * @internal What `resolvedTestForPlayer` needs of a session: the test as planned (xi:include
 * followed), the planned tree and the invisible sections that were dissolved into a shuffle.
 */
export interface PlannedTest {
  readonly test: XmlElement;
  readonly parts: readonly PlannedNode[];
  readonly dissolved: readonly string[];
}

/** @internal A node of the planned tree (read-only view of the engine's own node). */
export interface PlannedNode {
  readonly kind: 'part' | 'section' | 'item';
  readonly id: string;
  readonly el: XmlElement;
  readonly children: readonly PlannedNode[];
  readonly occurrence: number;
}

const planned = new WeakMap<TestSession, PlannedTest>();

/** @internal The plan of a session made by {@link createTestSession}. */
export function plannedTest(session: TestSession): PlannedTest | undefined {
  return planned.get(session);
}

interface RawChild {
  readonly kind: 'section' | 'item';
  readonly id: string;
  /** Element with the structure (the referenced file for a section reference). */
  readonly content: XmlElement;
  /** Element with the rules and item session control (the reference element for an item). */
  readonly rules: XmlElement;
  readonly required: boolean;
  readonly fixed: boolean;
}

type TimedOutEntry = NonNullable<NavigationResult['timedOut']>[number];

interface Step {
  readonly t: 'enter' | 'leave' | 'item';
  readonly node: Node;
}

interface Jump {
  readonly kind: 'node' | 'exit-section' | 'exit-testpart' | 'exit-test';
  readonly owner: Node;
  readonly target?: string;
}

interface ItemRun {
  timedOutBy?: { level: TimeLimit['level']; identifier: string };
  /** Elapsed item time at the last submit (the start of the current attempt). */
  attemptMark?: number;
  status: 'pending' | 'presented' | 'skipped';
  session?: ItemAttemptSession;
  pending?: Readonly<Record<string, Value>>;
  processed: boolean;
  skippedBy?: { rule: 'pre-condition' | 'branch-rule'; owner: string; index: number };
}

const ISC_BOOLEANS = {
  showFeedback: ['show-feedback', false],
  allowReview: ['allow-review', true],
  showSolution: ['show-solution', false],
  allowComment: ['allow-comment', false],
  allowSkipping: ['allow-skipping', true],
  validateResponses: ['validate-responses', false],
} as const;

// ---- the session ----------------------------------------------------------------------------

/** Starts a test session for `test` (the `qti-assessment-test` element). */
export function createTestSession(
  testDocument: XmlElement,
  options: TestSessionOptions,
): TestSession {
  const random = options.random ?? seeded(options.seed ?? 0);
  const planMessages: ModelMessage[] = [];
  const fragments = options.fragments;
  const followed = (el: XmlElement, base?: string): XmlElement => {
    if (!fragments) return el;
    const r = resolveIncludes(el, { fragments, ...(base === undefined ? {} : { base }) });
    planMessages.push(...r.messages);
    return r.element;
  };
  const test = followed(testDocument, options.base);
  // Section documents are followed once, here, under their own href.
  const sectionDocs: Record<string, XmlElement> | undefined = options.sections
    ? Object.fromEntries(
        Object.entries(options.sections).map(([href, doc]) => [href, followed(doc, href)]),
      )
    : undefined;
  const dissolved: string[] = [];
  const notSelected: Array<{
    identifier: string;
    kind: 'section' | 'item';
    reason: 'not-selected' | 'unavailable';
  }> = [];

  // ---- plan: selection and ordering ----
  const rawChildren = (section: XmlElement): RawChild[] => {
    const out: RawChild[] = [];
    for (const c of kids(section)) {
      if (c.name === 'qti-assessment-item-ref') {
        const href = c.attributes['href'] ?? '';
        if (!options.items[href]) {
          planMessages.push({ code: 'rp.item-missing', params: { href } });
          notSelected.push({
            identifier: c.attributes['identifier'] ?? '',
            kind: 'item',
            reason: 'unavailable',
          });
          continue;
        }
        out.push({
          kind: 'item',
          id: c.attributes['identifier'] ?? '',
          content: c,
          rules: c,
          required: truthy(c.attributes['required']),
          fixed: truthy(c.attributes['fixed']),
        });
      } else if (c.name === 'qti-assessment-section') {
        out.push({
          kind: 'section',
          id: c.attributes['identifier'] ?? '',
          content: c,
          rules: c,
          required: truthy(c.attributes['required']),
          fixed: truthy(c.attributes['fixed']),
        });
      } else if (c.name === 'qti-assessment-section-ref') {
        const href = c.attributes['href'] ?? '';
        const doc = sectionDocs?.[href];
        if (!doc) {
          planMessages.push({ code: 'rp.section-ref-unresolved', params: { href } });
          notSelected.push({
            identifier: c.attributes['identifier'] ?? '',
            kind: 'section',
            reason: 'unavailable',
          });
          continue;
        }
        out.push({
          kind: 'section',
          id: c.attributes['identifier'] ?? doc.attributes['identifier'] ?? '',
          content: doc,
          rules: doc,
          required: truthy(c.attributes['required'] ?? doc.attributes['required']),
          fixed: truthy(c.attributes['fixed'] ?? doc.attributes['fixed']),
        });
      }
    }
    return out;
  };

  const select = (section: XmlElement, children: RawChild[]): RawChild[] => {
    const selection = first(section, 'qti-selection');
    const n = intAttr(selection?.attributes['select']);
    if (!selection || n === undefined) return children;
    const replace = truthy(selection.attributes['with-replacement']);
    const counts = new Map<RawChild, number>();
    for (const c of children) if (c.required) counts.set(c, 1);
    let left = n - counts.size;
    if (replace) {
      while (left > 0 && children.length > 0) {
        const c = children[Math.floor(random() * children.length)] as RawChild;
        counts.set(c, (counts.get(c) ?? 0) + 1);
        left--;
      }
    } else {
      const rest = children.filter((c) => !counts.has(c));
      while (left > 0 && rest.length > 0) {
        const [c] = rest.splice(Math.floor(random() * rest.length), 1);
        if (c) counts.set(c, 1);
        left--;
      }
    }
    const out: RawChild[] = [];
    for (const c of children) {
      const k = counts.get(c) ?? 0;
      if (k === 0) notSelected.push({ identifier: c.id, kind: c.kind, reason: 'not-selected' });
      for (let i = 0; i < k; i++) out.push(c);
    }
    return out;
  };

  const occurrences = new Map<string, number>();
  const nextOccurrence = (kind: string, id: string): number => {
    const key = `${kind}:${id}`;
    const n = (occurrences.get(key) ?? 0) + 1;
    occurrences.set(key, n);
    return n;
  };

  const buildSection = (raw: RawChild, parent: Node, part: Node): Node => {
    const node: Node = {
      kind: 'section',
      id: raw.id,
      el: raw.content,
      parent,
      children: [],
      occurrence: nextOccurrence('section', raw.id),
      part,
    };
    node.children = buildChildren(raw.content, node, part);
    return node;
  };

  const buildItem = (raw: RawChild, parent: Node, part: Node): Node => ({
    kind: 'item',
    id: raw.id,
    el: raw.rules,
    ref: raw.rules,
    href: raw.rules.attributes['href'],
    parent,
    children: [],
    occurrence: nextOccurrence('item', raw.id),
    part,
  });

  const buildChildren = (section: XmlElement, parent: Node, part: Node): Node[] => {
    if (first(section, 'qti-adaptive-selection')) {
      planMessages.push({
        code: 'rp.adaptive-selection-unsupported',
        params: { section: section.attributes['identifier'] ?? '' },
      });
      return [];
    }
    const chosen = select(section, rawChildren(section));
    let nodes = chosen.map((raw) =>
      raw.kind === 'item' ? buildItem(raw, parent, part) : buildSection(raw, parent, part),
    );
    const fixed = new Map<Node, boolean>(chosen.map((raw, i) => [nodes[i] as Node, raw.fixed]));
    const ordering = first(section, 'qti-ordering');
    if (ordering && truthy(ordering.attributes['shuffle'])) {
      // An invisible section that does not keep together is dissolved into the shuffle.
      const dissolves = (n: Node): boolean =>
        n.kind === 'section' &&
        !truthy(n.el.attributes['visible']) &&
        n.el.attributes['keep-together'] !== undefined &&
        !truthy(n.el.attributes['keep-together']) &&
        !first(n.el, 'qti-pre-condition') &&
        !first(n.el, 'qti-branch-rule');
      for (const n of nodes) if (dissolves(n)) dissolved.push(n.id);
      nodes = nodes.flatMap((n) =>
        dissolves(n)
          ? n.children.map((c) => {
              c.parent = parent;
              fixed.set(c, false);
              return c;
            })
          : [n],
      );
      const free = nodes.filter((n) => fixed.get(n) !== true);
      for (let i = free.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        const t = free[i] as Node;
        free[i] = free[j] as Node;
        free[j] = t;
      }
      let k = 0;
      nodes = nodes.map((n) => (fixed.get(n) === true ? n : (free[k++] as Node)));
    }
    return nodes;
  };

  const parts: Node[] = kids(test, 'qti-test-part').map((p) => {
    const part: Node = {
      kind: 'part',
      id: p.attributes['identifier'] ?? '',
      el: p,
      parent: undefined,
      children: [],
      occurrence: nextOccurrence('part', p.attributes['identifier'] ?? ''),
      part: undefined as unknown as Node,
    };
    part.part = part;
    part.children = buildChildren(p, part, part);
    return part;
  });

  const toPlan = (n: Node): PlanNode => ({
    kind: n.kind,
    identifier: n.id,
    occurrence: n.occurrence,
    ...(n.el.attributes['title'] === undefined ? {} : { title: n.el.attributes['title'] }),
    ...(n.kind === 'section' ? { visible: truthy(n.el.attributes['visible']) } : {}),
    ...(n.href === undefined ? {} : { href: n.href }),
    children: n.children.map(toPlan),
  });
  const plan: TestPlan = {
    parts: parts.map(toPlan),
    notSelected,
    messages: planMessages,
  };

  // ---- the sequence of steps ----
  const seq: Step[] = [];
  const enterAt = new Map<Node, number>();
  const leaveAt = new Map<Node, number>();
  const itemNodes: Node[] = [];
  const lay = (n: Node): void => {
    if (n.kind === 'item') {
      enterAt.set(n, seq.length);
      seq.push({ t: 'item', node: n });
      itemNodes.push(n);
      return;
    }
    enterAt.set(n, seq.length);
    seq.push({ t: 'enter', node: n });
    n.children.forEach(lay);
    leaveAt.set(n, seq.length);
    seq.push({ t: 'leave', node: n });
  };
  parts.forEach(lay);

  // ---- state ----
  const runs = new Map<Node, ItemRun>();
  const runOf = (n: Node): ItemRun => {
    let r = runs.get(n);
    if (!r) runs.set(n, (r = { status: 'pending', processed: false }));
    return r;
  };
  for (const n of itemNodes) runOf(n);
  const initial = createContext(test);
  let testOutcomes: Record<string, Value> = {};
  for (const d of initial.declarations.values())
    if (d.kind === 'outcome') testOutcomes[d.identifier] = initial.values.get(d.identifier) ?? null;
  const decisions: Decision[] = [];
  let idx = -1;
  let state: 'interacting' | 'closed' = 'interacting';
  const endedParts = new Set<Node>();
  const skipEval = new Set<Node>();
  // Dry run (min-time look-ahead): `advance` finds where it would land and changes nothing.
  let dryMode = false;
  let dryLanding: number | undefined;
  const drySkip = new Set<Node>();
  const skipSet = (): Set<Node> => (dryMode ? drySkip : skipEval);

  const wrap = (context: string): TraceSink | undefined => {
    const sink = options.trace;
    if (!sink) return undefined;
    return (e: TraceEvent) => {
      sink({ ...e, context });
    };
  };

  const isLinear = (n: Node): boolean => n.part.el.attributes['navigation-mode'] === 'linear';
  const isSimultaneous = (n: Node): boolean =>
    n.part.el.attributes['submission-mode'] === 'simultaneous';

  // ---- environment and rule evaluation ----
  const itemEnv = (n: Node): EnvironmentItem => {
    const run = runs.get(n);
    const attempted = (run?.session?.attempts.length ?? 0) > 0 && (run?.processed ?? false);
    return {
      item: options.items[n.href ?? ''] as XmlElement,
      responses: attempted ? (run?.session?.responses ?? {}) : {},
      outcomes: attempted ? (run?.session?.reportedOutcomes ?? {}) : {},
      attempted,
      selected: true,
    };
  };

  const scopeNodes: Node[] = [];
  const collectScopes = (n: Node): void => {
    if (n.kind === 'item') return;
    scopeNodes.push(n);
    n.children.forEach(collectScopes);
  };
  parts.forEach(collectScopes);

  const envTest = sectionDocs ? inlineSectionRefs(test, sectionDocs) : test;

  const environment = (): TestEnvironment => {
    const sessions: Record<string, EnvironmentItem> = {};
    const byRef = new Map<string, Node[]>();
    for (const n of itemNodes) byRef.set(n.id, [...(byRef.get(n.id) ?? []), n]);
    for (const [ref, list] of byRef) {
      const pick = [...list].reverse().find((n) => itemEnv(n).attempted) ?? list[0];
      if (pick) sessions[ref] = itemEnv(pick);
    }
    // Item references that selection left out: selected false.
    for (const ref of allItemRefs(test)) {
      if (sessions[ref.id]) continue;
      const item = options.items[ref.href];
      if (item)
        sessions[ref.id] = { item, responses: {}, outcomes: {}, attempted: false, selected: false };
    }
    const base = createTestEnvironment(envTest, sessions);
    return {
      ...base,
      itemVariable(ref, variable) {
        if (clock && variable === 'duration' && !byRef.has(ref)) {
          // impl§4.3: the time spent in a part or section is its built-in `duration`.
          const scopes = scopeNodes.filter((n) => n.id === ref);
          if (scopes.length > 0) {
            const at = clock();
            return float(scopes.reduce((sum, n) => sum + elapsedOf(n, at), 0));
          }
        }
        const m = /^(\d+)\.(.+)$/.exec(variable);
        const list = byRef.get(ref);
        const occurrence = m ? list?.[Number(m[1]) - 1] : undefined;
        if (m && occurrence) {
          return createTestEnvironment(envTest, { [ref]: itemEnv(occurrence) }).itemVariable?.(
            ref,
            m[2] ?? '',
          );
        }
        return base.itemVariable?.(ref, variable);
      },
    };
  };

  const holds = (
    rule: XmlElement,
    context: string,
    messages: ModelMessage[],
  ): { result: boolean; values: Record<string, Value> } => {
    const trace = dryMode ? undefined : wrap(context);
    const ctx = createContext(test, {
      environment: environment(),
      outcomes: testOutcomes,
      random,
      ...timeVariables(),
      ...(trace ? { trace } : {}),
    });
    if (ctx.trace) ctx.trace.phase = 'outcome';
    const result = evaluateRuleCondition(rule, ctx);
    messages.push(...ctx.messages);
    // The variables the condition read, evaluated once more for the record (no side effects).
    const values: Record<string, Value> = {};
    const walk = (e: XmlElement): void => {
      for (const c of e.children) {
        if (c.kind !== 'element') continue;
        const id = c.attributes['identifier'];
        if (c.name === 'qti-variable' && id !== undefined && !(id in values)) {
          values[id] = evaluate(
            c,
            createContext(test, {
              environment: environment(),
              outcomes: testOutcomes,
              random,
              ...timeVariables(),
            }),
          );
        }
        walk(c);
      }
    };
    walk(rule);
    return { result, values };
  };

  const runOutcomeProcessingNow = (messages: ModelMessage[]): void => {
    const trace = wrap('outcome-processing');
    const r = runOutcomeProcessing(test, {
      environment: environment(),
      random,
      ...timeVariables(),
      ...(trace ? { trace } : {}),
    });
    testOutcomes = r.outcomes;
    messages.push(...r.messages);
  };

  // ---- item control and sessions ----
  const chain = (n: Node): Node[] => {
    const out: Node[] = [];
    for (let c: Node | undefined = n; c; c = c.parent) out.push(c);
    return out;
  };

  const controlOf = (n: Node): ItemControl => {
    const levels = chain(n)
      .map((c) => first(c.el, 'qti-item-session-control'))
      .filter((e): e is XmlElement => e !== undefined);
    const attr = (name: string): string | undefined =>
      levels.map((l) => l.attributes[name]).find((v) => v !== undefined);
    const bool = (key: keyof typeof ISC_BOOLEANS): boolean => {
      const [name, dflt] = ISC_BOOLEANS[key];
      const v = attr(name);
      return v === undefined ? dflt : truthy(v);
    };
    return {
      maxAttempts: intAttr(attr('max-attempts')),
      showFeedback: bool('showFeedback'),
      allowReview: bool('allowReview'),
      showSolution: bool('showSolution'),
      allowComment: bool('allowComment'),
      allowSkipping: bool('allowSkipping'),
      validateResponses: bool('validateResponses'),
    };
  };

  interface LevelRef {
    readonly level: TimeLimit['level'];
    readonly id: string;
    /** `undefined` for the test itself. */
    readonly node: Node | undefined;
    readonly el: XmlElement;
  }

  /** The test and the nodes around `n` (the node itself included), outermost first. */
  const levelsOf = (n: Node | undefined): LevelRef[] => [
    { level: 'test', id: test.attributes['identifier'] ?? '', node: undefined, el: test },
    ...(n ? chain(n).reverse() : []).map((c): LevelRef => ({
      level: c.kind,
      id: c.id,
      node: c,
      el: c.el,
    })),
  ];

  const extra = options.extraTime;
  const positive = (n: number): boolean => Number.isFinite(n) && n > 0;

  /** The limits of a level; `effective` applies `options.extraTime` to max-time (the clock side). */
  const limitOf = (lv: LevelRef, effective = false): TimeLimit | undefined => {
    const t = first(lv.el, 'qti-time-limits');
    if (!t) return undefined;
    const num = (v: string | undefined): number | undefined =>
      v !== undefined && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined;
    const extend = (v: number | undefined): number | undefined => {
      if (v === undefined || !effective || !extra) return v;
      if ('unlimited' in extra) return undefined;
      if ('multiplier' in extra) return positive(extra.multiplier) ? v * extra.multiplier : v;
      return lv.level === 'test' && positive(extra.fixedMinutes) ? v + extra.fixedMinutes * 60 : v;
    };
    const min = num(t.attributes['min-time']);
    const max = extend(num(t.attributes['max-time']));
    return {
      level: lv.level,
      identifier: lv.id,
      ...(min === undefined ? {} : { minTime: min }),
      ...(max === undefined ? {} : { maxTime: max }),
      allowLateSubmission: truthy(t.attributes['allow-late-submission']),
    };
  };

  const limitsOf = (n: Node): TimeLimit[] => levelsOf(n).flatMap((lv) => limitOf(lv) ?? []);

  // ---- the clock (reading 6) ----
  const clock = options.now;
  interface Timer {
    acc: number;
    since: number | undefined;
  }
  const timers = new Map<Node, Timer>();
  const testTimer: Timer = { acc: 0, since: clock?.() };
  const timerOf = (n: Node): Timer => {
    let t = timers.get(n);
    if (!t) timers.set(n, (t = { acc: 0, since: undefined }));
    return t;
  };
  const spent = (t: Timer, at: number): number =>
    t.acc + (t.since === undefined ? 0 : Math.max(0, at - t.since));
  const elapsedOf = (n: Node | undefined, at: number): number =>
    spent(n ? timerOf(n) : testTimer, at);

  /** Starts the timers of the scopes the candidate is in and stops the others. */
  const syncTimers = (): void => {
    if (!clock) return;
    const at = clock();
    const active = state === 'closed' || idx < 0 ? [] : chain((seq[idx] as Step).node);
    for (const [n, t] of timers) {
      if (t.since !== undefined && !active.includes(n)) {
        t.acc = spent(t, at);
        t.since = undefined;
      }
    }
    for (const n of active) {
      const t = timerOf(n);
      if (t.since === undefined) t.since = at;
    }
    if (state === 'closed' && testTimer.since !== undefined) {
      testTimer.acc = spent(testTimer, at);
      testTimer.since = undefined;
    }
  };

  const statusOf = (lv: LevelRef, at: number): TimeStatus => {
    const lim = limitOf(lv, true);
    const elapsed = elapsedOf(lv.node, at);
    const linear = lv.node ? isLinear(lv.node) : false;
    // info§7.40.1: min-time is limited to linear navigation for sections and items only; a test
    // part and the test itself always have it.
    const applies = lv.level === 'test' || lv.level === 'part' || linear;
    const max = lim?.maxTime;
    const min = lim?.minTime;
    const expired = max !== undefined && elapsed > max;
    const minRemaining = applies && min !== undefined ? Math.max(0, min - elapsed) : undefined;
    return {
      level: lv.level,
      identifier: lv.id,
      elapsed,
      ...(min === undefined ? {} : { minTime: min }),
      ...(max === undefined ? {} : { maxTime: max, remaining: Math.max(0, max - elapsed) }),
      ...(minRemaining === undefined ? {} : { minRemaining }),
      allowLateSubmission: lim?.allowLateSubmission ?? false,
      state: expired ? 'expired' : (minRemaining ?? 0) > 0 ? 'must-wait' : 'running',
    };
  };

  /** The levels around `n` whose `max-time` is exceeded, outermost first. */
  const expiredAround = (n: Node, at: number): Array<{ lv: LevelRef; status: TimeStatus }> =>
    levelsOf(n)
      .map((lv) => ({ lv, status: statusOf(lv, at) }))
      .filter((x) => x.status.state === 'expired');

  const timedOutList = (list: Node[], scope: LevelRef, out: TimedOutEntry[]): void => {
    for (const n of list) {
      const run = runOf(n);
      if (run.status !== 'pending') continue;
      run.status = 'skipped';
      run.timedOutBy = { level: scope.level, identifier: scope.id };
      out.push({ identifier: n.id, occurrence: n.occurrence, level: scope.level, owner: scope.id });
    }
  };

  /**
   * The question on screen when its scope ran out of time, not handed in, and left: its submit is
   * refused (info§7.40.3), so the time is the reason it was not handed in. Only when a level around
   * it refuses a late response: with allow-late-submission on every expired level the student could
   * still hand it in, so leaving it is a choice. It keeps its status (it was presented) and gets
   * `timedOutBy`, the level that refuses; it is not in `timedOut`, which lists the questions
   * skipped. In a simultaneous part the responses kept so far are still processed (info§2.8.2).
   */
  const timedOutCurrent = (cur: Node, at: number): void => {
    if (isSimultaneous(cur)) return;
    const refused = expiredAround(cur, at).find((x) => !x.status.allowLateSubmission);
    if (!refused) return;
    const run = runOf(cur);
    if (run.processed && (run.session?.attempts.length ?? 0) > 0) return;
    run.timedOutBy ??= { level: refused.lv.level, identifier: refused.lv.id };
  };

  /** QTI_CONTEXT and the context variables of the engine (info§2.2.2.1); the item sessions get them too. */
  const contextVariables: Record<string, Value> = {
    ...options.context?.variables,
    QTI_CONTEXT: qtiContextValue(
      {
        testIdentifier: test.attributes['identifier'] ?? '',
        ...(options.context?.candidateIdentifier === undefined
          ? {}
          : { candidateIdentifier: options.context.candidateIdentifier }),
        ...(options.context?.environmentIdentifier === undefined
          ? {}
          : { environmentIdentifier: options.context.environmentIdentifier }),
      },
      options.context?.variables?.['QTI_CONTEXT'] ?? null,
    ),
  };

  /** The variables of a test-level run: the context and, with a clock, the test `duration`. */
  const timeVariables = (): { variables: Record<string, Value> } => ({
    variables: {
      ...contextVariables,
      ...(clock ? { duration: float(elapsedOf(undefined, clock())) } : {}),
    },
  });

  const ensureSession = (n: Node): ItemAttemptSession => {
    const run = runOf(n);
    if (run.session) return run.session;
    const itemEl = options.items[n.href ?? ''] as XmlElement;
    const control = controlOf(n);
    // qti-template-default: expressions of the test, evaluated now (info§5.152).
    const templateDefaults: Record<string, Value> = {};
    for (const td of kids(n.el, 'qti-template-default')) {
      const expr = kids(td)[0];
      const id = td.attributes['template-identifier'];
      if (!expr || id === undefined) continue;
      const ctx = createContext(test, {
        environment: environment(),
        outcomes: testOutcomes,
        random,
        ...timeVariables(),
      });
      templateDefaults[id] = evaluate(expr, ctx);
    }
    const trace = wrap(`item:${n.id}#${String(n.occurrence)}`);
    run.session = createItemSession(itemEl, {
      random: seeded(Math.floor(random() * 2 ** 31)),
      ...(control.maxAttempts === undefined ? {} : { maxAttempts: control.maxAttempts }),
      ...(options.resolveTemplate ? { resolveTemplate: options.resolveTemplate } : {}),
      ...(fragments
        ? { fragments, ...(n.href === undefined ? {} : { fragmentBase: n.href }) }
        : {}),
      variables: contextVariables,
      ...(Object.keys(templateDefaults).length > 0 ? { templateDefaults } : {}),
      ...(trace ? { trace } : {}),
    });
    return run.session;
  };

  // ---- moving ----
  type Skipped = NavigationResult['skipped'][number];
  const itemsBetween = (from: number, to: number): Node[] =>
    seq
      .slice(from + 1, to)
      .filter((s) => s.t === 'item')
      .map((s) => s.node);

  /**
   * Leaving a scope whose time ran out in a nonlinear part: the questions of that scope the student
   * had not handed in, before the one on screen as well as after it, can no longer be reached (a
   * scope that ran out cannot be entered again, reading 6), so the time is their reason. Not yet
   * reached: skipped and listed in `out`; opened and left without handing in: `timedOutBy` only.
   * Questions outside the scope keep "not handed in". The question on screen is `timedOutCurrent`.
   * A linear part cannot go back, so a question left there was left for good before the time ran
   * out; a simultaneous part still processes the responses kept so far (info§2.8.2).
   */
  const timedOutInScope = (cur: Node, scope: LevelRef, out: TimedOutEntry[]): void => {
    if (isLinear(cur) || isSimultaneous(cur) || scope.level === 'item') return;
    const list =
      scope.level === 'test'
        ? itemNodes
        : itemsBetween(
            enterAt.get(scope.node as Node) as number,
            leaveAt.get(scope.node as Node) as number,
          );
    const mine = list.filter((n) => n !== cur && n.part === cur.part);
    timedOutList(mine, scope, out);
    for (const n of mine) {
      const run = runOf(n);
      if (run.status !== 'presented') continue;
      if (run.processed && (run.session?.attempts.length ?? 0) > 0) continue;
      run.timedOutBy ??= { level: scope.level, identifier: scope.id };
    }
  };

  const markSkipped = (
    list: Node[],
    rule: 'pre-condition' | 'branch-rule',
    owner: string,
    skipped: Skipped[],
  ): void => {
    if (dryMode) return;
    // The rule that skips is the one decided last (a failed pre-condition, a jump).
    const d = decisions[decisions.length - 1];
    const index = d && d.owner === owner && d.kind === rule ? d.index : 0;
    const done: Array<{ identifier: string; occurrence: number }> = [];
    for (const n of list) {
      const run = runOf(n);
      if (run.status !== 'pending') continue;
      run.status = 'skipped';
      run.skippedBy = { rule, owner, index };
      skipped.push({ identifier: n.id, occurrence: n.occurrence, rule, owner, index });
      done.push({ identifier: n.id, occurrence: n.occurrence });
    }
    if (d && d.owner === owner && d.kind === rule && done.length > 0) {
      decisions[decisions.length - 1] = { ...d, skipped: [...d.skipped, ...done] };
    }
  };

  const ruleIndex = (owner: XmlElement, rule: XmlElement): number =>
    owner.children
      .filter(
        (c): c is XmlElement =>
          c.kind === 'element' &&
          c.ns === QTI_ASI_NAMESPACE &&
          (c.name === 'qti-pre-condition' || c.name === 'qti-branch-rule'),
      )
      .indexOf(rule);

  const decide = (owner: Node, messages: ModelMessage[]): Jump | undefined => {
    for (const rule of kids(owner.el, 'qti-branch-rule')) {
      const { result, values } = holds(rule, `branch-rule:${owner.id}`, messages);
      const target = rule.attributes['target'] ?? '';
      record({
        kind: 'branch-rule',
        owner: owner.id,
        ownerKind: owner.kind,
        occurrence: owner.occurrence,
        index: ruleIndex(owner.el, rule),
        result,
        values,
        skipped: [],
        target,
      });
      if (!result) continue;
      const kind =
        target === 'EXIT_SECTION'
          ? 'exit-section'
          : target === 'EXIT_TESTPART'
            ? 'exit-testpart'
            : target === 'EXIT_TEST'
              ? 'exit-test'
              : 'node';
      return { kind, owner, target };
    }
    return undefined;
  };

  const record = (d: Omit<Decision, 'effect'> & { effect?: string }): void => {
    if (!dryMode) decisions.push(d);
  };

  const lastDecision = (effect: string): void => {
    if (dryMode) return;
    const d = decisions[decisions.length - 1];
    if (d) decisions[decisions.length - 1] = { ...d, effect };
  };

  /** The `duration` option of an item submit: the time since the attempt began (clock only). */
  const attemptDuration = (n: Node, run: ItemRun): { duration?: number } => {
    if (!clock) return {};
    const total = elapsedOf(n, clock());
    const duration = Math.max(0, total - (run.attemptMark ?? 0));
    run.attemptMark = total;
    return { duration };
  };

  const processPart = (part: Node, messages: ModelMessage[]): void => {
    if (dryMode) return;
    if (endedParts.has(part)) return;
    endedParts.add(part);
    if (!isSimultaneous(part)) return;
    for (const n of itemNodes) {
      if (n.part !== part) continue;
      const run = runOf(n);
      if (run.status !== 'presented' || run.processed) continue;
      const r = ensureSession(n).submit(run.pending ?? {}, attemptDuration(n, run));
      run.processed = true;
      messages.push(...r.messages);
    }
    runOutcomeProcessingNow(messages);
  };

  const endTest = (skipped: Skipped[], messages: ModelMessage[], by: string): void => {
    if (dryMode) {
      dryLanding = -1;
      return;
    }
    const cur = idx >= 0 ? seq[idx] : undefined;
    const part = cur?.node.part;
    if (part) processPart(part, messages);
    markSkipped(itemNodes, 'branch-rule', by, skipped);
    state = 'closed';
    idx = -1;
  };

  /** Where the jump lands (the step to handle next), or `undefined` when the test ends. */
  const applyJump = (
    jump: Jump,
    at: number,
    skipped: Skipped[],
    messages: ModelMessage[],
  ): number | undefined => {
    const owner = jump.owner;
    switch (jump.kind) {
      case 'exit-test':
        lastDecision('exit-test');
        endTest(skipped, messages, owner.id);
        return undefined;
      case 'exit-testpart': {
        lastDecision('exit-testpart');
        const leave = leaveAt.get(owner.part) as number;
        if (owner.kind === 'part') return at + 1;
        markSkipped(itemsBetween(at, leave), 'branch-rule', owner.id, skipped);
        return leave;
      }
      case 'exit-section': {
        const section = owner.parent;
        if (!section || section.kind !== 'section' || owner.kind === 'part') {
          lastDecision('ignored');
          return at + 1;
        }
        // On an item: the section it is in. On a section: the section around it.
        lastDecision('exit-section');
        const leave = leaveAt.get(section) as number;
        markSkipped(itemsBetween(at, leave), 'branch-rule', owner.id, skipped);
        return leave;
      }
      default: {
        const target = jump.target ?? '';
        const limit = owner.kind === 'part' ? seq.length : (leaveAt.get(owner.part) as number) + 1;
        for (let j = at + 1; j < limit; j++) {
          const s = seq[j] as Step;
          if (s.t === 'leave' || s.node.id !== target) continue;
          if ((s.node.kind === 'part') !== (owner.kind === 'part')) continue;
          lastDecision('jump');
          markSkipped(itemsBetween(at, j), 'branch-rule', owner.id, skipped);
          return j;
        }
        lastDecision('ignored');
        messages.push({ code: 'rp.branch-target-invalid', params: { owner: owner.id, target } });
        return at + 1;
      }
    }
  };

  /** Moves from the step `from` (the current item, or -1) to the next item to present. */
  const advance = (
    from: number,
    skipped: Skipped[],
    messages: ModelMessage[],
    quiet = false,
  ): void => {
    let next = from + 1;
    let jump: Jump | undefined;
    let jumpAt = from;
    const cur = from >= 0 ? (seq[from] as Step) : undefined;
    if (!quiet && cur && cur.t === 'item' && isLinear(cur.node)) jump = decide(cur.node, messages);
    for (;;) {
      if (jump) {
        const landed = applyJump(jump, jumpAt, skipped, messages);
        jump = undefined;
        if (landed === undefined) return;
        next = landed;
      }
      if (next >= seq.length) {
        const lastPart = parts[parts.length - 1];
        if (lastPart) processPart(lastPart, messages);
        if (dryMode) {
          dryLanding = -1;
          return;
        }
        state = 'closed';
        idx = -1;
        return;
      }
      const s = seq[next] as Step;
      if (s.t === 'enter') {
        const n = s.node;
        const rules = kids(n.el, 'qti-pre-condition');
        const active = n.kind === 'part' || isLinear(n);
        const failed =
          active &&
          rules.some((r) => {
            const { result, values } = holds(r, `pre-condition:${n.id}`, messages);
            record({
              kind: 'pre-condition',
              owner: n.id,
              ownerKind: n.kind,
              occurrence: n.occurrence,
              index: ruleIndex(n.el, r),
              result,
              values,
              skipped: [],
              ...(result ? {} : { effect: 'skip' }),
            });
            return !result;
          });
        if (failed) {
          const leave = leaveAt.get(n) as number;
          markSkipped(itemsBetween(next, leave), 'pre-condition', n.id, skipped);
          skipSet().add(n);
          next = leave;
          continue;
        }
        if (n.kind === 'part' && !isLinear(n)) {
          // A nonlinear part creates its item sessions when it starts (info§5.152).
          if (!dryMode) for (const i of itemNodes) if (i.part === n) ensureSession(i);
        }
        next++;
        continue;
      }
      if (s.t === 'item') {
        const n = s.node;
        const rules = isLinear(n) ? kids(n.el, 'qti-pre-condition') : [];
        const failed = rules.some((r) => {
          const { result, values } = holds(r, `pre-condition:${n.id}`, messages);
          record({
            kind: 'pre-condition',
            owner: n.id,
            ownerKind: 'item',
            occurrence: n.occurrence,
            index: ruleIndex(n.el, r),
            result,
            values,
            skipped: [],
            ...(result ? {} : { effect: 'skip' }),
          });
          return !result;
        });
        if (failed) {
          markSkipped([n], 'pre-condition', n.id, skipped);
          next++;
          continue;
        }
        if (dryMode) {
          dryLanding = next;
          return;
        }
        const run = runOf(n);
        run.status = 'presented';
        ensureSession(n);
        idx = next;
        return;
      }
      // leave
      const n = s.node;
      if (skipSet().has(n)) {
        next++;
        continue;
      }
      if (n.kind === 'part') {
        processPart(n, messages);
        jump = decide(n, messages);
        if (jump) jumpAt = next;
        else next++;
        continue;
      }
      if (isLinear(n)) jump = decide(n, messages);
      if (jump) jumpAt = next;
      else next++;
    }
  };

  // ---- API ----
  const startMessages: ModelMessage[] = [];
  const startSkipped: Skipped[] = [];
  advance(-1, startSkipped, startMessages);
  syncTimers();

  const lockOf = (n: Node): Pick<TestPosition, 'locked'> => {
    if (!clock) return {};
    const outer = expiredAround(n, clock())[0];
    return outer ? { locked: { level: outer.lv.level, identifier: outer.lv.id } } : {};
  };

  const positionOf = (): TestPosition | null => {
    if (idx < 0) return null;
    const n = (seq[idx] as Step).node;
    const sections = chain(n)
      .filter((c) => c.kind === 'section')
      .map((c) => c.id)
      .reverse();
    return {
      item: n.id,
      occurrence: n.occurrence,
      href: n.href ?? '',
      part: n.part.id,
      sections,
      navigationMode: isLinear(n) ? 'linear' : 'nonlinear',
      submissionMode: isSimultaneous(n) ? 'simultaneous' : 'individual',
      control: controlOf(n),
      timeLimits: limitsOf(n),
      ...lockOf(n),
      session: ensureSession(n),
    };
  };

  const result = (
    skipped: Skipped[],
    messages: ModelMessage[],
    timedOut: TimedOutEntry[] = [],
  ): NavigationResult => {
    syncTimers();
    return {
      position: positionOf(),
      skipped,
      ...(timedOut.length > 0 ? { timedOut } : {}),
      messages,
    };
  };

  const session: TestSession = {
    plan,
    get state() {
      return state;
    },
    get position() {
      return positionOf();
    },
    get outcomes() {
      return testOutcomes;
    },
    get decisions() {
      return decisions;
    },
    items() {
      const selected = itemNodes.map((n): ItemRecord => {
        const run = runOf(n);
        const attempted = run.processed && (run.session?.attempts.length ?? 0) > 0;
        return {
          identifier: n.id,
          occurrence: n.occurrence,
          status: run.status,
          attempted,
          ...(run.skippedBy ? { skippedBy: run.skippedBy } : {}),
          ...(run.timedOutBy ? { timedOutBy: run.timedOutBy } : {}),
        };
      });
      const dropped = notSelected
        .filter((x) => x.kind === 'item' && x.reason === 'not-selected')
        .map((x): ItemRecord => ({
          identifier: x.identifier,
          occurrence: 1,
          status: 'not-selected',
          attempted: false,
        }));
      return [...selected, ...dropped];
    },
    submit(responses = {}, submitOptions = {}) {
      const messages: ModelMessage[] = [];
      const cur = idx >= 0 ? (seq[idx] as Step).node : undefined;
      if (!cur) {
        return {
          attempt: null,
          outcomes: testOutcomes,
          messages: [{ code: 'rp.test-closed' }],
          canRetry: false,
        };
      }
      const run = runOf(cur);
      let late = false;
      if (clock) {
        // info§7.40.3: beyond max-time a response is accepted only with allow-late-submission.
        const expired = expiredAround(cur, clock());
        const refused = expired.find((x) => !x.status.allowLateSubmission);
        const shown = refused ?? expired[0];
        if (shown) {
          const params = {
            level: shown.lv.level,
            identifier: shown.lv.id,
            maxTime: shown.status.maxTime ?? 0,
            elapsed: shown.status.elapsed,
          };
          if (refused) {
            return {
              attempt: null,
              outcomes: testOutcomes,
              messages: [{ code: 'rp.time-limit-exceeded', params }],
              canRetry: false,
            };
          }
          late = true;
          messages.push({ code: 'rp.late-submission-accepted', params });
        }
      }
      const itemSession = ensureSession(cur);
      if (!isSimultaneous(cur) && !controlOf(cur).allowSkipping && skips(cur, responses)) {
        // info§7.19.6: with allow-skipping false the item cannot be submitted without a response.
        return {
          attempt: null,
          outcomes: testOutcomes,
          messages: [{ code: 'rp.skipping-not-allowed', params: { item: cur.id } }],
          canRetry: true,
        };
      }
      if (!isSimultaneous(cur) && controlOf(cur).validateResponses) {
        // info§7.19.7: with validate-responses true an invalid response cannot be submitted.
        const violations = checkResponses(
          options.items[cur.href ?? ''] as XmlElement,
          responses,
          fragments
            ? { fragments, ...(cur.href === undefined ? {} : { fragmentBase: cur.href }) }
            : {},
        ).filter((v) => v.blocking);
        if (violations.length > 0) {
          return {
            attempt: null,
            outcomes: testOutcomes,
            messages: [
              {
                code: 'rp.responses-invalid',
                params: { item: cur.id, count: violations.length },
              },
              ...violations.map((v) => ({ code: v.code, params: v.params })),
            ],
            canRetry: true,
          };
        }
      }
      if (isSimultaneous(cur)) {
        run.pending = responses;
        return {
          attempt: null,
          outcomes: testOutcomes,
          messages,
          canRetry: true,
          ...(late ? { late } : {}),
        };
      }
      const attempt = itemSession.submit(responses, {
        ...attemptDuration(cur, run),
        ...submitOptions,
      });
      run.processed = run.processed || itemSession.attempts.length > 0;
      messages.push(...attempt.messages);
      if (!attempt.messages.some((m) => m.code === 'rp.session-closed'))
        runOutcomeProcessingNow(messages);
      return {
        attempt,
        outcomes: testOutcomes,
        messages,
        canRetry: itemSession.state !== 'closed',
        maximum: itemSession.maximum,
        ...(late ? { late } : {}),
      };
    },
    next() {
      const skipped: Skipped[] = [];
      const messages: ModelMessage[] = [];
      if (idx < 0) return result(skipped, [{ code: 'rp.test-closed' }]);
      const cur = (seq[idx] as Step).node;
      const run = runOf(cur);
      const control = controlOf(cur);
      if (clock) {
        const at = clock();
        const lock = expiredAround(cur, at)[0];
        if (lock) {
          // Time ran out: leave the expired scope (reading 6); allow-skipping does not apply.
          const timedOut: TimedOutEntry[] = [];
          timedOutCurrent(cur, at);
          timedOutInScope(cur, lock.lv, timedOut);
          if (lock.lv.level === 'test') {
            processPart(cur.part, messages);
            timedOutList(itemNodes, lock.lv, timedOut);
            state = 'closed';
            idx = -1;
          } else if (lock.lv.level === 'item') {
            if (isLinear(cur)) advance(idx, skipped, messages);
            else advanceSequential(skipped, messages);
          } else {
            const scope = lock.lv.node as Node;
            const leave = leaveAt.get(scope) as number;
            timedOutList(itemsBetween(idx, leave), lock.lv, timedOut);
            advance(leave - 1, skipped, messages, true);
          }
          return result(skipped, messages, timedOut);
        }
        const wait = minTimeBlock(cur, at);
        if (wait) return result(skipped, [wait]);
      }
      if (
        !isSimultaneous(cur) &&
        !control.allowSkipping &&
        responseIds(cur).length > 0 &&
        !(run.session && run.session.attempts.length > 0)
      ) {
        return result(skipped, [{ code: 'rp.skipping-not-allowed', params: { item: cur.id } }]);
      }
      if (isLinear(cur)) advance(idx, skipped, messages);
      else advanceSequential(skipped, messages);
      return result(skipped, messages);
    },
    reachable(item, occurrence = 1) {
      const cur = idx >= 0 ? (seq[idx] as Step).node : undefined;
      if (!cur || isLinear(cur)) return false;
      const target = itemNodes.find(
        (n) => n.part === cur.part && n.id === item && n.occurrence === occurrence,
      );
      if (!target) return false;
      return !clock || expiredAround(target, clock()).length === 0;
    },
    goto(item, occurrence = 1) {
      const skipped: Skipped[] = [];
      const cur = idx >= 0 ? (seq[idx] as Step).node : undefined;
      if (!cur) return result(skipped, [{ code: 'rp.test-closed' }]);
      if (isLinear(cur))
        return result(skipped, [{ code: 'rp.goto-linear', params: { part: cur.part.id } }]);
      const target = itemNodes.find(
        (n) => n.part === cur.part && n.id === item && n.occurrence === occurrence,
      );
      if (!target) return result(skipped, [{ code: 'rp.goto-unknown', params: { item } }]);
      if (clock) {
        const out = expiredAround(target, clock())[0];
        if (out) {
          return result(skipped, [
            {
              code: 'rp.time-limit-exceeded',
              params: {
                level: out.lv.level,
                identifier: out.lv.id,
                maxTime: out.status.maxTime ?? 0,
                elapsed: out.status.elapsed,
              },
            },
          ]);
        }
      }
      // Leaving a question whose time ran out: it cannot be entered again (reading 6).
      const timedOut: TimedOutEntry[] = [];
      if (clock) {
        const at = clock();
        timedOutCurrent(cur, at);
        const lock = expiredAround(cur, at)[0];
        if (lock) timedOutInScope(cur, lock.lv, timedOut);
      }
      idx = enterAt.get(target) as number;
      runOf(target).status = 'presented';
      return result(skipped, [], timedOut);
    },
    finish() {
      const skipped: Skipped[] = [];
      const messages: ModelMessage[] = [];
      const timedOut: TimedOutEntry[] = [];
      if (state === 'closed') return result(skipped, [{ code: 'rp.test-closed' }]);
      if (clock && idx >= 0) {
        const cur = (seq[idx] as Step).node;
        const at = clock();
        const lock = expiredAround(cur, at)[0];
        if (!lock) {
          const wait = minTimeBlock(cur, at, true);
          if (wait) return result(skipped, [wait]);
        } else {
          // Finish in a scope that ran out of time: what the time took is said as such (reading 6).
          timedOutCurrent(cur, at);
          timedOutInScope(cur, lock.lv, timedOut);
          if (lock.lv.level === 'test') timedOutList(itemNodes, lock.lv, timedOut);
          else if (lock.lv.level !== 'item') {
            timedOutList(
              itemsBetween(idx, leaveAt.get(lock.lv.node as Node) as number),
              lock.lv,
              timedOut,
            );
          }
        }
      }
      endTest(skipped, messages, 'finish');
      return result(skipped, messages, timedOut);
    },
    maximum() {
      const seen = new Set<string>();
      const items: XmlElement[] = [];
      for (const n of itemNodes) {
        if (seen.has(n.id)) continue;
        const env = itemEnv(n);
        if (env.selected === false) continue;
        seen.add(n.id);
        items.push(env.item);
      }
      return sumOfMaxima(items);
    },
    time() {
      if (!clock) return { levels: [] };
      const at = clock();
      const cur = idx >= 0 ? (seq[idx] as Step).node : undefined;
      const levels = levelsOf(cur).map((lv) => statusOf(lv, at));
      const outer = levels.find((l) => l.state === 'expired');
      return {
        levels,
        ...(outer ? { locked: { level: outer.level, identifier: outer.identifier } } : {}),
      };
    },
  };

  /**
   * Where `next` would land: the step index of the item that follows, or -1 when the test ends.
   * A dry run of `advance` (branch rules and pre-conditions included), nothing changes.
   */
  function landingOf(cur: Node): number {
    dryMode = true;
    drySkip.clear();
    dryLanding = undefined;
    try {
      if (isLinear(cur)) advance(idx, [], [], false);
      else {
        for (let j = idx + 1; j < seq.length; j++) {
          const s = seq[j] as Step;
          if (s.t === 'item' && s.node.part === cur.part) {
            dryLanding = j;
            break;
          }
          if (s.t === 'leave' && s.node === cur.part) {
            advance(j - 1, [], [], true);
            break;
          }
        }
      }
    } finally {
      dryMode = false;
    }
    return dryLanding ?? -1;
  }

  /** The response variables of the item behind `n`. */
  function responseDeclarations(n: Node): Declaration[] {
    const item = options.items[n.href ?? ''];
    return item
      ? [...readDeclarations(item, []).values()].filter((d) => d.kind === 'response')
      : [];
  }
  const responseIds = (n: Node): string[] => responseDeclarations(n).map((d) => d.identifier);

  /**
   * Skipped (info§7.19.6): every response variable is submitted with its default value or NULL.
   * An item without response variables is never skipped: there is nothing to answer.
   */
  function skips(n: Node, responses: Readonly<Record<string, Value>>): boolean {
    const decls = responseDeclarations(n);
    if (decls.length === 0) return false;
    return decls.every((d) => {
      const v = responses[d.identifier] ?? null;
      return v === null || valueEquals(v, d.defaultValue);
    });
  }

  /**
   * `min-time` (info§7.40.1): refuses to leave an item, a section, a test part or the test that
   * was open for less than its `min-time`. What is left is decided by the real next step (branch
   * rules and pre-conditions evaluated ahead), or by the end of the test when `ending`. Item and
   * section only count in a linear part; part and test always.
   */
  function minTimeBlock(cur: Node, at: number, ending = false): ModelMessage | undefined {
    const landing = ending ? -1 : landingOf(cur);
    const keep = new Set<Node>(landing >= 0 ? chain((seq[landing] as Step).node) : []);
    const left: LevelRef[] = chain(cur)
      .filter((c) => !keep.has(c))
      .map((c) => ({ level: c.kind, id: c.id, node: c, el: c.el }));
    if (landing < 0) left.push(levelsOf(undefined)[0] as LevelRef);
    for (const lv of left) {
      const st = statusOf(lv, at);
      if ((st.minRemaining ?? 0) > 0) {
        return {
          code: 'rp.min-time-not-reached',
          params: {
            level: st.level,
            identifier: st.identifier,
            minTime: st.minTime ?? 0,
            elapsed: st.elapsed,
          },
        };
      }
    }
    return undefined;
  }

  /** Nonlinear: the next item of the planned order; past the last one the part ends. */
  function advanceSequential(skipped: Skipped[], messages: ModelMessage[]): void {
    const cur = (seq[idx] as Step).node;
    for (let j = idx + 1; j < seq.length; j++) {
      const s = seq[j] as Step;
      if (s.t === 'item' && s.node.part === cur.part) {
        if (clock) {
          const out = expiredAround(s.node, clock())[0];
          if (out) {
            // A scope that ran out of time cannot be entered again (reading 6).
            const dropped: TimedOutEntry[] = [];
            timedOutList([s.node], out.lv, dropped);
            continue;
          }
        }
        idx = j;
        runOf(s.node).status = 'presented';
        ensureSession(s.node);
        return;
      }
      if (s.t === 'leave' && s.node === cur.part) {
        advance(j - 1 >= 0 ? j - 1 : -1, skipped, messages);
        return;
      }
    }
  }

  planned.set(session, { test, parts, dissolved });
  return session;
}

// ---- small things ---------------------------------------------------------------------------

/** Every item reference of the test, in document order (sections inlined from references excluded). */
function allItemRefs(test: XmlElement): Array<{ id: string; href: string }> {
  const out: Array<{ id: string; href: string }> = [];
  const walk = (el: XmlElement): void => {
    for (const c of kids(el)) {
      if (c.name === 'qti-assessment-item-ref')
        out.push({ id: c.attributes['identifier'] ?? '', href: c.attributes['href'] ?? '' });
      else walk(c);
    }
  };
  walk(test);
  return out;
}

/**
 * The test with every `qti-assessment-section-ref` replaced by the section it refers to (under the
 * identifier of the reference, as the plan names it), so that `qti-test-variables`,
 * `qti-outcome-maximum` and the like see the items of referred sections too (info§7.5: referred
 * sections are part of the test; ADR 0036). Unresolved references stay as they are.
 */
function inlineSectionRefs(
  el: XmlElement,
  sections: Readonly<Record<string, XmlElement>> | undefined,
  depth = 0,
): XmlElement {
  return {
    ...el,
    children: el.children.map((c) => {
      if (c.kind !== 'element') return c;
      if (c.name === 'qti-assessment-section-ref' && depth < 16) {
        const doc = sections?.[c.attributes['href'] ?? ''];
        if (doc) {
          const inlined = inlineSectionRefs(doc, sections, depth + 1);
          const id = c.attributes['identifier'] ?? doc.attributes['identifier'];
          return id === undefined
            ? inlined
            : { ...inlined, attributes: { ...inlined.attributes, identifier: id } };
        }
      }
      return inlineSectionRefs(c, sections, depth);
    }),
  };
}

/** Seeded generator (mulberry32), values in [0, 1). */
function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
