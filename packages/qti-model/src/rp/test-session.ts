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
 *    `qti-adaptive-selection` is not simulated (a message, no items); `xi:include` is not followed;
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
 *    (absent: 1; 0: unlimited; ignored for an adaptive item). `allow-skipping="false"` stops `next`
 *    on an item that was not submitted, in an individual part. `show-feedback`, `allow-review`,
 *    `show-solution`, `allow-comment` and `validate-responses` are reported in the position for the
 *    player and not enforced here.
 * 6. Time limits are data (`position.timeLimits`), there is no clock.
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
import { evaluate } from './operators';
import { createItemSession, type AttemptResult, type ItemAttemptSession } from './item-session';
import { createContext, evaluateRuleCondition, runOutcomeProcessing } from './processing';
import { createTestEnvironment, type ItemSession as EnvironmentItem } from './test-environment';
import type { TestEnvironment } from './context';
import type { TraceEvent, TraceSink } from './trace';
import type { Value } from './value';

// ---- public types ---------------------------------------------------------------------------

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
  readonly session: ItemAttemptSession;
}

export type ItemStatus = 'not-selected' | 'pending' | 'presented' | 'skipped';

export interface ItemRecord {
  readonly identifier: string;
  readonly occurrence: number;
  readonly status: ItemStatus;
  /** At least one attempt was processed (ADR 0036: skipped is not attempted). */
  readonly attempted: boolean;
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
  /** Ends the test: a simultaneous part is submitted, the rest is skipped. */
  finish(): NavigationResult;
}

// ---- helpers --------------------------------------------------------------------------------

const isQti = (c: { kind: string }): c is XmlElement => c.kind === 'element';
const kids = (el: XmlElement, ...names: string[]): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement =>
      isQti(c) && c.ns === QTI_ASI_NAMESPACE && (names.length === 0 || names.includes(c.name)),
  );
