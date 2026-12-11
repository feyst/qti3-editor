/**
 * Running processing: response processing (info§2.5), template processing (info§2.7.3) and
 * outcome processing (info§2.9) over the declarations of an item or test.
 */
import type { ModelMessage } from '../messages';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { parseXml } from '../xml/parse';
import type { XmlElement } from '../xml/nodes';
import {
  DEFAULT_POLICY,
  report,
  type RpContext,
  type RpPolicy,
  type TestEnvironment,
} from './context';
import { readDeclarations, type Declaration } from './declarations';
import { executeRules, TemplateRestart } from './rules';
import { evaluate } from './operators';
import { readImageSizes } from './image-size';
import { Tracer, type TraceSink } from './trace';
import type { ImageSize } from './geometry';
import { standardTemplate } from './templates';
import { resolveIncludes } from '../xinclude';
import { qtiContextValue } from './context-variables';
import { int, float, isNumericType, single, type Value } from './value';

export interface ProcessingOptions {
  /**
   * Candidate responses by identifier. A key that is present holds what the candidate submitted
   * (`null`: submitted nothing); a response declared but absent starts from its default value
   * (info§2.2.2.2: the default is set at the start of the first attempt).
   */
  responses?: Readonly<Record<string, Value>>;
  /** Template-variable values as they stand after template processing. */
  templateValues?: Readonly<Record<string, Value>>;
  /**
   * Template variables to keep fixed (the preview's "Lock values", ADR 0014): they start from
   * the given value and `qti-set-template-value` leaves them alone, also after a restart of a
   * `qti-template-constraint`. The rest of the template processing runs as usual. A name that is
   * not a template variable is reported (`rp.locked-value-unknown`) and ignored.
   */
  lockedTemplateValues?: Readonly<Record<string, Value>>;
  /** Correct responses set by template processing (`qti-set-correct-response`). */
  correctResponses?: Readonly<Record<string, Value>>;
  /** Default values set by template processing (`qti-set-default-value`). */
  defaults?: Readonly<Record<string, Value>>;
  /**
   * Fragments (by `href`) for the `xi:include` elements of the rules: followed before running
   * (`resolveIncludes`, xinclude.ts); what could not be followed is reported in `messages`.
   */
  fragments?: Readonly<Record<string, XmlElement>>;
  /** `href` of the document being run, for relative `xi:include` hrefs. */
  fragmentBase?: string;
  /** Values for context variables and the built-ins `numAttempts`, `duration`, `QTI_CONTEXT`. */
  variables?: Readonly<Record<string, Value>>;
  /** Random numbers in [0, 1); default `Math.random`. Inject a seeded generator for tests. */
  random?: () => number;
  policy?: Partial<RpPolicy>;
  /**
   * Resolves a `qti-response-processing` template that is not one of the standard templates
   * (those are built in). Returns the XML of the template.
   */
  resolveTemplate?: (uri: string) => string;
  environment?: TestEnvironment;
  /**
   * Pixel size of the image of the interaction bound to a response (by response identifier),
   * for percentages in `qti-area-map-entry` and `qti-inside` (ADR 0030 §2). Sizes read from the
   * item body (`width`/`height` of its object, img or picture) are used for the rest.
   */
  imageSizes?: Readonly<Record<string, ImageSize>>;
  /**
   * Values the outcome variables start from, instead of their defaults: what an adaptive item
   * carries from the previous attempt (info§2.5; see `createItemSession`).
   */
  outcomes?: Readonly<Record<string, Value>>;
  /** Callback that receives a trace of the run (contract in trace.ts). Absent: no tracing work. */
  trace?: TraceSink;
}

export interface ProcessingResult {
  /** Final value of every outcome variable (declared defaults included). */
  outcomes: Record<string, Value>;
  messages: ModelMessage[];
  /** Processing was ended by `qti-exit-response`, `qti-exit-test` or `qti-exit-template`. */
  exited: boolean;
  /** Final value of all variables (responses, outcomes, template and context variables). */
  values: ReadonlyMap<string, Value>;
}

const builtin = (
  identifier: string,
  baseType: 'integer' | 'float' | 'identifier',
): Declaration => ({
  identifier,
  kind: 'builtin',
  cardinality: 'single',
  baseType,
  defaultValue: null,
  correctResponse: null,
  mapping: undefined,
  areaMapping: undefined,
  lookup: undefined,
});

/**
 * Builds the processing context from the declarations that are children of `root` (an item or
 * test) and the options. Initial values follow info§2.2.2: outcomes start from their default,
 * numeric outcomes without default at 0, other outcomes NULL.
 */
