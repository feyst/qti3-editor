import type { XmlElement } from '../../xml/nodes';
import { attr, isQ, num, kids, qDescendants, textOf } from '../context';
import {
  describeTy,
  isExpression,
  operandProblems,
  operands,
  TEST_LEVEL_EXPRESSIONS,
  typeOf,
  type Ty,
} from '../expressions';
import { resolveRefElement } from '../refs';
import type { RuleContext } from '../types';
import { defineRule } from './define';
import { parseXsBoolean } from '../../model';

const PROCESSING_ROOTS = ['item', 'test', 'other'] as const;

/** Compares an expression type with a variable's declared type; unknown parts never differ. */
function typeMismatch(
  expr: Ty,
  decl: { baseType: string | undefined; cardinality: string | undefined },
): string | undefined {
  if (expr.base !== undefined && decl.baseType !== undefined && expr.base !== decl.baseType) {
    return 'base-type';
  }
  if (expr.card !== undefined && decl.cardinality !== undefined && expr.card !== decl.cardinality) {
    return 'cardinality';
  }
  return undefined;
}

// ---- RP-01, EXPR-02 -----------------------------------------------------------------------------

export const RP_01 = defineRule({
  id: 'RP-01',
  scopes: ['item'],
  messages: ['test-level-expression'],
  check(ctx, report) {
    for (const rp of kids(ctx.root, 'qti-response-processing')) {
      for (const el of qDescendants(
        rp,
        'qti-outcome-minimum',
        'qti-outcome-maximum',
        'qti-test-variables',
      )) {
        report(el, 'test-level-expression', { expression: el.name });
      }
    }
  },
});

export const EXPR_02 = defineRule({
  id: 'EXPR-02',
  scopes: ['item', 'test', 'other'],
  messages: ['test-level-expression'],
  check(ctx, report) {
    const hosts = [
      'qti-response-processing',
      'qti-template-processing',
      'qti-template-default',
      'qti-pre-condition',
      'qti-branch-rule',
    ];
    for (const el of ctx.elements) {
      if (!isQ(el, ...TEST_LEVEL_EXPRESSIONS)) continue;
      const host = ctx.ancestors(el).find((a) => isQ(a, ...hosts));
      if (!host) continue;
      // RP-01 already reports the three that it covers in the response processing of an item.
      if (
        host.name === 'qti-response-processing' &&
        ctx.parent(host) === ctx.root &&
        ctx.kind === 'item' &&
        ['qti-outcome-minimum', 'qti-outcome-maximum', 'qti-test-variables'].includes(el.name)
      ) {
        continue;
      }
      report(el, 'test-level-expression', { expression: el.name, host: host.name });
    }
  },
});

// ---- RP-02 --------------------------------------------------------------------------------------

export const RP_02 = defineRule({
  id: 'RP-02',
  scopes: ['item', 'test'],
  messages: ['undeclared', 'type-mismatch', 'no-lookup-table', 'lookup-input-type'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-set-outcome-value', 'qti-lookup-outcome-value')) continue;
      const id = attr(el, 'identifier');
      if (id === undefined) continue;
      // completionStatus is a built-in outcome that is declared implicitly (info §2.2.2).
      const decl =
        ctx.variables.find(id, 'outcome') ??
        (id === 'completionStatus'
          ? { baseType: 'identifier', cardinality: 'single', el }
          : undefined);
      if (!decl) {
        report(el, 'undeclared', { identifier: id }, { attribute: 'identifier' });
        continue;
      }
      const expr = operands(el)[0];
      if (!expr) continue;
      const t = typeOf(ctx, expr);
      if (el.name === 'qti-set-outcome-value') {
        const what = typeMismatch(t, decl);
        if (what) {
          report(el, 'type-mismatch', {
            identifier: id,
            expected: `${decl.cardinality ?? '?'} ${decl.baseType ?? '?'}`,
            found: describeTy(t),
          });
        }
        continue;
      }
      const outcomeEl = 'kind' in decl ? decl.el : undefined;
      const match = outcomeEl ? kids(outcomeEl, 'qti-match-table')[0] : undefined;
      const interpolation = outcomeEl ? kids(outcomeEl, 'qti-interpolation-table')[0] : undefined;
      if (!match && !interpolation) {
        report(el, 'no-lookup-table', { identifier: id }, { attribute: 'identifier' });
        continue;
      }
      const allowed = match ? ['integer'] : ['integer', 'float', 'duration'];
      if (
        (t.base !== undefined && !allowed.includes(t.base)) ||
        (t.card !== undefined && t.card !== 'single')
      ) {
        report(expr, 'lookup-input-type', {
          identifier: id,
          expected: allowed.join(' or '),
          found: describeTy(t),
        });
      }
    }
  },
});

