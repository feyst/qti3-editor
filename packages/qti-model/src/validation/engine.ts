import type { XmlDocument, XmlElement } from '../xml/nodes';
import { attr, buildPaths, createContext } from './context';
import { RULE_META } from './generated/rules';
import { pathToString } from './path';
import { RULES } from './rules';
import type { Problem, ProblemKind, Reporter, ValidateOptions } from './types';

/** Rule ids of the catalog that this engine implements, in catalog order. */
export const RULE_IDS: readonly string[] = RULES.map((r) => r.id);

function identifierOf(el: XmlElement): string | undefined {
  return attr(el, 'identifier') ?? attr(el, 'id');
}

/**
 * Runs the catalog rules (ADR 0007) over a parsed document and returns the problems in document
 * order. Pure: the document is not changed. Works on the typed tree, not on re-parsed XML.
 *
 * A document that parses but breaks a rule is "incomplete" in the sense of ADR 0013: all problems
 * returned here have kind `incomplete` and never prevent Save. Use {@link checkSerializable} to
 * find out whether the tree can be written as XSD-valid QTI.
 */
export function validate(doc: XmlDocument, options: ValidateOptions = {}): Problem[] {
  const ctx = createContext(doc, options);
  const paths = buildPaths(doc.root);
  const found: Array<{ problem: Problem; order: number; seq: number }> = [];
  let seq = 0;
  for (const rule of RULES) {
    if (options.only && !options.only.includes(rule.id)) continue;
    if (options.except?.includes(rule.id)) continue;
    if (!rule.scopes.includes(ctx.kind)) continue;
    const held = options.trace?.reuse(rule.id);
    if (held) {
      for (const h of held) found.push({ ...h, seq: seq++ });
      continue;
    }
    const meta = RULE_META[rule.id];
    if (!meta) throw new Error(`rule ${rule.id} is not in the catalog`);
    const report: Reporter = (el, variant, params = {}, opts = {}) => {
      if (!rule.messages.includes(variant)) {
        throw new Error(`rule ${rule.id} reported undeclared message variant "${variant}"`);
      }
      const steps = paths.get(el) ?? [];
      const location =
        opts.attribute === undefined ? { steps } : { steps, attribute: opts.attribute };
      const id = identifierOf(el);
      const todo = options.draft === true && rule.unfinished?.includes(variant) === true;
      const problem: Problem = opts.forward
        ? {
            ...opts.forward,
            path: pathToString(location),
            location,
            ...(id === undefined ? {} : { elementIdentifier: id }),
          }
        : {
            ruleId: rule.id,
            category: meta.category,
            severity: todo ? 'note' : (opts.severity ?? meta.severity),
            kind: 'incomplete' satisfies ProblemKind,
            path: pathToString(location),
            location,
            ...(id === undefined ? {} : { elementIdentifier: id }),
            messageKey: `validation.${rule.id}.${variant}`,
            params,
            specRef: meta.specRef,
            ...(todo ? { unfinished: true as const } : {}),
            ...(opts.literalSchematron ? { literalSchematron: true as const } : {}),
          };
      found.push({ problem, order: ctx.order(el), seq: seq++ });
    };
    const from = found.length;
    options.trace?.begin(rule.id);
    rule.check(ctx, report);
    options.trace?.end(
      rule.id,
      found.slice(from).map((f) => ({ problem: f.problem, order: f.order })),
    );
  }
  found.sort((a, b) => a.order - b.order || a.seq - b.seq);
  const sorted = found.map((f) => f.problem);
  return options.draft === true ? mergeUnfinished(sorted) : sorted;
}

/**
 * Equal to-do notes of one block (the same rule and message, the same parent element: three empty
 * answers of one question) become one note at the first of them, with `params.count`. A fresh
 * question then says "3 answers are empty" once, not three times (walkthrough H2). Problems that
 * are not to-do notes stay as they are.
 */
function mergeUnfinished(problems: readonly Problem[]): Problem[] {
  const groups = new Map<string, number[]>();
  problems.forEach((p, i) => {
    if (p.unfinished !== true || p.location.attribute !== undefined) return;
    const parent = pathToString({ steps: p.location.steps.slice(0, -1) });
    const key = `${p.ruleId}\u0000${p.messageKey}\u0000${parent}`;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const drop = new Set<number>();
  const count = new Map<number, number>();
  for (const at of groups.values()) {
    if (at.length < 2) continue;
    count.set(at[0] ?? 0, at.length);
    for (const i of at.slice(1)) drop.add(i);
  }
  return problems.flatMap((p, i) => {
    if (drop.has(i)) return [];
    const n = count.get(i);
    return [n === undefined ? p : { ...p, params: { ...p.params, count: n } }];
  });
}

/** Problems that block "Export for delivery" and "Check package" (ADR 0013): the errors. */
export function blocksExport(problems: readonly Problem[]): boolean {
  return problems.some((p) => p.severity === 'error');
}
