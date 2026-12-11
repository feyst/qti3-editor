/**
 * Preview signals (layer 3 of the validation, design step 11 spec brief §5): what only shows when
 * the item is run. Layer 1 is the XSD, layer 2 the rule catalog (`validation/`); this layer runs
 * the item session with a trace and explains what it saw. The model produces no sentences: the UI
 * translates `code` with `params` (ADR 0002). Every signal carries a `ruleId` and the `specRef`s
 * the way the catalog does (`PREVIEW_SIGNALS`); FB-01 is the static counterpart of
 * `feedback-not-shown` (its specRef comes from `RULE_META`), PREV-01 to PREV-03 are in the
 * `signals` list of the catalog.
 *
 * - `feedback-not-shown` (FB-01, info§5.93 modal feedback, info§5.49 block and info§5.52 inline feedback):
 *   a feedback element whose `outcome-identifier` value does not make it visible after the
 *   attempts. A `show` element is visible when the outcome value contains `identifier`, a `hide`
 *   element when it does not (NULL contains nothing). The signal says why (`reason`) and
 *   which assignments of that outcome ran (`ran`) or did not (`notRun`, with the path of the
 *   `qti-response-condition` branch that holds it and, when the condition was reached, the branch
 *   that was taken instead).
 * - `template-constraint-unsatisfiable` (info§5.150 template constraint, ADR 0014): template
 *   processing restarted `policy.maxTemplateAttempts` (100) times; `constraints` lists, per
 *   constraint, how often it failed. The template values are the declared defaults then.
 * - `null-score` (info§2.2.2.3 outcome variables, info§2.5 response processing): `SCORE` is NULL
 *   after the attempts. A numeric outcome without default starts at 0 (info§2.2.2.3), so NULL arises
 *   only when response processing assigns NULL (a sum with a NULL operand, `qti-null`) or SCORE
 *   is not numeric.
 * - `not-previewable` (info§2.11.3.2 custom operator, `qti-custom-interaction` (deprecated, ADR 0047), PCI: info§7.17#Derived_InteractionModule): the
 *   item uses a `qti-custom-operator` (the engine cannot run it, its value is NULL) or a
 *   `qti-portable-custom-interaction` whose module cannot be loaded (`canLoadModule`).
 */
import type { ModelMessage } from '../messages';
import type { XmlElement } from '../xml/nodes';
import { attr, qDescendants } from '../validation/context';
import { RULE_META } from '../validation/generated/rules';
import { buildPaths, parsePath, pathToString } from '../validation/path';
import type { Problem } from '../validation/types';
import { createItemSession, type ItemSessionOptions } from './item-session';
import { resolveItemIncludes } from '../xinclude';
import { DEFAULT_POLICY } from './context';
import { runTemplateProcessing } from './processing';
import type { TraceEvent } from './trace';
import { scalars, type Value } from './value';

export type PreviewSignalKind =
  'feedback-not-shown' | 'template-constraint-unsatisfiable' | 'null-score' | 'not-previewable';

export type PreviewSeverity = 'warning' | 'note';

interface SignalMeta {
  readonly ruleId: string;
  readonly severity: PreviewSeverity;
  readonly specRef: readonly string[];
}

/** Rule id, severity and spec paragraphs per signal kind, the way the catalog gives them. */
export const PREVIEW_SIGNALS: Readonly<Record<PreviewSignalKind, SignalMeta>> = {
  'feedback-not-shown': {
    ruleId: 'FB-01',
    severity: 'warning',
    specRef: RULE_META['FB-01']?.specRef ?? [],
  },
  'template-constraint-unsatisfiable': {
    ruleId: 'PREV-01',
    severity: 'warning',
    specRef: ['info§5.150#Data_TemplateConstraint', 'info§2.7.3'],
  },
  'null-score': {
    ruleId: 'PREV-02',
    severity: 'warning',
    specRef: ['info§2.2.2.3', 'info§2.5'],
  },
  'not-previewable': {
    ruleId: 'PREV-03',
    severity: 'note',
    specRef: [
      'info§5.37#Data_CustomOperator',
      'info§2.11.3.2',
      'info§5.36#Data_CustomInteraction',
      'info§5.106#Data_PortableCustomInteraction',
      'info§7.17#Derived_InteractionModule',
    ],
  },
};

export type FeedbackReason =
  /** The outcome is NULL: nothing assigned a value (or it assigned NULL). */
  | 'outcome-null'
  /** The outcome has a value but it does not contain the feedback identifier (`show-hide="show"`). */
  | 'identifier-not-in-value'
  /** The outcome contains the identifier and the feedback says `show-hide="hide"`. */
  | 'hidden-by-hide';

