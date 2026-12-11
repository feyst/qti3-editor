import {
  QTI_ASI_NAMESPACE,
  createElement,
  isElement,
  rp,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { Expr } from '../scoring/expr';
import { readRules, rulesToXml } from '../scoring/rules';
import type { Branch, Rule } from '../scoring/ruleTypes';
import { newUid } from '../scoring/uid';
import type { TestDocument } from './document';
import { insertOrdered } from './edit';
import type { ProcessingRowKind } from './processing';

/**
 * *Edit rules myself…* (ADR 0046 §6, kaart.md §6): the outcome processing of the test as the rules
 * of the scoring editor (step 4, ADR 0034), so the same formula notation, checks and sentences
 * apply. Outcome and response processing have the same structure; only the names of the rule
 * elements differ (`qti-outcome-if` / `qti-response-if`, `qti-exit-test` / `qti-exit-response`, …),
 * so the scoring reader and writer are used on a renamed copy.
 *
 * The section scores the editor writes for jumps (ADR 0037 §2) stay locked: they follow the jumps.
 * As in the scoring editor, comments and elements without a row are not kept once a rule changes.
 */

/** Where a rule or a branch is: index, then for a condition the branch and the index in it, … */
export type RulePos = readonly number[];

export type OwnRuleMessage =
  | 'ruleAdded'
  | 'ruleChanged'
  | 'ruleDeleted'
  | 'movedUp'
  | 'movedDown'
  | 'alreadyFirst'
  | 'alreadyLast'
  | 'locked'
  | 'keepIf'
  | 'hasOtherwise'
  | 'branchNoMove'
  | 'notFound'
  | 'grouped'
  | 'ungrouped'
  | 'groupRenamed'
  | 'movedIntoGroup'
  | 'movedOutOfGroup'
  | 'noGroupAbove'
  | 'notInGroup'
  | 'notAGroup';

export interface OwnRulesEdit {
  readonly rules: Rule[];
  /** Where the selection goes. */
  readonly pos: RulePos;
  readonly changed: boolean;
  readonly message: OwnRuleMessage;
}

export interface OwnRow {
  readonly pos: RulePos;
  readonly kind: ProcessingRowKind;
  readonly depth: number;
  /** The variable a Set or Look up writes; the href of included rules. */
  readonly identifier: string | null;
  /** The condition of a branch, or the value of a Set or Look up. */
  readonly expr: Expr | null;
  /** Index of the top-level rule (the trace of *Try the test* counts these). */
  readonly topIndex: number;
  /** A section score of the editor (ADR 0037 §2): not changed here. */
  readonly locked: boolean;
}

const TO_RESPONSE: Readonly<Record<string, string>> = {
  'qti-outcome-condition': 'qti-response-condition',
  'qti-outcome-if': 'qti-response-if',
  'qti-outcome-else-if': 'qti-response-else-if',
  'qti-outcome-else': 'qti-response-else',
  'qti-exit-test': 'qti-exit-response',
  'qti-outcome-processing-fragment': 'qti-response-processing-fragment',
};
const TO_OUTCOME: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(TO_RESPONSE).map(([a, b]) => [b, a]),
);

/** A copy with the rule elements renamed (expressions never use these names). */
function renamed<T extends XmlNode>(node: T, names: Readonly<Record<string, string>>): T {
  if (!isElement(node)) return node;
  const name = node.ns === QTI_ASI_NAMESPACE ? (names[node.name] ?? node.name) : node.name;
  return { ...node, name, children: node.children.map((c) => renamed(c, names)) };
}

const processingOf = (root: XmlElement): XmlElement | undefined =>
  root.children.find(
    (c): c is XmlElement =>
      isElement(c) && c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-outcome-processing',
  );

/** The rules of the outcome processing of the test (empty for none). */
export function readOwnRules(doc: TestDocument): Rule[] {
  const op = processingOf(doc.root);
  return op ? readRules(renamed(op, TO_RESPONSE)) : [];
}

/** The test with these rules as its outcome processing (removed when there are none). */
export function writeOwnRules(doc: TestDocument, rules: readonly Rule[]): TestDocument {
  const next = structuredClone(doc);
  const nodes = rulesToXml(rules).map((n) => renamed(n, TO_OUTCOME));
  let op = processingOf(next.root);
  if (nodes.length === 0) {
    if (op) next.root.children = next.root.children.filter((c) => c !== op);
    return next;
  }
  if (!op) {
    op = createElement('qti-outcome-processing', {});
    insertOrdered(next.root, op);
  }
  op.children = nodes;
  return next;
}

