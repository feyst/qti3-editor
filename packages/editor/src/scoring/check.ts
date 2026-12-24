import type { Expr, ExprEnv, ExprProblem, ExprType } from './expr';
import {
  ANY,
  NUM,
  T,
  fnLabel,
  fnOf,
  plainTypeATr,
  plainTypeTr,
  pluralTypeTr,
  type SigCtx,
} from './functions';
import { isNCName } from './formula';
import { trEn, type Params, type Tr } from './texts';
import { parseXsBoolean } from '@qti3-editor/qti-model';

/*
 * Type checking of an expression tree (scoring.md section 6, "Typen"): EXPR-01 (operand type),
 * EXPR-02 (test level only), EXPR-03 (match on float/duration), EXPR-04 (literal figures / n /
 * number-repeats, pattern anchors), TPL-02 (variable in a setting must be a template or result
 * variable), MAP-01, VAL-01, EXT (custom operator) and RP-03 (a condition is true/false). Every
 * message comes through `Tr` (keys `scoring.check.*`); `rule` is the stable code.
 */

/** "whole number", "list of numbers", ... in the language of `tr`. */
export const plainType = (t: ExprType | undefined, tr: Tr = trEn): string => plainTypeTr(t, tr);
/** With indefinite article: "a whole number". */
export const plainTypeA = (t: ExprType | undefined, tr: Tr = trEn): string => plainTypeATr(t, tr);

/**
 * Check `n` against the declarations in `env`, push the problems on `errs` and return the type of the
 * expression. Operand problems carry the range of the operand; `tr` defaults to English.
 */