export interface AssignmentTrace {
  /** Path of the assigning rule (trace.ts form). */
  readonly path: string;
  readonly attempt?: number;
  readonly value: Value;
}

export interface UnreachedAssignment {
  /** Path of the `qti-set-outcome-value` (or lookup) that never ran. */
  readonly path: string;
  /** Path of the branch (`qti-response-if`/`-else-if`/`-else`) that holds it, if any. */
  readonly branch?: string;
  /** Path of the branch that was taken instead; absent when the condition was not reached. */
  readonly takenInstead?: string | null;
}

export interface PreviewSignal {
  readonly kind: PreviewSignalKind;
  readonly ruleId: string;
  readonly severity: PreviewSeverity;
  readonly specRef: readonly string[];
  readonly message: ModelMessage;
  /** Path of the element the signal is about (validation-layer path form), when there is one. */
  readonly path?: string;
  readonly detail: Readonly<{
    reason?: FeedbackReason;
    value?: Value;
    ran?: readonly AssignmentTrace[];
    notRun?: readonly UnreachedAssignment[];
    constraints?: ReadonlyArray<{ path: string; failures: number }>;
    attempts?: number;
    /** Number of scenarios a `previewScenarios` signal holds for. */
    scenarios?: number;
  }>;
}

export interface PreviewSignalOptions extends Omit<ItemSessionOptions, 'trace' | 'maxAttempts'> {
  /** The responses of each attempt, in order; default one attempt without responses. */
  attempts?: ReadonlyArray<Readonly<Record<string, Value>>>;
  /** Whether the preview can load the module of a PCI. Default: it cannot. */
  canLoadModule?: (ref: PciModuleRef) => boolean;
}

export interface PciModuleRef {
  readonly module?: string;
  readonly primaryPath?: string;
  readonly fallbackPath?: string;
}

const FEEDBACK = ['qti-modal-feedback', 'qti-feedback-block', 'qti-feedback-inline'];

function signal(
  kind: PreviewSignalKind,
  code: string,
  params: Record<string, string | number>,
  detail: PreviewSignal['detail'],
  path?: string,
): PreviewSignal {
  const meta = PREVIEW_SIGNALS[kind];
  return {
    kind,
    ...meta,
    message: { code, params },
    ...(path === undefined ? {} : { path }),
    detail,
  };
}

/** English texts of the `preview.*` codes; use with `formatModelMessage(message, previewMessagesEn)`. */
export const previewMessagesEn: Readonly<Record<string, string>> = {
  'preview.feedback-not-shown.outcome-null':
    'The feedback "{identifier}" was not shown: nothing set the outcome "{outcome}" in this run.',
  'preview.feedback-not-shown.identifier-not-in-value':
    'The feedback "{identifier}" was not shown: the outcome "{outcome}" got another value in this run.',
  'preview.feedback-not-shown.hidden-by-hide':
    'The feedback "{identifier}" was hidden: the outcome "{outcome}" contains it and the feedback is set to hide.',
  'preview.template-constraint-unsatisfiable':
    'No template values met the template constraint in {attempts} attempts; the default values are used.',
  'preview.null-score':
    'The score is empty (NULL) after this attempt: response processing gave SCORE no value.',
  'preview.custom-operator':
    'This item uses a custom operator ({definition}) that the preview cannot run; its result is empty.',
  'preview.custom-interaction':
    'The custom interaction for "{identifier}" is deprecated and cannot be shown in the preview.',
  'preview.pci-module':
    'The custom interaction for "{identifier}" cannot be shown in the preview: its module could not be loaded.',
};

/**
 * Runs the item once per scenario (each scenario is the responses of its attempts, as in
 * `PreviewSignalOptions.attempts`) and merges the signals: a `feedback-not-shown` signal is kept only
 * when the feedback was hidden in every scenario (it "never appears"; `detail.scenarios` counts
 * them), the other signals are deduplicated by kind, path and code.
 */
export function previewScenarios(
  item: XmlElement,
  scenarios: ReadonlyArray<NonNullable<PreviewSignalOptions['attempts']>>,
  options: Omit<PreviewSignalOptions, 'attempts'> = {},
): PreviewSignal[] {
  const runs = (scenarios.length > 0 ? scenarios : [[{}]]).map((attempts) =>
    previewSignals(item, { ...options, attempts }),
  );
  const out: PreviewSignal[] = [];
  const seen = new Set<string>();
  for (const run of runs) {
    for (const sig of run) {
      const key = `${sig.kind}|${sig.path ?? ''}|${sig.kind === 'feedback-not-shown' ? '' : sig.message.code}`;
      if (seen.has(key)) continue;
      if (sig.kind === 'feedback-not-shown') {
        const everywhere = runs.every((r) =>
          r.some((x) => x.kind === 'feedback-not-shown' && x.path === sig.path),
        );
        if (!everywhere) continue;
        seen.add(key);
        out.push({ ...sig, detail: { ...sig.detail, scenarios: runs.length } });
        continue;
      }
      seen.add(key);
      out.push(sig);
    }
  }
  return out;
}