export function createContext(root: XmlElement, options: ProcessingOptions = {}): RpContext {
  const messages: ModelMessage[] = [];
  const declarations = readDeclarations(root, messages);
  for (const d of [
    builtin('numAttempts', 'integer'),
    builtin('duration', 'float'),
    builtin('completionStatus', 'identifier'),
  ]) {
    if (!declarations.has(d.identifier)) declarations.set(d.identifier, d);
  }
  const ctx: RpContext = {
    declarations,
    values: new Map(),
    correctResponses: new Map(Object.entries(options.correctResponses ?? {})),
    defaults: new Map(Object.entries(options.defaults ?? {})),
    random: options.random ?? Math.random,
    policy: { ...DEFAULT_POLICY, ...options.policy },
    messages,
    environment: options.environment,
    trace: options.trace ? new Tracer(options.trace, root) : undefined,
    imageSizes: new Map([...readImageSizes(root), ...Object.entries(options.imageSizes ?? {})]),
    state: { restarts: 0, exhausted: false },
    locked: new Map(),
  };
  for (const [name, v] of Object.entries(normaliseAll(options.lockedTemplateValues))) {
    if (declarations.get(name)?.kind === 'template') ctx.locked.set(name, v);
    else messages.push({ code: 'rp.locked-value-unknown', params: { identifier: name } });
  }
  initialiseValues(ctx, options, root);
  return ctx;
}

/** Empty containers, empty records and empty strings are NULL (info§2.11.3.34). */
function normalise(v: Value): Value {
  if (v === null) return null;
  if (v.cardinality === 'single') return v.baseType === 'string' && v.value === '' ? null : v;
  if (v.cardinality === 'record') return Object.keys(v.value).length === 0 ? null : v;
  return v.value.length === 0 ? null : v;
}

const normaliseAll = (r: Readonly<Record<string, Value>> | undefined): Record<string, Value> =>
  Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, normalise(v)]));

function initialiseValues(ctx: RpContext, options: ProcessingOptions, root: XmlElement): void {
  const responses = normaliseAll(options.responses);
  const templateValues = normaliseAll(options.templateValues);
  const variables = normaliseAll(options.variables);
  const carried = normaliseAll(options.outcomes);
  for (const d of ctx.declarations.values()) {
    const dflt = ctx.defaults.get(d.identifier) ?? d.defaultValue;
    let v: Value;
    switch (d.kind) {
      case 'response':
        v = Object.hasOwn(responses, d.identifier) ? (responses[d.identifier] ?? null) : dflt;
        break;
      case 'template':
        v = ctx.locked.has(d.identifier)
          ? (ctx.locked.get(d.identifier) ?? null)
          : Object.hasOwn(templateValues, d.identifier)
            ? (templateValues[d.identifier] ?? null)
            : dflt;
        break;
      case 'context':
        v = Object.hasOwn(variables, d.identifier) ? (variables[d.identifier] ?? null) : dflt;
        break;
      case 'builtin':
        if (Object.hasOwn(variables, d.identifier)) v = variables[d.identifier] ?? null;
        else if (d.identifier === 'numAttempts') v = int(1);
        else if (d.identifier === 'duration') v = float(0);
        else v = single('identifier', 'unknown');
        break;
      default:
        // outcome: default, else 0 for numeric types (info§2.2.2.3), else NULL
        v = Object.hasOwn(carried, d.identifier)
          ? (carried[d.identifier] ?? null)
          : (ctx.defaults.get(d.identifier) ??
            d.defaultValue ??
            (d.cardinality === 'single' && d.baseType !== undefined && isNumericType(d.baseType)
              ? single(d.baseType, 0)
              : null));
    }
    ctx.values.set(d.identifier, v);
  }
  // info§2.2.2.1: QTI_CONTEXT must always resolve, with its three fields.
  if (!ctx.values.has('QTI_CONTEXT'))
    ctx.values.set(
      'QTI_CONTEXT',
      qtiContextValue(
        root.name === 'qti-assessment-test'
          ? { testIdentifier: root.attributes['identifier'] ?? '' }
          : {},
        variables['QTI_CONTEXT'] ?? null,
      ),
    );
}

function followIncludes(
  root: XmlElement,
  options: ProcessingOptions,
): { element: XmlElement; messages: ModelMessage[] } {
  if (!options.fragments) return { element: root, messages: [] };
  const { element, messages } = resolveIncludes(root, {
    fragments: options.fragments,
    ...(options.fragmentBase === undefined ? {} : { base: options.fragmentBase }),
  });
  return { element, messages };
}

function resultOf(ctx: RpContext, exited: boolean): ProcessingResult {
  const outcomes: Record<string, Value> = {};
  for (const d of ctx.declarations.values()) {
    if (d.kind === 'outcome' || d.identifier === 'completionStatus')
      outcomes[d.identifier] = ctx.values.get(d.identifier) ?? null;
  }
  return { outcomes, messages: ctx.messages, exited, values: ctx.values };
}

const child = (el: XmlElement, name: string): XmlElement | undefined =>
  el.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && c.name === name,
  );