export function checkExpr(n: Expr, env: ExprEnv, errs: ExprProblem[], tr: Tr = trEn): ExprType {
  const f = fnOf(n);
  const err = (
    key: string,
    params: Params = {},
    rule = 'EXPR-01',
    sev: 'error' | 'warning' = 'error',
    at: { s?: number | undefined; e?: number | undefined; node?: Expr } = {
      s: n.s,
      e: n.e,
      node: n,
    },
  ): void => {
    const p: ExprProblem = { msg: tr(`scoring.check.${key}`, params), rule, sev };
    if (at.s !== undefined) p.s = at.s;
    if (at.e !== undefined) p.e = at.e;
    if (at.node) p.node = at.node;
    errs.push(p);
  };
  const spanOf = (x: Expr): { s?: number | undefined; e?: number | undefined; node: Expr } => ({
    s: x.s,
    e: x.e,
    node: x,
  });
  if (!f) {
    err('unknownExpr', { q: n.q });
    return ANY;
  }
  if (!f.item && !env.testLevel) err('testOnly', { f: f.f }, 'EXPR-02');
  // settings
  for (const [name, kind, x = {}] of f.attrs) {
    const v = n.a[name];
    if (v === undefined) {
      if (x.req) err('needsSetting', { f: f.f, name }, 'EXPR-01');
      continue;
    }
    if (kind === 'enum' && !(x.v ?? []).includes(v))
      err('enumOneOf', { name, values: (x.v ?? []).join(', ') });
    if (kind === 'bool' && parseXsBoolean(v) === undefined) err('mustBool', { name });
    if (kind === 'varint' || kind === 'varnum') {
      if (/^[A-Za-z_]/.test(v)) {
        const d = env.decl(v);
        if (!d) err('noVariable', { id: v });
        else if (d.kind !== 'template' && d.kind !== 'outcome')
          err('tplNotAnswer', { name, id: v }, 'TPL-02');
        else if (kind === 'varint' && d.b !== 'integer') err('tplInt', { name, id: v }, 'TPL-02');
      } else if (kind === 'varint' && !/^-?\d+$/.test(v)) err('mustIntOrVar', { name });
      else if (kind === 'varnum' && isNaN(+v)) err('mustNumOrVar', { name });
    }
    if (x.deprecated && parseXsBoolean(v) === true)
      err('deprecated', { name }, 'EXPR-01', 'warning');
  }
  const tolerance = n.a.tolerance;
  if (
    n.q === 'equal' &&
    (n.a['tolerance-mode'] === 'absolute' || n.a['tolerance-mode'] === 'relative') &&
    !(tolerance ?? '').trim()
  )
    err('tolMissing', {}, 'EXPR-01');
  if (n.q === 'equal' && tolerance && !/^\s*\d+(\.\d+)?([ ,]\s*\d+(\.\d+)?)?\s*$/.test(tolerance))
    err('tolFormat');
  const figures = n.a.figures ?? '';
  if (
    (n.q === 'equal-rounded' || n.q === 'round-to') &&
    /^-?\d+$/.test(figures) &&
    ((n.a['rounding-mode'] ?? 'significantFigures') === 'significantFigures'
      ? +figures < 1
      : +figures < 0)
  )
    err('figures', {}, 'EXPR-04');
  if (n.q === 'index' && /^-?\d+$/.test(n.a.n ?? '') && +(n.a.n ?? '') < 1)
    err('indexFrom1', {}, 'EXPR-04');
  if (
    n.q === 'repeat' &&
    /^-?\d+$/.test(n.a['number-repeats'] ?? '') &&
    +(n.a['number-repeats'] ?? '') < 1
  )
    err('repeatsMin', {}, 'EXPR-04');
  const pattern = n.a.pattern ?? '';
  if (n.q === 'pattern-match' && /^\^|\$$/.test(pattern))
    err('patternAnchors', {}, 'EXPR-04', 'warning');
  const pv = n.q === 'pattern-match' ? /^\{(.+)\}$/.exec(pattern)?.[1] : undefined;
  if (pv !== undefined) {
    const d = env.decl(pv);
    if (!d || (d.kind !== 'template' && d.kind !== 'outcome'))
      err('patternVar', { v: pv }, 'TPL-02');
  }
  // leaves
  if (n.q === 'base-value') {
    const bt = n.a['base-type'] ?? '';
    const t = (n.text ?? '').trim();
    const bad =
      (bt === 'integer' && !/^-?\d+$/.test(t)) ||
      (bt === 'float' && !/^(-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?|-?INF|NaN)$/.test(t)) ||
      (bt === 'boolean' && !/^(true|false|1|0)$/.test(t)) ||
      (bt === 'point' && !/^-?\d+\s+-?\d+$/.test(t)) ||
      ((bt === 'pair' || bt === 'directedPair') &&
        !/^[A-Za-z_][\w.-]*\s+[A-Za-z_][\w.-]*$/.test(t)) ||
      (bt === 'duration' && isNaN(+t)) ||
      (bt === 'identifier' && !isNCName(t));
    if (bad) {
      const hint =
        bt === 'pair' || bt === 'directedPair'
          ? tr('scoring.check.hintPair')
          : bt === 'point'
            ? tr('scoring.check.hintPoint')
            : '';
      err('valueInvalid', { t, type: plainTypeTr(T(bt), tr), hint }, 'VAL-01');
    }
    return T(bt);
  }
  if (['variable', 'correct', 'default', 'map-response', 'map-response-point'].includes(n.q)) {
    const id = n.a.identifier ?? '';
    const d = env.decl(id);
    if (!d) {
      err(
        'noVariable',
        { id },
        'EXPR-01',
        'error',
        n.idSpan ? { s: n.idSpan[0], e: n.idSpan[1], node: n } : spanOf(n),
      );
      return ANY;
    }
    if (n.q === 'correct' && d.kind !== 'response') err('correctOn', { id, kind: d.kind });
    if (n.q === 'map-response') {
      if (d.kind !== 'response') err('pointsOn', { id, kind: d.kind });
      else if (!d.mapping) err('noMapping', { id }, 'MAP-01');
      return T('float');
    }
    if (n.q === 'map-response-point') {
      if (d.kind !== 'response' || d.b !== 'point') err('areaOn', { id }, 'MAP-01');
      else if (!d.area) err('noArea', { id }, 'MAP-01');
      return T('float');
    }
    if (n.a['weight-identifier'] && !env.testLevel) err('weightTest', {}, 'EXPR-02');
    return { b: d.c === 'record' ? 'any' : d.b, c: d.c };
  }
  if (n.q === 'null') return { b: 'any', c: 'any' };
  if (n.q === 'custom-operator') {
    n.k.forEach((c) => checkExpr(c, env, errs, tr));
    err('custom', {}, 'EXT', 'warning');
    return ANY;
  }
  const ts = n.k.map((c) => checkExpr(c, env, errs, tr));
  const ctx: SigCtx = {
    e: (i, key, params = {}, rule = 'EXPR-01', sev = 'error') => {
      const at = i < 0 ? n : (n.k[i] ?? n);
      err(
        'at',
        { fn: i < 0 ? f.f : fnLabel(f, tr), msg: tr(`scoring.check.${key}`, params) },
        rule,
        sev,
        spanOf(at),
      );
    },
    a: (t) => plainTypeATr(t, tr),
    p: (t) => plainTypeTr(t, tr),
    pl: (b) => pluralTypeTr(b, tr),
  };
  return f.sig(ts, n, ctx);
}

/** Does a value of type `got` fit a place that needs `want`? exact: integer is not float (RP-02). */
export function fits(got: ExprType, want: ExprType, exact = false): boolean {
  if (got.b === 'any' && got.c === 'any') return true;
  if (want.c !== 'any' && got.c !== 'any' && got.c !== want.c) return false;
  if (want.b === 'any' || got.b === 'any') return true;
  if (want.b === 'num') return NUM.includes(got.b) || got.b === 'num';
  if (got.b === 'num') return !exact && NUM.includes(want.b);
  return got.b === want.b;
}

/**
 * The condition of an If / Else if (RP-03): check the expression and require a single true/false.
 * Returns the type; problems go on `errs`.
 */
export function checkCondition(
  x: Expr,
  env: ExprEnv,
  errs: ExprProblem[],
  tr: Tr = trEn,
): ExprType {
  const t = checkExpr(x, env, errs, tr);
  if (!(t.b === 'boolean' || t.b === 'any') || (t.c !== 'single' && t.c !== 'any')) {
    const p: ExprProblem = {
      msg: tr('scoring.check.condition', { t: plainTypeATr(t, tr) }),
      rule: 'RP-03',
      sev: 'error',
    };
    if (x.s !== undefined) p.s = x.s;
    if (x.e !== undefined) p.e = x.e;
    errs.push(p);
  }
  return t;
}