/** Runs the item and reports what the author cannot see in the XML. Never throws on author errors. */
export function previewSignals(
  itemDocument: XmlElement,
  options: PreviewSignalOptions = {},
): PreviewSignal[] {
  // Includes are followed first: interactions and rules of a fragment belong to the item.
  const item = resolveItemIncludes(itemDocument, options);
  const { attempts = [{}], canLoadModule = () => false, ...sessionOptions } = options;
  const signals: PreviewSignal[] = [];
  const paths = new Map(
    [...buildPaths(item)].map(([el, steps]) => [el, pathToString({ steps })] as const),
  );
  const pathOf = (el: XmlElement): string => paths.get(el) ?? `/${el.name}[1]`;

  // ---- not-previewable (static) ----
  for (const el of qDescendants(item, 'qti-custom-operator')) {
    signals.push(
      signal(
        'not-previewable',
        'preview.custom-operator',
        { definition: attr(el, 'definition') ?? '' },
        {},
        pathOf(el),
      ),
    );
  }
  for (const el of qDescendants(item, 'qti-custom-interaction')) {
    // Deprecated, no module to load: the preview cannot show it (ADR 0047).
    signals.push(
      signal(
        'not-previewable',
        'preview.custom-interaction',
        { identifier: attr(el, 'response-identifier') ?? '' },
        {},
        pathOf(el),
      ),
    );
  }
  for (const el of qDescendants(item, 'qti-portable-custom-interaction')) {
    const modules = qDescendants(el, 'qti-interaction-module');
    const refs: PciModuleRef[] = [
      ...(attr(el, 'module') !== undefined ? [{ module: attr(el, 'module') as string }] : []),
      ...modules.map((m) => ({
        ...(attr(m, 'id') !== undefined ? { module: attr(m, 'id') as string } : {}),
        ...(attr(m, 'primary-path') !== undefined
          ? { primaryPath: attr(m, 'primary-path') as string }
          : {}),
        ...(attr(m, 'fallback-path') !== undefined
          ? { fallbackPath: attr(m, 'fallback-path') as string }
          : {}),
      })),
    ];
    if (!refs.some((r) => canLoadModule(r)))
      signals.push(
        signal(
          'not-previewable',
          'preview.pci-module',
          { identifier: attr(el, 'response-identifier') ?? '', module: attr(el, 'module') ?? '' },
          {},
          pathOf(el),
        ),
      );
  }

  // ---- template processing, once, with its own trace ----
  const events: TraceEvent[] = [];
  const hasTemplateGiven =
    sessionOptions.templateValues !== undefined ||
    sessionOptions.correctResponses !== undefined ||
    sessionOptions.defaults !== undefined;
  const { templateDefaults, ...processing } = sessionOptions;
  const template = hasTemplateGiven
    ? undefined
    : runTemplateProcessing(item, {
        ...processing,
        ...(templateDefaults ? { defaults: templateDefaults } : {}),
        trace: (e) => events.push(e),
      });
  if (template?.constraintsFailed) {
    const failures = new Map<string, number>();
    for (const e of events)
      if (e.kind === 'template-restart' || e.kind === 'template-exhausted')
        failures.set(e.path, (failures.get(e.path) ?? 0) + 1);
    signals.push(
      signal(
        'template-constraint-unsatisfiable',
        'preview.template-constraint-unsatisfiable',
        {
          attempts:
            sessionOptions.policy?.maxTemplateAttempts ?? DEFAULT_POLICY.maxTemplateAttempts,
        },
        {
          attempts: template.attempts,
          constraints: [...failures].map(([path, n]) => ({ path, failures: n })),
        },
      ),
    );
  }

  // ---- the attempts ----
  const session = createItemSession(item, {
    ...sessionOptions,
    maxAttempts: 0,
    ...(template
      ? {
          templateValues: template.templateValues,
          correctResponses: template.correctResponses,
          defaults: template.defaults,
        }
      : {}),
    trace: (e) => events.push(e),
  });
  for (const responses of attempts) session.submit(responses);
  const outcomes = session.outcomes;

  // ---- null-score ----
  const hasScore = [...qDescendants(item, 'qti-outcome-declaration')].some(
    (d) => attr(d, 'identifier') === 'SCORE',
  );
  if (hasScore && (outcomes['SCORE'] ?? null) === null) {
    // The place to show (and to fix): the response processing that leaves SCORE empty; without
    // one, the declaration.
    const place =
      qDescendants(item, 'qti-response-processing')[0] ??
      qDescendants(item, 'qti-outcome-declaration').find((d) => attr(d, 'identifier') === 'SCORE');
    signals.push(
      signal(
        'null-score',
        'preview.null-score',
        {},
        { value: null },
        place ? pathOf(place) : undefined,
      ),
    );
  }

  // ---- feedback-not-shown ----
  const executed = new Set(events.filter((e) => e.kind === 'rule').map((e) => e.path));
  const branches = new Map(
    events
      .filter((e): e is Extract<TraceEvent, { kind: 'branch' }> => e.kind === 'branch')
      .map((e) => [e.path, e.takenPath] as const),
  );
  for (const fb of qDescendants(item, ...FEEDBACK)) {
    const id = attr(fb, 'outcome-identifier');
    if (id === undefined) continue;
    const identifier = (attr(fb, 'identifier') ?? '').trim();
    const hide = (attr(fb, 'show-hide') ?? 'show') === 'hide';
    const value = outcomes[id] ?? null;
    const contains = scalars(value).some((s) => String(s) === identifier);
    if (hide ? !contains : contains) continue; // visible
    const reason: FeedbackReason = hide
      ? 'hidden-by-hide'
      : value === null
        ? 'outcome-null'
        : 'identifier-not-in-value';
    const ran = events
      .filter(
        (e): e is Extract<TraceEvent, { kind: 'rule' }> =>
          e.kind === 'rule' && e.assigned?.variable === id,
      )
      .map((e) => ({
        path: e.path,
        ...(e.attempt === undefined ? {} : { attempt: e.attempt }),
        value: e.assigned?.value ?? null,
      }));
    const notRun: UnreachedAssignment[] = [];
    for (const rule of qDescendants(item, 'qti-set-outcome-value', 'qti-lookup-outcome-value')) {
      if (attr(rule, 'identifier') !== id || executed.has(pathOf(rule))) continue;
      const branchEl = branchOf(item, rule);
      notRun.push({
        path: pathOf(rule),
        ...(branchEl
          ? {
              branch: pathOf(branchEl.branch),
              ...(branches.has(pathOf(branchEl.condition))
                ? { takenInstead: branches.get(pathOf(branchEl.condition)) ?? null }
                : {}),
            }
          : {}),
      });
    }
    signals.push(
      signal(
        'feedback-not-shown',
        `preview.feedback-not-shown.${reason}`,
        { outcome: id, identifier, element: fb.name, reason },
        { reason, value, ran, notRun },
        pathOf(fb),
      ),
    );
  }
  return signals;
}