// ---- RP-03 --------------------------------------------------------------------------------------

const CONDITION_HOLDERS = [
  'qti-response-if',
  'qti-response-else-if',
  'qti-outcome-if',
  'qti-outcome-else-if',
  'qti-template-if',
  'qti-template-else-if',
  'qti-template-constraint',
  'qti-pre-condition',
  'qti-branch-rule',
];

export const RP_03 = defineRule({
  id: 'RP-03',
  scopes: PROCESSING_ROOTS,
  messages: ['not-boolean'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, ...CONDITION_HOLDERS)) continue;
      const cond = operands(el)[0];
      if (!cond) continue;
      const t = typeOf(ctx, cond);
      if (
        (t.base !== undefined && t.base !== 'boolean') ||
        (t.card !== undefined && t.card !== 'single')
      ) {
        report(cond, 'not-boolean', { holder: el.name, found: describeTy(t) });
      }
    }
  },
});

// ---- EXPR-01, EXPR-03 ---------------------------------------------------------------------------

export const EXPR_01 = defineRule({
  id: 'EXPR-01',
  scopes: PROCESSING_ROOTS,
  messages: ['operand-count', 'operand-type', 'operand-mismatch'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isExpression(el)) continue;
      for (const p of operandProblems(ctx, el)) report(p.at, p.variant, p.params);
    }
  },
});

export const EXPR_03 = defineRule({
  id: 'EXPR-03',
  scopes: PROCESSING_ROOTS,
  messages: ['duration-operand', 'float-operand'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-match', 'qti-member', 'qti-contains', 'qti-delete')) continue;
      const bases = operands(el).map((o) => typeOf(ctx, o).base);
      if (bases.includes('duration')) report(el, 'duration-operand', { operator: el.name });
      else if (bases.includes('float'))
        report(el, 'float-operand', { operator: el.name }, { severity: 'warning' });
    }
    // The standard templates that are a qti-match (info§2.5.1#RPTemplate, ADR 0029 §2d): a float
    // RESPONSE gets the same finding as a written-out qti-match.
    for (const rp of kids(ctx.root, 'qti-response-processing')) {
      const template = attr(rp, 'template');
      if (template === undefined) continue;
      if (!['match_correct', 'CC2_match', 'CC2_match_basic'].includes(templateName(template)))
        continue;
      const base = ctx.variables.find('RESPONSE', 'response')?.baseType;
      if (base === 'duration')
        report(rp, 'duration-operand', { operator: 'qti-match' }, { attribute: 'template' });
      else if (base === 'float')
        report(
          rp,
          'float-operand',
          { operator: 'qti-match' },
          { attribute: 'template', severity: 'warning' },
        );
    }
  },
});

// ---- RPT-01, RPT-02 -----------------------------------------------------------------------------

/** Name of a standard response processing template (`match_correct`), from its URL. */
export function templateName(template: string): string {
  const last = template.trim().split('/').pop() ?? '';
  return last.replace(/\.xml$/, '');
}