const first = (el: XmlElement, name: string): XmlElement | undefined => kids(el, name)[0];
const truthy = (v: string | undefined): boolean => v?.trim() === 'true' || v?.trim() === '1';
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
export function createTestSession(test: XmlElement, options: TestSessionOptions): TestSession {
  const random = options.random ?? seeded(options.seed ?? 0);
  const planMessages: ModelMessage[] = [];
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
        const doc = options.sections?.[href];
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

  const envTest = options.sections ? inlineSectionRefs(test, options.sections) : test;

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
    const trace = wrap(context);
    const ctx = createContext(test, {
      environment: environment(),
      outcomes: testOutcomes,
      random,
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
            createContext(test, { environment: environment(), outcomes: testOutcomes, random }),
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

  const limitsOf = (n: Node): TimeLimit[] => {
    const out: TimeLimit[] = [];
    const add = (level: TimeLimit['level'], id: string, el: XmlElement): void => {
      const t = first(el, 'qti-time-limits');
      if (!t) return;
      const num = (v: string | undefined): number | undefined =>
        v !== undefined && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined;
      const min = num(t.attributes['min-time']);
      const max = num(t.attributes['max-time']);
      out.push({
        level,
        identifier: id,
        ...(min === undefined ? {} : { minTime: min }),
        ...(max === undefined ? {} : { maxTime: max }),
        allowLateSubmission: truthy(t.attributes['allow-late-submission']),
      });
    };
    add('test', test.attributes['identifier'] ?? '', test);
    for (const c of chain(n).reverse()) add(c.kind, c.id, c.el);
    return out;
  };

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
      });
      templateDefaults[id] = evaluate(expr, ctx);
    }
    const trace = wrap(`item:${n.id}#${String(n.occurrence)}`);
    run.session = createItemSession(itemEl, {
      random: seeded(Math.floor(random() * 2 ** 31)),
      ...(control.maxAttempts === undefined ? {} : { maxAttempts: control.maxAttempts }),
      ...(options.resolveTemplate ? { resolveTemplate: options.resolveTemplate } : {}),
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

  const markSkipped = (
    list: Node[],
    rule: 'pre-condition' | 'branch-rule',
    owner: string,
    skipped: Skipped[],
  ): void => {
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
    decisions.push(d);
  };

  const lastDecision = (effect: string): void => {
    const d = decisions[decisions.length - 1];
    if (d) decisions[decisions.length - 1] = { ...d, effect };
  };

  const processPart = (part: Node, messages: ModelMessage[]): void => {
    if (endedParts.has(part)) return;
    endedParts.add(part);
    if (!isSimultaneous(part)) return;
    for (const n of itemNodes) {
      if (n.part !== part) continue;
      const run = runOf(n);
      if (run.status !== 'presented' || run.processed) continue;
      const r = ensureSession(n).submit(run.pending ?? {});
      run.processed = true;
      messages.push(...r.messages);
    }
    runOutcomeProcessingNow(messages);
  };

  const endTest = (skipped: Skipped[], messages: ModelMessage[], by: string): void => {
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
  const advance = (from: number, skipped: Skipped[], messages: ModelMessage[]): void => {
    let next = from + 1;
    let jump: Jump | undefined;
    let jumpAt = from;
    const cur = from >= 0 ? (seq[from] as Step) : undefined;
    if (cur && cur.t === 'item' && isLinear(cur.node)) jump = decide(cur.node, messages);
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
          skipEval.add(n);
          next = leave;
          continue;
        }
        if (n.kind === 'part' && !isLinear(n)) {
          // A nonlinear part creates its item sessions when it starts (info§5.152).
          for (const i of itemNodes) if (i.part === n) ensureSession(i);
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
        const run = runOf(n);
        run.status = 'presented';
        ensureSession(n);
        idx = next;
        return;
      }
      // leave
      const n = s.node;
      if (skipEval.has(n)) {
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
      session: ensureSession(n),
    };
  };

  const result = (skipped: Skipped[], messages: ModelMessage[]): NavigationResult => ({
    position: positionOf(),
    skipped,
    messages,
  });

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
      const itemSession = ensureSession(cur);
      if (isSimultaneous(cur)) {
        run.pending = responses;
        return { attempt: null, outcomes: testOutcomes, messages, canRetry: true };
      }
      const attempt = itemSession.submit(responses, submitOptions);
      run.processed = run.processed || itemSession.attempts.length > 0;
      messages.push(...attempt.messages);
      if (!attempt.messages.some((m) => m.code === 'rp.session-closed'))
        runOutcomeProcessingNow(messages);
      return {
        attempt,
        outcomes: testOutcomes,
        messages,
        canRetry: itemSession.state !== 'closed',
      };
    },
    next() {
      const skipped: Skipped[] = [];
      const messages: ModelMessage[] = [];
      if (idx < 0) return result(skipped, [{ code: 'rp.test-closed' }]);
      const cur = (seq[idx] as Step).node;
      const run = runOf(cur);
      const control = controlOf(cur);
      if (
        !isSimultaneous(cur) &&
        !control.allowSkipping &&
        !(run.session && run.session.attempts.length > 0)
      ) {
        return result(skipped, [{ code: 'rp.skipping-not-allowed', params: { item: cur.id } }]);
      }
      if (isLinear(cur)) advance(idx, skipped, messages);
      else advanceSequential(skipped, messages);
      return result(skipped, messages);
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
      idx = enterAt.get(target) as number;
      runOf(target).status = 'presented';
      return result(skipped, []);
    },
    finish() {
      const skipped: Skipped[] = [];
      const messages: ModelMessage[] = [];
      if (state === 'closed') return result(skipped, [{ code: 'rp.test-closed' }]);
      endTest(skipped, messages, 'finish');
      return result(skipped, messages);
    },
  };

  /** Nonlinear: the next item of the planned order; past the last one the part ends. */
  function advanceSequential(skipped: Skipped[], messages: ModelMessage[]): void {
    const cur = (seq[idx] as Step).node;
    for (let j = idx + 1; j < seq.length; j++) {
      const s = seq[j] as Step;
      if (s.t === 'item' && s.node.part === cur.part) {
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
