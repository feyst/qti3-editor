/**
 * Rules: response rules (info§5.114-5.118, 5.130, 5.87), outcome rules (info§5.99-5.103) and
 * template rules (info§5.149-5.156) share one executor, as the specification says template
 * processing is "identical in form to response processing" (info§2.7.3).
 */
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import { report, type RpContext } from './context';
import type { Declaration, VariableKind } from './declarations';
import { QtiProcessingError } from './errors';
import { evaluate } from './operators';
import { traceTypeOf, type TraceAssignment } from './trace';
import {
  container,
  float,
  isNumericType,
  parseScalar,
  single,
  type Scalar,
  type Value,
} from './value';

/** `exit` stops the whole processing (qti-exit-response, -test, -template). */
export type Signal = 'continue' | 'exit';

/** Thrown by a failing `qti-template-constraint`: template processing starts over. */
export class TemplateRestart extends Error {
  constructor() {
    super('template constraint not met');
    this.name = 'TemplateRestart';
  }
}

const qtiChildren = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE);

const IF_BRANCH = /^qti-(response|outcome|template)-(if|else-if)$/;
const ELSE_BRANCH = /^qti-(response|outcome|template)-else$/;
const CONDITION = /^qti-(response|outcome|template)-condition$/;
const FRAGMENT = /^qti-(response|outcome)-processing-fragment$/;

/** Runs the rules among the children of `parent` in order. */
export function executeRules(parent: XmlElement, ctx: RpContext): Signal {
  for (const rule of qtiChildren(parent)) {
    if (executeRule(rule, ctx) === 'exit') return 'exit';
  }
  return 'continue';
}

function executeRule(rule: XmlElement, ctx: RpContext): Signal {
  const name = rule.name;
  try {
    if (CONDITION.test(name)) return executeCondition(rule, ctx);
    if (FRAGMENT.test(name)) return executeRules(rule, ctx);
    switch (name) {
      case 'qti-set-outcome-value':
        // info§5.130#Data_SetValue
        return traced(rule, ctx, setValue(rule, ctx, 'outcome'));
      case 'qti-set-template-value':
        return traced(rule, ctx, setValue(rule, ctx, 'template'));
      case 'qti-set-correct-response':
        return traced(rule, ctx, setCorrectResponse(rule, ctx));
      case 'qti-set-default-value':
        return traced(rule, ctx, setDefaultValue(rule, ctx));
      case 'qti-lookup-outcome-value':
        // info§5.87#Data_LookupOutcomeValue
        return traced(rule, ctx, lookupOutcomeValue(rule, ctx));
      case 'qti-exit-response': // info§6.39.5
      case 'qti-exit-test': // info§6.32.5
      case 'qti-exit-template': // info§6.50.2
        ctx.trace?.emit(rule, { kind: 'exit' });
        return 'exit';
      case 'qti-template-constraint': {
        // info§5.150#Data_TemplateConstraint
        const cond = firstExpression(rule, ctx);
        if (!(
          cond?.cardinality === 'single' &&
          cond.baseType === 'boolean' &&
          cond.value === true
        )) {
          // info§5.150: restart until the maximum; then the declared defaults are used and
          // processing continues with the rule after the constraint.
          if (ctx.state.restarts + 1 < ctx.policy.maxTemplateAttempts) {
            ctx.state.restarts++;
            ctx.trace?.emit(rule, { kind: 'template-restart' });
            throw new TemplateRestart();
          }
          ctx.state.exhausted = true;
          ctx.trace?.emit(rule, { kind: 'template-exhausted' });
          report(ctx, 'rp.template-constraint-exhausted', {
            attempts: ctx.policy.maxTemplateAttempts,
          });
          for (const d of ctx.declarations.values()) {
            if (d.kind === 'template') ctx.values.set(d.identifier, d.defaultValue);
          }
        }
        return traced(rule, ctx, undefined);
      }
      default:
        report(ctx, 'rp.unsupported-rule', { element: name });
        return 'continue';
    }
  } catch (e) {
    if (e instanceof QtiProcessingError) {
      report(ctx, e.code, { ...e.params, element: name });
      return 'continue';
    }
    throw e;
  }
}