export const RPT_01 = defineRule({
  id: 'RPT-01',
  scopes: ['item'],
  messages: [
    'no-response',
    'no-score',
    'score-type',
    'needs-correct-response',
    'needs-mapping',
    'needs-point-area-mapping',
  ],
  // A new item whose question has no key yet: "To do" in a draft (ADR 0013); Check still blocks.
  unfinished: ['needs-correct-response', 'needs-mapping', 'needs-point-area-mapping'],
  check(ctx, report) {
    for (const rp of kids(ctx.root, 'qti-response-processing')) {
      const template = attr(rp, 'template');
      if (template === undefined) continue;
      const name = templateName(template);
      const kind = ['match_correct', 'CC2_match', 'CC2_match_basic'].includes(name)
        ? 'correct'
        : ['map_response', 'CC2_map_response'].includes(name)
          ? 'map'
          : name === 'map_response_point'
            ? 'point'
            : undefined;
      if (!kind) continue;
      const response = ctx.variables.find('RESPONSE', 'response');
      const score = ctx.variables.find('SCORE', 'outcome');
      if (!response) report(rp, 'no-response', { template: name }, { attribute: 'template' });
      if (!score) report(rp, 'no-score', { template: name }, { attribute: 'template' });
      else if (
        (score.baseType ?? 'float') !== 'float' ||
        (score.cardinality ?? 'single') !== 'single'
      ) {
        report(score.el, 'score-type', { template: name });
      }
      if (!response) continue;
      const setsCorrect = qDescendants(ctx.root, 'qti-set-correct-response').some(
        (e) => attr(e, 'identifier') === 'RESPONSE',
      );
      if (
        kind === 'correct' &&
        kids(response.el, 'qti-correct-response').length === 0 &&
        !setsCorrect
      ) {
        report(rp, 'needs-correct-response', { template: name }, { attribute: 'template' });
      }
      if (kind === 'map' && kids(response.el, 'qti-mapping').length === 0) {
        report(rp, 'needs-mapping', { template: name }, { attribute: 'template' });
      }
      if (
        kind === 'point' &&
        (response.baseType !== 'point' || kids(response.el, 'qti-area-mapping').length === 0)
      ) {
        report(rp, 'needs-point-area-mapping', { template: name }, { attribute: 'template' });
      }
    }
  },
});

export const RPT_02 = defineRule({
  id: 'RPT-02',
  scopes: ['item'],
  messages: ['template-and-rules'],
  check(ctx, report) {
    for (const rp of kids(ctx.root, 'qti-response-processing')) {
      if (attr(rp, 'template') !== undefined && kids(rp).length > 0) {
        report(rp, 'template-and-rules', {}, { attribute: 'template' });
      }
    }
  },
});

// ---- TPL-01, TPL-02 -----------------------------------------------------------------------------

export const TPL_01 = defineRule({
  id: 'TPL-01',
  scopes: ['item', 'test'],
  messages: ['undeclared', 'wrong-kind', 'type-mismatch', 'template-default-unknown'],
  check(ctx, report) {
    const rules: Record<
      string,
      { attribute: string; kinds: Array<'template' | 'response' | 'outcome'> }
    > = {
      'qti-set-template-value': { attribute: 'identifier', kinds: ['template'] },
      'qti-set-correct-response': { attribute: 'identifier', kinds: ['response'] },
      'qti-set-default-value': { attribute: 'identifier', kinds: ['response', 'outcome'] },
    };
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      const spec = rules[el.name];
      if (spec) {
        const id = attr(el, spec.attribute);
        if (id === undefined) continue;
        const decl = ctx.variables.find(id, ...spec.kinds);
        if (!decl) {
          const other = ctx.variables.find(id);
          report(
            el,
            other ? 'wrong-kind' : 'undeclared',
            {
              identifier: id,
              expected: spec.kinds.join(' or '),
              ...(other ? { found: other.kind } : {}),
            },
            { attribute: spec.attribute },
          );
          continue;
        }
        const expr = operands(el)[0];
        if (expr && typeMismatch(typeOf(ctx, expr), decl)) {
          report(el, 'type-mismatch', {
            identifier: id,
            expected: `${decl.cardinality ?? '?'} ${decl.baseType ?? '?'}`,
            found: describeTy(typeOf(ctx, expr)),
          });
        }
      } else if (el.name === 'qti-template-default') {
        const id = attr(el, 'template-identifier');
        const ref = ctx.closest(el, 'qti-assessment-item-ref');
        const item = ref ? resolveRefElement(ctx, ref) : undefined;
        if (id === undefined || !item) continue;
        const decl = kids(item.root, 'qti-template-declaration').find(
          (d) => attr(d, 'identifier') === id,
        );
        if (!decl)
          report(
            el,
            'template-default-unknown',
            { identifier: id },
            { attribute: 'template-identifier' },
          );
      }
    }
  },
});

const NUMBER_LITERAL = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