const BRANCHES = ['qti-response-if', 'qti-response-else-if', 'qti-response-else'];

/** The branch and condition that hold `rule`, nearest first. */
function branchOf(
  root: XmlElement,
  rule: XmlElement,
): { branch: XmlElement; condition: XmlElement } | undefined {
  const find = (el: XmlElement, chain: XmlElement[]): XmlElement[] | undefined => {
    if (el === rule) return chain;
    for (const c of el.children)
      if (c.kind === 'element') {
        const r = find(c, [...chain, el]);
        if (r) return r;
      }
    return undefined;
  };
  const chain = find(root, []);
  if (!chain) return undefined;
  for (let i = chain.length - 1; i > 0; i--) {
    const b = chain[i];
    const cond = chain[i - 1];
    if (b && cond && BRANCHES.includes(b.name) && cond.name === 'qti-response-condition')
      return { branch: b, condition: cond };
  }
  return undefined;
}

/**
 * A preview signal as a problem of the validation layer, so that the margin can offer its fixes
 * (`fixesFor`/`applyFix`, ADR 0052 addition B) and jump to its place. Absent without a path.
 */
export function previewSignalProblem(sig: PreviewSignal): Problem | undefined {
  const location = sig.path === undefined ? undefined : parsePath(sig.path);
  if (sig.path === undefined || !location) return undefined;
  return {
    ruleId: sig.ruleId,
    category: 'spec',
    severity: sig.severity,
    kind: 'incomplete',
    path: sig.path,
    location,
    messageKey: sig.message.code,
    params: sig.message.params ?? {},
    specRef: sig.specRef,
  };
}