/** The test has its own score rules: not the standard form of the Test score sheet. */
export const hasOwnRules = (doc: TestDocument): boolean => rp.readTestScore(doc.root) === null;

/** Every variable a rule sets, also in conditions and groups. */
function setsOf(rule: Rule, into = new Set<string>()): Set<string> {
  if (rule.t === 'set' || rule.t === 'lookup') into.add(rule.id);
  if (rule.t === 'cond') for (const b of rule.br) for (const r of b.rules) setsOf(r, into);
  if (rule.t === 'frag') for (const r of rule.rules) setsOf(r, into);
  return into;
}

/** The top-level rules that are section scores of the editor (ADR 0037 §2). */
export function lockedRules(doc: TestDocument, rules: readonly Rule[]): Set<number> {
  const sectionScores = new Set(rp.findSectionScores(doc.root).map((s) => s.outcome));
  const out = new Set<number>();
  rules.forEach((r, i) => {
    const sets = setsOf(r);
    if (sets.size > 0 && [...sets].every((id) => sectionScores.has(id))) out.add(i);
  });
  return out;
}

/** The rules as rows, indented: a condition gives a row per branch with its rules under it. */
export function ownRows(doc: TestDocument, rules: readonly Rule[]): OwnRow[] {
  const locked = lockedRules(doc, rules);
  const rows: OwnRow[] = [];
  const visit = (list: readonly Rule[], base: RulePos, depth: number, top: number | null) => {
    list.forEach((r, i) => {
      const pos = [...base, i];
      const topIndex = top ?? i;
      const row = (kind: ProcessingRowKind, identifier: string | null, expr: Expr | null) => ({
        pos,
        kind,
        depth,
        identifier,
        expr,
        topIndex,
        locked: locked.has(topIndex),
      });
      switch (r.t) {
        case 'set':
        case 'lookup':
          rows.push(row(r.t, r.id, r.x));
          return;
        case 'exit':
          rows.push(row('exit', null, null));
          return;
        case 'include':
          rows.push(row('include', r.href, null));
          return;
        case 'frag':
          rows.push(row('fragment', r.label ?? null, null));
          visit(r.rules, pos, depth + 1, topIndex);
          return;
        case 'cond':
          r.br.forEach((b, bi) => {
            rows.push({ ...row(b.t, null, b.x), pos: [...pos, bi] });
            visit(b.rules, [...pos, bi], depth + 1, topIndex);
          });
          return;
      }
    });
  };
  visit(rules, [], 0, null);
  return rows;
}

type Found =
  | { kind: 'rule'; list: Rule[]; index: number; rule: Rule }
  | { kind: 'branch'; cond: Extract<Rule, { t: 'cond' }>; index: number; branch: Branch };

/** The rule or branch at `pos` in `rules` (which it may change). */
function locate(rules: Rule[], pos: RulePos): Found | null {
  let list = rules;
  let i = 0;
  while (i < pos.length) {
    const index = pos[i] ?? -1;
    const rule = list[index];
    if (!rule) return null;
    if (i === pos.length - 1) return { kind: 'rule', list, index, rule };
    if (rule.t === 'cond') {
      const b = pos[i + 1] ?? -1;
      const branch = rule.br[b];
      if (!branch) return null;
      if (i + 1 === pos.length - 1) return { kind: 'branch', cond: rule, index: b, branch };
      list = branch.rules;
      i += 2;
    } else if (rule.t === 'frag') {
      list = rule.rules;
      i += 1;
    } else return null;
  }
  return null;
}

/** The rule or branch at `pos`, for the dialog. */
export function ownRuleAt(
  rules: readonly Rule[],
  pos: RulePos,
): { rule: Rule; branch: Branch | null } | null {
  const found = locate(rules as Rule[], pos);
  if (!found) return null;
  return found.kind === 'rule'
    ? { rule: found.rule, branch: null }
    : { rule: found.cond, branch: found.branch };
}

/** A condition has no row of its own: its If row stands for it. */
function rowPos(rules: Rule[], pos: RulePos): RulePos {
  const found = pos.length ? locate(rules, pos) : null;
  return found?.kind === 'rule' && found.rule.t === 'cond' ? [...pos, 0] : pos;
}

const done = (
  rules: Rule[],
  pos: RulePos,
  message: OwnRuleMessage,
  changed = true,
): OwnRulesEdit => ({ rules, pos: rowPos(rules, pos), changed, message });