/** Attributes that take a number or the name of a variable: element → attribute → base type. */
const VARIABLE_ATTRIBUTES: ReadonlyArray<[element: string, attribute: string, baseType: string]> = [
  ['qti-random-integer', 'min', 'integer'],
  ['qti-random-integer', 'max', 'integer'],
  ['qti-random-integer', 'step', 'integer'],
  ['qti-random-float', 'min', 'float'],
  ['qti-random-float', 'max', 'float'],
  ['qti-any-n', 'min', 'integer'],
  ['qti-any-n', 'max', 'integer'],
  ['qti-equal-rounded', 'figures', 'integer'],
  ['qti-round-to', 'figures', 'integer'],
  ['qti-index', 'n', 'integer'],
  ['qti-repeat', 'number-repeats', 'integer'],
];

function checkReference(
  ctx: RuleContext,
  report: Parameters<(typeof TPL_02)['check']>[1],
  el: XmlElement,
  attribute: string,
  name: string,
  baseType: string,
): void {
  const decl = ctx.variables.find(name, 'template', 'outcome');
  if (!decl) {
    report(el, 'undeclared', { attribute, name }, { attribute });
    return;
  }
  if (decl.cardinality !== undefined && decl.cardinality !== 'single') {
    report(el, 'not-single', { attribute, name, found: decl.cardinality }, { attribute });
  } else if (decl.baseType !== undefined && decl.baseType !== baseType) {
    report(
      el,
      'wrong-base-type',
      { attribute, name, expected: baseType, found: decl.baseType },
      { attribute },
    );
  }
}

/**
 * TPL-03 (info§5.150#Data_TemplateConstraint): "It may not be used as a child of any other element"
 * than `qti-template-processing`. The XSD allows a constraint inside `qti-template-if`,
 * `qti-template-else-if` and `qti-template-else`; the spec does not. The element is kept as read
 * (ADR 0013); the rule blocks export, never Save.
 */
export const TPL_03 = defineRule({
  id: 'TPL-03',
  scopes: ['item'],
  messages: ['nested'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-template-constraint')) continue;
      const parent = ctx.parent(el);
      if (parent && !isQ(parent, 'qti-template-processing'))
        report(el, 'nested', { parent: parent.name });
    }
  },
});

const TEMPLATE_BUILTINS = new Set(['numAttempts', 'duration', 'completionStatus']);

/**
 * TPL-04 (info§6.50#Abstract_TemplateRuleGroup): "An expression used in a qti-template-rule must
 * not refer to the value of a response variable or outcome variable. It may only refer to the
 * values of the template variables." Reported: `qti-variable` on a response, outcome or context
 * declaration or on a built-in variable, and `qti-map-response(-point)` (they read the value of a
 * response). Not reported: an undeclared identifier (DECL-03, one cause one report) and
 * `qti-correct` / `qti-default` (the specification does not say; open point of the catalog).
 */
export const TPL_04 = defineRule({
  id: 'TPL-04',
  scopes: ['item'],
  messages: ['not-a-template-variable'],
  check(ctx, report) {
    // A reference in an attribute (info§9.3.1/9.3.3/9.3.4: replaced by the value of the variable)
    // reads a value too. An undeclared name is TPL-02's.
    const checkName = (el: XmlElement, attribute: string, name: string): void => {
      const decl = ctx.variables.find(name);
      let kind: string | undefined;
      if (decl) kind = decl.kind === 'template' ? undefined : decl.kind;
      else if (name === 'QTI_CONTEXT') kind = 'context';
      else if (TEMPLATE_BUILTINS.has(name)) kind = 'builtin';
      if (kind) report(el, 'not-a-template-variable', { identifier: name, kind }, { attribute });
    };
    for (const el of ctx.elements) {
      if (isQ(el) && ctx.closest(el, 'qti-template-processing')) {
        for (const [element, attribute] of VARIABLE_ATTRIBUTES) {
          if (el.name !== element) continue;
          const v = attr(el, attribute)?.trim();
          if (v === undefined || v === '' || NUMBER_LITERAL.test(v)) continue;
          checkName(el, attribute, v);
        }
        if (el.name === 'qti-pattern-match') {
          for (const m of attr(el, 'pattern')?.matchAll(/\{([A-Za-z_][\w.-]*)\}/g) ?? [])
            checkName(el, 'pattern', m[1] ?? '');
        }
      }
      if (!isQ(el, 'qti-variable', 'qti-map-response', 'qti-map-response-point')) continue;
      if (!ctx.closest(el, 'qti-template-processing')) continue;
      const identifier = attr(el, 'identifier')?.trim() ?? '';
      if (identifier === '') continue;
      let kind: string | undefined;
      if (el.name === 'qti-variable') {
        const decl = ctx.variables.find(identifier);
        if (decl) kind = decl.kind === 'template' ? undefined : decl.kind;
        else if (identifier === 'QTI_CONTEXT') kind = 'context';
        else if (TEMPLATE_BUILTINS.has(identifier)) kind = 'builtin';
      } else kind = 'response';
      if (kind)
        report(el, 'not-a-template-variable', { identifier, kind }, { attribute: 'identifier' });
    }
  },
});