/** Emits the `rule` event of a rule that ran (trace.ts) and continues. */
function traced(rule: XmlElement, ctx: RpContext, assigned: TraceAssignment | undefined): Signal {
  ctx.trace?.emit(rule, { kind: 'rule', ...(assigned ? { assigned } : {}) });
  return 'continue';
}

function assignment(
  target: TraceAssignment['target'],
  variable: string,
  value: Value,
): TraceAssignment {
  return { target, variable, value, type: traceTypeOf(value) };
}

function firstExpression(rule: XmlElement, ctx: RpContext): Value | undefined {
  const expr = qtiChildren(rule)[0];
  return expr ? evaluate(expr, ctx) : undefined;
}

/** if / else-if / else (info§5.114-5.117): a NULL condition counts as false. */
function executeCondition(cond: XmlElement, ctx: RpContext): Signal {
  const decided = (branch: XmlElement | undefined): void => {
    if (!ctx.trace) return;
    const taken = !branch
      ? null
      : IF_BRANCH.test(branch.name)
        ? branch.name.endsWith('-else-if')
          ? 'else-if'
          : 'if'
        : 'else';
    ctx.trace.emit(cond, {
      kind: 'branch',
      taken,
      takenPath: branch ? ctx.trace.pathOf(branch) : null,
    });
  };
  for (const branch of qtiChildren(cond)) {
    const kids = qtiChildren(branch);
    if (IF_BRANCH.test(branch.name)) {
      const [test, ...rest] = kids;
      if (!test) continue;
      const v = evaluate(test, ctx);
      if (v?.cardinality === 'single' && v.baseType === 'boolean' && v.value === true) {
        decided(branch);
        for (const r of rest) if (executeRule(r, ctx) === 'exit') return 'exit';
        return 'continue';
      }
    } else if (ELSE_BRANCH.test(branch.name)) {
      decided(branch);
      for (const r of kids) if (executeRule(r, ctx) === 'exit') return 'exit';
      return 'continue';
    }
  }
  decided(undefined);
  return 'continue';
}

/**
 * Brings `value` into the declared type of `decl`. A single value fits a container of one; integers widen to float; a float for an
 * integer variable follows `policy.floatToInteger`. `undefined` when it does not fit.
 */
function coerce(value: Value, decl: Declaration, ctx: RpContext): Value | undefined {
  if (value === null) return null;
  // A single value for a multiple or ordered variable is a container of one value. The text of
  // info§6.39.4 does not say so, but the official example feedback_adaptive.xml sets a multiple
  // outcome from a single response and the players of the examples (and of QTI 2) accept it.
  if (
    value.cardinality === 'single' &&
    (decl.cardinality === 'multiple' || decl.cardinality === 'ordered') &&
    value.baseType === decl.baseType
  )
    return container(decl.cardinality, value.baseType, [value.value]);
  if (value.cardinality !== decl.cardinality) return undefined;
  if (value.cardinality === 'record') return value;
  if (value.baseType === decl.baseType) return value;
  const target = decl.baseType;
  if (target === 'float' && value.baseType === 'integer') {
    return value.cardinality === 'single'
      ? float(value.value as number)
      : container(value.cardinality, 'float', value.value);
  }
  if (
    target === 'integer' &&
    value.baseType === 'float' &&
    ctx.policy.floatToInteger === 'truncate'
  ) {
    const t = (s: Scalar): Scalar => Math.trunc(s as number) + 0;
    return value.cardinality === 'single'
      ? single('integer', t(value.value))
      : container(value.cardinality, 'integer', value.value.map(t));
  }
  return undefined;
}

function declared(
  rule: XmlElement,
  ctx: RpContext,
  kinds: readonly VariableKind[],
): Declaration | undefined {
  const id = rule.attributes['identifier'] ?? '';
  const decl = ctx.declarations.get(id);
  if (!decl) {
    report(ctx, 'rp.undeclared-variable', { identifier: id, element: rule.name });
    return undefined;
  }
  if (!kinds.includes(decl.kind)) {
    report(ctx, 'rp.wrong-variable-kind', { identifier: id, element: rule.name, kind: decl.kind });
    return undefined;
  }
  return decl;
}