/** The element whose children are the rules of a `qti-response-processing`, resolving templates. */
function responseRules(
  rp: XmlElement,
  ctx: RpContext,
  options: ProcessingOptions,
): XmlElement | undefined {
  const hasRules = rp.children.some((c) => c.kind === 'element');
  if (hasRules) return rp;
  const uri = rp.attributes['template'];
  if (uri === undefined) return rp;
  const std = standardTemplate(uri);
  if (std) {
    ctx.trace?.addRoot(std, uri);
    return std;
  }
  if (!options.resolveTemplate) {
    report(ctx, 'rp.template-unavailable', { template: uri });
    return undefined;
  }
  // info§4.6.2: `template-location` is an alternative URI (typically relative to the item) for
  // the copy of a template whose `template` URI cannot be read, e.g. offline. It comes second:
  // a standard template is known from its identifier (above) and the location is then ignored.
  const location = rp.attributes['template-location'];
  const sources = location !== undefined && location !== uri ? [uri, location] : [uri];
  let detail: string | undefined;
  for (const source of sources) {
    try {
      const external = parseXml(options.resolveTemplate(source)).root;
      ctx.trace?.addRoot(external, source);
      return external;
    } catch (e) {
      detail ??= e instanceof Error ? e.message : String(e);
    }
  }
  report(ctx, 'rp.template-unavailable', {
    template: uri,
    ...(detail === undefined ? {} : { detail }),
  });
  return undefined;
}

/**
 * Response processing of an item once (one attempt), from the submitted responses (info§2.5).
 * `item` is the `qti-assessment-item` element.
 */
export function runResponseProcessing(
  item: XmlElement,
  options: ProcessingOptions = {},
): ProcessingResult {
  const included = followIncludes(item, options);
  item = included.element;
  const ctx = createContext(item, options);
  ctx.messages.push(...included.messages);
  const rp = child(item, 'qti-response-processing');
  if (ctx.trace) ctx.trace.phase = 'response';
  const rules = rp ? responseRules(rp, ctx, options) : undefined;
  const signal = rules ? executeRules(rules, ctx) : 'continue';
  return resultOf(ctx, signal === 'exit');
}

export interface TemplateProcessingResult {
  /** Final value of every template variable. */
  templateValues: Record<string, Value>;
  /** Correct responses set by `qti-set-correct-response`. */
  correctResponses: Record<string, Value>;
  /** Default values set by `qti-set-default-value`. */
  defaults: Record<string, Value>;
  /** Number of passes (more than one when a `qti-template-constraint` was not met). */
  attempts: number;
  /** All attempts failed the constraints; the values are those of the last attempt. */
  constraintsFailed: boolean;
  /**
   * The maximum of passes (`policy.maxTemplateAttempts`, 100, ADR 0014). When `constraintsFailed`,
   * the template variables hold their declared defaults and the rules after the constraint have
   * still run with those (info§5.150).
   */
  maxAttempts: number;
  messages: ModelMessage[];
}

/**
 * Template processing (info§2.7.3): assigns the template variables. A `qti-template-constraint`
 * that is not met restarts the processing, at most `policy.maxTemplateAttempts` times (ADR 0014).
 */
export function runTemplateProcessing(
  item: XmlElement,
  options: ProcessingOptions = {},
): TemplateProcessingResult {
  const included = followIncludes(item, options);
  item = included.element;
  const ctx = createContext(item, options);
  ctx.messages.push(...included.messages);
  const tp = child(item, 'qti-template-processing');
  if (ctx.trace) ctx.trace.phase = 'template';
  if (tp) {
    for (;;) {
      try {
        executeRules(tp, ctx);
        break;
      } catch (e) {
        if (!(e instanceof TemplateRestart)) throw e;
        ctx.correctResponses.clear();
        ctx.defaults.clear();
        for (const [k, v] of Object.entries(options.defaults ?? {})) ctx.defaults.set(k, v);
        initialiseValues(ctx, options, item);
      }
    }
  }
  const templateValues: Record<string, Value> = {};
  for (const d of ctx.declarations.values())
    if (d.kind === 'template') templateValues[d.identifier] = ctx.values.get(d.identifier) ?? null;
  return {
    templateValues,
    correctResponses: Object.fromEntries(ctx.correctResponses),
    defaults: Object.fromEntries(ctx.defaults),
    attempts: ctx.state.restarts + 1,
    constraintsFailed: ctx.state.exhausted,
    maxAttempts: ctx.policy.maxTemplateAttempts,
    messages: ctx.messages,
  };
}

/**
 * Outcome processing of a test (info§2.9). `test` is the `qti-assessment-test` element; expressions
 * about the items (item identifier prefixing, `qti-number-correct`, ...) go through
 * `options.environment`.
 */
export function runOutcomeProcessing(
  test: XmlElement,
  options: ProcessingOptions = {},
): ProcessingResult {
  const included = followIncludes(test, options);
  test = included.element;
  const ctx = createContext(test, options);
  ctx.messages.push(...included.messages);
  const op = child(test, 'qti-outcome-processing');
  if (ctx.trace) ctx.trace.phase = 'outcome';
  const signal = op ? executeRules(op, ctx) : 'continue';
  return resultOf(ctx, signal === 'exit');
}

/**
 * Evaluates the condition of a `qti-pre-condition` or `qti-branch-rule` (info§2.8.3): `true` when its
 * expression is true; NULL and false count as false.
 */
export function evaluateRuleCondition(rule: XmlElement, ctx: RpContext): boolean {
  const expr = rule.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE,
  );
  if (!expr) return false;
  const v = evaluate(expr, ctx);
  return v?.cardinality === 'single' && v.baseType === 'boolean' && v.value === true;
}