export const TPL_02 = defineRule({
  id: 'TPL-02',
  scopes: ['item', 'test'],
  messages: ['undeclared', 'not-single', 'wrong-base-type'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      for (const [element, attribute, baseType] of VARIABLE_ATTRIBUTES) {
        if (el.name !== element) continue;
        const v = attr(el, attribute)?.trim();
        if (v === undefined || v === '' || NUMBER_LITERAL.test(v)) continue;
        checkReference(ctx, report, el, attribute, v, baseType);
      }
      if (el.name === 'qti-pattern-match') {
        const pattern = attr(el, 'pattern');
        for (const m of pattern?.matchAll(/\{([A-Za-z_][\w.-]*)\}/g) ?? []) {
          checkReference(ctx, report, el, 'pattern', m[1] ?? '', 'string');
        }
      }
    }
  },
});

// ---- FB-01, ADAPT-01 ----------------------------------------------------------------------------

function setters(ctx: RuleContext, identifier: string): XmlElement[] {
  return ctx.elements.filter(
    (el) =>
      isQ(el, 'qti-set-outcome-value', 'qti-lookup-outcome-value') &&
      attr(el, 'identifier') === identifier,
  );
}

/**
 * The identifiers an expression can assign to outcome `id`, or `undefined` when that cannot be
 * told statically. `qti-variable id` inside a container only keeps what was already there.
 */
function constantsOf(expr: XmlElement, id: string): string[] | undefined {
  if (isQ(expr, 'qti-base-value')) return [textOf(expr).trim()];
  if (isQ(expr, 'qti-null')) return [];
  if (isQ(expr, 'qti-variable') && attr(expr, 'identifier') === id) return [];
  if (isQ(expr, 'qti-multiple', 'qti-ordered')) {
    const out: string[] = [];
    for (const o of operands(expr)) {
      const c = constantsOf(o, id);
      if (c === undefined) return undefined;
      out.push(...c);
    }
    return out;
  }
  return undefined;
}

export const FB_01 = defineRule({
  id: 'FB-01',
  scopes: ['item', 'test'],
  messages: ['never-set', 'identifier-never-set'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (
        !isQ(
          el,
          'qti-modal-feedback',
          'qti-feedback-block',
          'qti-feedback-inline',
          'qti-test-feedback',
        )
      )
        continue;
      const id = attr(el, 'outcome-identifier');
      const shown = attr(el, 'identifier');
      if (id === undefined) continue;
      const decl = ctx.variables.find(id, 'outcome');
      if (decl && kids(decl.el, 'qti-default-value').length > 0) continue;
      // A standard response processing template (ADR 0014) writes SCORE, MAXSCORE and, for the
      // CC2 templates, FEEDBACK and FEEDBACKBASIC; we do not read the template, so assume it does.
      const rp = kids(ctx.root, 'qti-response-processing')[0];
      if (
        rp &&
        attr(rp, 'template') !== undefined &&
        /^(SCORE|MAXSCORE|FEEDBACK|FEEDBACKBASIC)$/.test(id)
      )
        continue;
      const sets = setters(ctx, id);
      if (sets.length === 0) {
        report(
          el,
          'never-set',
          { identifier: id },
          { attribute: 'outcome-identifier', severity: 'warning' },
        );
        continue;
      }
      // Static approximation: when every assignment yields known constants, the feedback's
      // identifier must be one of them. Containers (qti-multiple, qti-ordered) count by their
      // base-values; the outcome itself as an operand adds nothing new (ADR 0029 2b).
      const constants = sets.map((x) => {
        const e = operands(x)[0];
        return e ? constantsOf(e, id) : undefined;
      });
      if (
        shown !== undefined &&
        constants.every((c): c is string[] => c !== undefined) &&
        !constants.some((c) => c.includes(shown.trim()))
      ) {
        report(
          el,
          'identifier-never-set',
          { identifier: id, shown },
          { attribute: 'identifier', severity: 'warning' },
        );
      }
    }
  },
});