const isLocked = (doc: TestDocument, rules: readonly Rule[], pos: RulePos): boolean =>
  pos.length > 0 && lockedRules(doc, rules).has(pos[0] ?? -1);

/** A new rule of the scoring editor's shape. */
export function newRule(t: 'set' | 'lookup' | 'exit' | 'if', id = '', x: Expr | null = null): Rule {
  if (t === 'exit') return { u: newUid(), t: 'exit' };
  if (t === 'if') return { u: newUid(), t: 'cond', br: [{ u: newUid(), t: 'if', x, rules: [] }] };
  return { u: newUid(), t, id, x };
}

/**
 * Adds a rule after the selected rule, or as the first rule inside a selected branch; with nothing
 * selected at the end. Not inside a locked section score.
 */
export function insertOwnRule(
  doc: TestDocument,
  rules: readonly Rule[],
  at: RulePos | null,
  rule: Rule,
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (at && at.length > 1 && isLocked(doc, rules, at)) return done(next, at, 'locked', false);
  const found = at ? locate(next, at) : null;
  if (!found || !at) {
    next.push(rule);
    return done(next, [next.length - 1], 'ruleAdded');
  }
  if (found.kind === 'branch') {
    found.branch.rules.unshift(rule);
    return done(next, [...at, 0], 'ruleAdded');
  }
  found.list.splice(found.index + 1, 0, rule);
  return done(next, [...at.slice(0, -1), found.index + 1], 'ruleAdded');
}

/** Puts a changed Set, Look up or condition in place. */
export function changeOwnRule(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
  change: { id?: string; x: Expr | null },
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (isLocked(doc, rules, pos)) return done(next, pos, 'locked', false);
  const found = locate(next, pos);
  if (!found) return done(next, pos, 'notFound', false);
  if (found.kind === 'branch') {
    if (found.branch.t !== 'else') found.branch.x = change.x;
  } else if (found.rule.t === 'set' || found.rule.t === 'lookup') {
    if (change.id !== undefined) found.rule.id = change.id;
    found.rule.x = change.x;
  } else if (found.rule.t === 'cond') {
    const first = found.rule.br[0];
    if (first) first.x = change.x;
  }
  return done(next, pos, 'ruleChanged');
}

/**
 * Removes a rule, or a branch of a condition. The If goes only when another branch can take its
 * place: the next Otherwise if becomes the If; a condition with only its If goes as a whole.
 */
export function deleteOwnRule(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (isLocked(doc, rules, pos)) return done(next, pos, 'locked', false);
  const found = locate(next, pos);
  if (!found) return done(next, pos, 'notFound', false);
  if (found.kind === 'rule') {
    found.list.splice(found.index, 1);
    const left = found.list.length;
    const sel =
      left === 0 ? pos.slice(0, -1) : [...pos.slice(0, -1), Math.min(found.index, left - 1)];
    return done(next, sel, 'ruleDeleted');
  }
  const br = found.cond.br;
  if (br.length === 1) return deleteOwnRule(doc, rules, pos.slice(0, -1));
  if (found.index === 0) {
    const second = br[1];
    if (!second || second.t === 'else') return done(next, pos, 'keepIf', false);
    second.t = 'if';
  }
  br.splice(found.index, 1);
  return done(next, [...pos.slice(0, -1), Math.min(found.index, br.length - 1)], 'ruleDeleted');
}

/** Moves a rule one place up or down among its neighbours. Branches keep their order. */
export function moveOwnRule(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
  direction: 'up' | 'down',
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  const found = locate(next, pos);
  if (!found) return done(next, pos, 'notFound', false);
  if (found.kind === 'branch') return done(next, pos, 'branchNoMove', false);
  const to = found.index + (direction === 'up' ? -1 : 1);
  if (to < 0) return done(next, pos, 'alreadyFirst', false);
  if (to >= found.list.length) return done(next, pos, 'alreadyLast', false);
  if (isLocked(doc, rules, pos) && pos.length > 1) return done(next, pos, 'locked', false);
  const [moved] = found.list.splice(found.index, 1);
  if (moved) found.list.splice(to, 0, moved);
  return done(next, [...pos.slice(0, -1), to], direction === 'up' ? 'movedUp' : 'movedDown');
}

/**
 * Adds *Otherwise if* (before an Otherwise) or *Otherwise* (once, at the end) to the condition of
 * the selected If, Otherwise if or condition.
 */