function setValue(
  rule: XmlElement,
  ctx: RpContext,
  kind: 'outcome' | 'template',
): TraceAssignment | undefined {
  const decl = declared(rule, ctx, [kind, 'builtin']);
  if (!decl) return;
  const v = firstExpression(rule, ctx);
  if (v === undefined) return;
  // A locked template variable keeps its value (the expression is still evaluated, so the random
  // stream is the same as without the lock).
  if (kind === 'template' && ctx.locked.has(decl.identifier)) return;
  const c = coerce(v, decl, ctx);
  if (c === undefined) {
    report(ctx, 'rp.assignment-type-mismatch', { identifier: decl.identifier });
    return;
  }
  ctx.values.set(decl.identifier, c);
  return ctx.trace ? assignment('value', decl.identifier, c) : undefined;
}

function setCorrectResponse(rule: XmlElement, ctx: RpContext): TraceAssignment | undefined {
  const decl = declared(rule, ctx, ['response']);
  if (!decl) return;
  const v = firstExpression(rule, ctx);
  if (v === undefined) return;
  const c = coerce(v, decl, ctx);
  if (c === undefined) {
    report(ctx, 'rp.assignment-type-mismatch', { identifier: decl.identifier });
    return;
  }
  ctx.correctResponses.set(decl.identifier, c);
  return ctx.trace ? assignment('correct-response', decl.identifier, c) : undefined;
}

function setDefaultValue(rule: XmlElement, ctx: RpContext): TraceAssignment | undefined {
  const decl = declared(rule, ctx, ['response', 'outcome', 'template', 'context']);
  if (!decl) return;
  const v = firstExpression(rule, ctx);
  if (v === undefined) return;
  const c = coerce(v, decl, ctx);
  if (c === undefined) {
    report(ctx, 'rp.assignment-type-mismatch', { identifier: decl.identifier });
    return;
  }
  ctx.defaults.set(decl.identifier, c);
  return ctx.trace ? assignment('default-value', decl.identifier, c) : undefined;
}

/** info§5.87: look the source up in the outcome's `qti-match-table` or `qti-interpolation-table`. */
function lookupOutcomeValue(rule: XmlElement, ctx: RpContext): TraceAssignment | undefined {
  const decl = declared(rule, ctx, ['outcome']);
  if (!decl) return;
  const table = decl.lookup;
  if (!table || !decl.baseType || decl.cardinality !== 'single') {
    report(ctx, 'rp.missing-lookup-table', { identifier: decl.identifier });
    return;
  }
  const bt = decl.baseType;
  const parse = (s: string | undefined): Value =>
    s === undefined ? null : single(bt, parseScalar(bt, s));
  const source = firstExpression(rule, ctx);
  if (source === undefined) return;
  if (source === null) {
    const v = ctx.policy.lookupNullSource === 'default' ? parse(table.defaultValue) : null;
    ctx.values.set(decl.identifier, v);
    return ctx.trace ? assignment('value', decl.identifier, v) : undefined;
  }
  if (
    source.cardinality !== 'single' ||
    !isNumericType(source.baseType) ||
    (table.kind === 'match' && source.baseType !== 'integer')
  ) {
    report(ctx, 'rp.type-mismatch', {
      element: rule.name,
      expected: table.kind === 'match' ? 'single integer' : 'single integer|float',
    });
    return;
  }
  const x = source.value as number;
  const hit =
    table.kind === 'match'
      ? table.entries.find((e) => e.source === x)
      : table.entries.find((e) => (e.includeBoundary ? x >= e.source : x > e.source));
  const stored = hit ? parse(hit.target) : parse(table.defaultValue);
  ctx.values.set(decl.identifier, stored);
  return ctx.trace ? assignment('value', decl.identifier, stored) : undefined;
}