export const ADAPT_01 = defineRule({
  id: 'ADAPT-01',
  scopes: ['item'],
  messages: ['no-completed'],
  check(ctx, report) {
    if (parseXsBoolean(attr(ctx.root, 'adaptive')) !== true) return;
    const completes = setters(ctx, 'completionStatus').some((s) =>
      qDescendants(s, 'qti-base-value').some((b) => textOf(b).trim() === 'completed'),
    );
    if (!completes) report(ctx.root, 'no-completed', {}, { attribute: 'adaptive' });
  },
});

// ---- EXPR-04 ------------------------------------------------------------------------------------

/** `^` or `$` outside escapes and character classes: ordinary characters in XML Schema regex. */
export function hasRegexAnchor(pattern: string): boolean {
  const stripped = pattern.replace(/\\./g, '').replace(/\[[^\]]*\]/g, '');
  return /[\^$]/.test(stripped);
}

export const EXPR_04 = defineRule({
  id: 'EXPR-04',
  scopes: ['item', 'test', 'other'],
  messages: [
    'figures-out-of-range',
    'index-out-of-range',
    'repeats-out-of-range',
    'regex-anchor',
    'tolerance-missing',
    'tolerance-count',
    'tolerance-negative',
  ],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      if (el.name === 'qti-round-to' || el.name === 'qti-equal-rounded') {
        const figures = attr(el, 'figures');
        const n =
          figures !== undefined && /^[+-]?\d+$/.test(figures.trim()) ? Number(figures) : undefined;
        const mode =
          attr(el, 'rounding-mode') ??
          (el.name === 'qti-equal-rounded' ? 'significantFigures' : undefined);
        if (n !== undefined && mode !== undefined && n < (mode === 'decimalPlaces' ? 0 : 1)) {
          report(el, 'figures-out-of-range', { figures: n, mode }, { attribute: 'figures' });
        }
      }
      if (el.name === 'qti-equal') {
        // info§5.46.2: if the tolerance mode is absolute or relative the tolerance must be specified.
        const mode = attr(el, 'tolerance-mode');
        if (mode === 'absolute' || mode === 'relative') {
          const tokens = (attr(el, 'tolerance') ?? '').split(/\s+/).filter((t) => t !== '');
          if (tokens.length === 0) {
            report(el, 'tolerance-missing', { mode }, { attribute: 'tolerance' });
          } else {
            if (tokens.length > 2) {
              report(el, 'tolerance-count', { count: tokens.length }, { attribute: 'tolerance' });
            }
            // A value in braces is a template reference (TPL-02).
            const negative = tokens.find((t) => !t.includes('{') && (num(t) ?? 0) < 0);
            if (negative !== undefined) {
              report(el, 'tolerance-negative', { value: negative }, { attribute: 'tolerance' });
            }
          }
        }
      }
      if (el.name === 'qti-index') {
        const n = attr(el, 'n');
        if (n !== undefined && /^[+-]?\d+$/.test(n.trim()) && Number(n) < 1) {
          report(el, 'index-out-of-range', { n: Number(n) }, { attribute: 'n' });
        }
      }
      if (el.name === 'qti-repeat') {
        const n = attr(el, 'number-repeats');
        if (n !== undefined && /^[+-]?\d+$/.test(n.trim()) && Number(n) < 1) {
          report(
            el,
            'repeats-out-of-range',
            { repeats: Number(n) },
            { attribute: 'number-repeats' },
          );
        }
      }
      for (const a of ['pattern', 'pattern-mask']) {
        const v = attr(el, a);
        if (
          (a === 'pattern' ? el.name === 'qti-pattern-match' : el.name.endsWith('-interaction')) &&
          v !== undefined &&
          hasRegexAnchor(v)
        ) {
          report(el, 'regex-anchor', { attribute: a }, { attribute: a, severity: 'warning' });
        }
      }
    }
  },
});
