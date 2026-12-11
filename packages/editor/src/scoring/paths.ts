import { rp } from '@qti3-editor/qti-model';
import type { Expr } from './expr';
import { branchOk, readRules, ruleOk } from './rules';
import type { Branch, Rule } from './ruleTypes';
import { qualifiedName } from './xmlUtil';

/**
 * The paths of the editor's rows and sub-expressions in the form of the engine's trace
 * (`packages/qti-model/src/rp/trace.ts`: `/qti-assessment-item[1]/qti-response-processing[1]/...`,
 * 1-based per element name). Same filter as the serializer (`ruleOk`, `branchOk`): a draft has no
 * path (scoring.md section 8).
 */

const RULE_ELEMENT: Record<Exclude<Rule['t'], 'include'>, string> = {
  cond: 'qti-response-condition',
  set: 'qti-set-outcome-value',
  lookup: 'qti-lookup-outcome-value',
  exit: 'qti-exit-response',
  frag: 'qti-response-processing-fragment',
  // Template processing has no trace paths; the name is here for the type only.
  constraint: 'qti-template-constraint',
};

export interface PathEntry {
  /** Row id: the rule's `u`, or the branch's `u` for an If / Otherwise row. */
  u: string;
  rule: Rule;
  /** Set for the path of a branch element. */
  branch?: Branch;
}

const elementOf = (r: Rule): string =>
  r.t === 'include' ? qualifiedName(r.raw) : RULE_ELEMENT[r.t];

/** xpath of every written rule and branch under `base` -> the row. */
export function rulePaths(rules: readonly Rule[], base: string): Map<string, PathEntry> {
  const m = new Map<string, PathEntry>();
  const walk = (rs: readonly Rule[], parent: string): void => {
    const n = new Map<string, number>();
    for (const r of rs.filter(ruleOk)) {
      const el = elementOf(r);
      const count = (n.get(el) ?? 0) + 1;
      n.set(el, count);
      const p = `${parent}/${el}[${String(count)}]`;
      m.set(p, { u: r.u, rule: r });
      if (r.t === 'cond') {
        const bn = new Map<string, number>();
        for (const b of r.br.filter(branchOk)) {
          const be = `qti-response-${b.t}`;
          const c = (bn.get(be) ?? 0) + 1;
          bn.set(be, c);
          const bp = `${p}/${be}[${String(c)}]`;
          m.set(bp, { u: b.u, rule: r, branch: b });
          walk(b.rules, bp);
        }
      }
      if (r.t === 'frag') walk(r.rules, p);
    }
  };
  walk(rules, base);
  return m;
}

/** xpath of every sub-expression of `expr` (written under `base`) -> the node. */
export function exprPaths(expr: Expr, base: string): Map<string, Expr> {
  const m = new Map<string, Expr>();
  const walk = (x: Expr, p: string): void => {
    m.set(p, x);
    const c = new Map<string, number>();
    for (const k of x.k) {
      const el = `qti-${k.q}`;
      const count = (c.get(el) ?? 0) + 1;
      c.set(el, count);
      walk(k, `${p}/${el}[${String(count)}]`);
    }
  };
  walk(expr, `${base}/qti-${expr.q}[1]`);
  return m;
}

const cache = new Map<string, Rule[]>();

/** The rules of a standard response processing template (empty for a URI that names none). */
export function templateRules(uri: string): Rule[] {
  let rules = cache.get(uri);
  if (!rules) {
    rules = readRules(rp.standardTemplate(uri));
    cache.set(uri, rules);
  }
  return rules;
}

const hasWritten = (rules: readonly Rule[]): boolean => rules.some(ruleOk);

/** What the Rules tab shows: the template's rules when the item has a template and no rules of its own. */
export function shownRules(rules: readonly Rule[], template: string | undefined): readonly Rule[] {
  return template && !hasWritten(rules) ? templateRules(template) : rules;
}

/**
 * The path the shown rules live under: the template's root for template rules, else the
 * response processing of the item.
 */
export function rpBase(
  rules: readonly Rule[],
  template: string | undefined,
  itemElement = 'qti-assessment-item',
): string {
  return template && !hasWritten(rules)
    ? '/qti-response-processing[1]'
    : `/${itemElement}[1]/qti-response-processing[1]`;
}