export function addOwnBranch(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
  t: 'else-if' | 'else',
  x: Expr | null,
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (isLocked(doc, rules, pos)) return done(next, pos, 'locked', false);
  const found = locate(next, pos);
  const cond =
    found?.kind === 'branch'
      ? found.cond
      : found?.kind === 'rule' && found.rule.t === 'cond'
        ? found.rule
        : null;
  if (!found || !cond) return done(next, pos, 'notFound', false);
  const condPos = found.kind === 'branch' ? pos.slice(0, -1) : pos;
  const hasElse = cond.br.some((b) => b.t === 'else');
  if (t === 'else' && hasElse) return done(next, pos, 'hasOtherwise', false);
  const branch: Branch = { u: newUid(), t, x: t === 'else' ? null : x, rules: [] };
  const at = t === 'else' || !hasElse ? cond.br.length : cond.br.length - 1;
  cond.br.splice(at, 0, branch);
  return done(next, [...condPos, at], 'ruleAdded');
}

// ---- groups of rules: qti-outcome-processing-fragment (ADR 0054 section 3 and its aanvulling) ----

/** The parent list of the rule at `pos` and where in it, when `pos` is a rule (not a branch). */
function ruleSlot(rules: Rule[], pos: RulePos): { list: Rule[]; index: number; rule: Rule } | null {
  const found = locate(rules, pos);
  return found?.kind === 'rule' ? found : null;
}

/**
 * Puts the selected rule in a new *Group of rules* named `label` (info§5.103: a group of outcome
 * rules, kept in order). Not for a locked section score or a branch.
 */
export function groupOwnRule(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
  label: string,
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (isLocked(doc, rules, pos)) return done(next, pos, 'locked', false);
  const slot = ruleSlot(next, pos);
  if (!slot) return done(next, pos, 'notFound', false);
  const group: Rule = { u: newUid(), t: 'frag', rules: [slot.rule], label };
  slot.list.splice(slot.index, 1, group);
  return done(next, pos, 'grouped');
}

/** Takes the rules out of the selected group, in its place (the group itself goes). */
export function ungroupOwnRule(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (isLocked(doc, rules, pos)) return done(next, pos, 'locked', false);
  const slot = ruleSlot(next, pos);
  if (!slot || slot.rule.t !== 'frag') return done(next, pos, 'notAGroup', false);
  slot.list.splice(slot.index, 1, ...slot.rule.rules);
  return done(next, pos, 'ungrouped');
}

/** Renames the selected group (its name is kept as `<!--qte-label: … -->`, ADR 0034). */
export function renameOwnGroup(rules: readonly Rule[], pos: RulePos, label: string): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  const slot = ruleSlot(next, pos);
  if (!slot || slot.rule.t !== 'frag') return done(next, pos, 'notAGroup', false);
  if (label.trim()) slot.rule.label = label.trim();
  else delete slot.rule.label;
  return done(next, pos, 'groupRenamed');
}

/** Alt+Shift+→: the selected rule goes to the end of the group just above it. */
export function moveIntoGroup(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (isLocked(doc, rules, pos)) return done(next, pos, 'locked', false);
  const slot = ruleSlot(next, pos);
  if (!slot) return done(next, pos, 'notFound', false);
  const above = slot.list[slot.index - 1];
  if (!above || above.t !== 'frag') return done(next, pos, 'noGroupAbove', false);
  slot.list.splice(slot.index, 1);
  above.rules.push(slot.rule);
  return done(
    next,
    [...pos.slice(0, -1), slot.index - 1, above.rules.length - 1],
    'movedIntoGroup',
  );
}

/** Alt+Shift+←: the selected rule leaves its group and comes right after it. */
export function moveOutOfGroup(
  doc: TestDocument,
  rules: readonly Rule[],
  pos: RulePos,
): OwnRulesEdit {
  const next = structuredClone(rules) as Rule[];
  if (isLocked(doc, rules, pos)) return done(next, pos, 'locked', false);
  const slot = ruleSlot(next, pos);
  const groupPos = pos.slice(0, -1);
  const outer = groupPos.length ? ruleSlot(next, groupPos) : null;
  if (!slot || !outer || outer.rule.t !== 'frag') return done(next, pos, 'notInGroup', false);
  slot.list.splice(slot.index, 1);
  outer.list.splice(outer.index + 1, 0, slot.rule);
  return done(next, [...groupPos.slice(0, -1), outer.index + 1], 'movedOutOfGroup');
}
