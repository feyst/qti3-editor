import {
  QTI_ASI_NAMESPACE,
  createElement,
  getAttribute,
  isElement,
  rp,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { elementAt, kindOf, titleOf, type NodePath, type TestDocument } from './document';
import { insertOrdered, type EditResult } from './edit';

/**
 * Jumps (`qti-branch-rule`) and conditions (`qti-pre-condition`) in the outline (ADR 0046 §5,
 * ADR 0037 §2). The simple form "the score of Section A is less than 3" goes through the model
 * (`rp.buildPathRule`, section scores); an own formula is any boolean expression the author typed.
 * A path rule may only read outcomes (EXPR-02); the UI checks the formula before it gets here.
 */

export type RuleKind = rp.PathKind;
export type RuleOp = rp.PathOp;
export const RULE_OPS: readonly RuleOp[] = ['lt', 'lte', 'gt', 'gte', 'equal'];

export interface RuleInfo {
  /** Path of the rule element itself. */
  readonly path: NodePath;
  readonly owner: NodePath;
  readonly ownerId: string;
  readonly ownerKind: 'part' | 'section' | 'itemRef';
  /** Position among the owner's pre-conditions and branch rules together (as `Decision.index`). */
  readonly index: number;
  readonly kind: RuleKind;
  /** The simple form, or null for an own formula. */
  readonly simple: rp.PathRule | null;
  /** The expression (first child), when there is one. */
  readonly expr: XmlElement | null;
  /** Branch rules: an identifier or `EXIT_*`. */
  readonly target: string | null;
}

export type RuleCondition =
  | { readonly outcome: string; readonly op: RuleOp; readonly value: number }
  | { readonly expr: XmlElement };

export interface RuleSpec {
  readonly kind: RuleKind;
  readonly condition: RuleCondition;
  /** Branch rules only. */
  readonly target?: string;
}

const RULE_NAMES = ['qti-pre-condition', 'qti-branch-rule'];
const isRuleEl = (el: XmlElement): boolean =>
  el.ns === QTI_ASI_NAMESPACE && RULE_NAMES.includes(el.name);

type OwnerKind = 'part' | 'section' | 'itemRef';
const ownerKindOf = (el: XmlElement): OwnerKind | null => {
  const kind = kindOf(el);
  return kind === 'part' || kind === 'section' || kind === 'itemRef' ? kind : null;
};

/** The pre-conditions and branch rules of a part, section or item ref, in document order. */
export function rulesOf(doc: TestDocument, owner: NodePath): RuleInfo[] {
  const el = elementAt(doc, owner);
  const ownerKind = el ? ownerKindOf(el) : null;
  if (!el || !ownerKind) return [];
  const ownerId = getAttribute(el, 'identifier') ?? '';
  const out: RuleInfo[] = [];
  el.children.forEach((c, i) => {
    if (!isElement(c) || !isRuleEl(c)) return;
    const kind: RuleKind = c.name === 'qti-branch-rule' ? 'branch-rule' : 'pre-condition';
    const expr = c.children.find(isElement) ?? null;
    out.push({
      path: [...owner, i],
      owner,
      ownerId,
      ownerKind,
      index: out.length,
      kind,
      simple: rp.readPathRule(c),
      expr,
      target: kind === 'branch-rule' ? (getAttribute(c, 'target') ?? null) : null,
    });
  });
  return out;
}

/** The rule at a path, when the path points at one. */
export function ruleAt(doc: TestDocument, path: NodePath): RuleInfo | null {
  if (path.length === 0) return null;
  return rulesOf(doc, path.slice(0, -1)).find((r) => r.path.join('.') === path.join('.')) ?? null;
}

/** Path of the part, section or item ref with this identifier. */
export function pathOfIdentifier(doc: TestDocument, id: string): NodePath | null {
  const visit = (el: XmlElement, path: NodePath): NodePath | null => {
    for (let i = 0; i < el.children.length; i += 1) {
      const c = el.children[i];
      if (!c || !isElement(c) || !kindOf(c)) continue;
      const here = [...path, i];
      if (getAttribute(c, 'identifier') === id) return here;
      const deeper = visit(c, here);
      if (deeper) return deeper;
    }
    return null;
  };
  return visit(doc.root, []);
}

function variablesIn(el: XmlElement, out = new Set<string>()): Set<string> {
  if (el.ns === QTI_ASI_NAMESPACE && el.name === 'qti-variable') {
    const id = getAttribute(el, 'identifier');
    if (id) out.add(id);
  }
  for (const c of el.children) if (isElement(c)) variablesIn(c, out);
  return out;
}

function buildRule(spec: RuleSpec): XmlElement {
  const c = spec.condition;
  if ('outcome' in c) return rp.buildPathRule(spec.kind, c, spec.target);
  const el: XmlElement =
    spec.kind === 'branch-rule'
      ? createElement('qti-branch-rule', { target: spec.target ?? 'EXIT_TEST' })
      : createElement('qti-pre-condition', {});
  el.children = [structuredClone(c.expr)];
  return el;
}

/**
 * Sets (index < number of rules), adds (index >= number) or removes (`null`) a rule of the owner.
 * A replaced rule of the same kind keeps its place, so the order of jumps (first true wins,
 * info§7.4) does not change. Section scores the rule reads are made; unused ones are cleaned up
 * (ADR 0037 §2).
 */
export function setRule(
  doc: TestDocument,
  owner: NodePath,
  index: number,
  spec: RuleSpec | null,
): EditResult {
  const ownerEl = elementAt(doc, owner);
  const ownerId = ownerEl ? (getAttribute(ownerEl, 'identifier') ?? '') : '';
  if (!ownerEl || !ownerKindOf(ownerEl) || !ownerId)
    return { doc, selected: owner, changed: false, message: 'changed' };
  const current = rulesOf(doc, owner);
  const old = current[index];
  if (!spec && !old) return { doc, selected: owner, changed: false, message: 'changed' };
  const sameKind = old !== undefined && spec !== null && old.kind === spec.kind;
  let root: XmlElement;
  if (spec === null || 'outcome' in spec.condition) {
    // The simple form and removing: the model keeps the place and the section scores (ADR 0037 §2).
    root = rp.setPathRule(
      doc.root,
      ownerId,
      index,
      spec && 'outcome' in spec.condition
        ? {
            kind: spec.kind,
            ...spec.condition,
            ...(spec.kind === 'branch-rule' && spec.target !== undefined
              ? { target: spec.target }
              : {}),
          }
        : null,
    );
  } else {
    root = ownFormula(doc.root, owner, index, spec);
  }
  const result: TestDocument = { ...doc, root };
  const ownerPath = pathOfIdentifier(result, ownerId) ?? owner;
  let selected: NodePath = ownerPath;
  if (spec) {
    const now = rulesOf(result, ownerPath);
    const same = now.filter((r) => r.kind === spec.kind);
    const pick = sameKind ? now[index] : same[same.length - 1];
    if (pick) selected = pick.path;
  }
  return {
    doc: result,
    selected,
    changed: true,
    message: spec ? 'ruleSaved' : 'ruleRemoved',
  };
}

/** An own formula: put in place of a rule of the same kind, else at its XSD place. */
function ownFormula(test: XmlElement, owner: NodePath, index: number, spec: RuleSpec): XmlElement {
  let root = structuredClone(test);
  let target: XmlElement | undefined = root;
  for (const i of owner) {
    const c: XmlNode | undefined = target?.children[i];
    target = c && isElement(c) ? c : undefined;
  }
  if (!target) return test;
  const old = target.children.filter((c): c is XmlElement => isElement(c) && isRuleEl(c))[index];
  const fresh = buildRule(spec);
  if (old && old.name === fresh.name) {
    target.children[target.children.indexOf(old)] = fresh;
  } else {
    if (old) target.children = target.children.filter((c) => c !== old);
    insertOrdered(target, fresh);
  }
  for (const id of variablesIn(fresh)) {
    const section = rp.sectionOfScoreOutcome(root, id);
    if (section !== null && !rp.findSectionScores(root).some((s) => s.outcome === id))
      root = rp.ensureSectionScore(root, section).test;
  }
  return rp.pruneSectionScores(root);
}

export interface ConditionSource {
  /** The outcome the rule reads. */
  readonly outcome: string;
  /** For a section score: the section it adds up. */
  readonly section: { readonly identifier: string; readonly title: string } | null;
  /** For the score of one question: its item reference (read as `<identifier>.SCORE`, info§2.11.2 qti-variable). */
  readonly item?: { readonly identifier: string; readonly title: string };
}

/**
 * What a simple rule can read: the score of each section (made when used, ADR 0037 §2) and the
 * outcomes the test declares itself.
 */
export function conditionSources(
  doc: TestDocument,
  options: {
    itemTitle?: (href: string) => string | undefined;
    /** Only the questions up to and including this node (a rule cannot read a score not earned yet). */
    upTo?: NodePath;
  } = {},
): ConditionSource[] {
  const root = doc.root;
  const out: ConditionSource[] = [];
  const sectionOutcomes = new Set(rp.findSectionScores(root).map((s) => s.outcome));
  const limit = options.upTo ? elementAt(doc, options.upTo) : undefined;
  let passed = false;
  const visit = (el: XmlElement) => {
    for (const c of el.children) {
      if (!isElement(c)) continue;
      if (kindOf(c) === 'itemRef' && !passed) {
        const id = getAttribute(c, 'identifier') ?? '';
        if (id)
          out.push({
            outcome: `${id}.SCORE`,
            section: null,
            item: { identifier: id, title: titleOf(c, options.itemTitle) },
          });
      }
      if (kindOf(c) === 'section') {
        const id = getAttribute(c, 'identifier') ?? '';
        if (id)
          out.push({
            outcome: rp.sectionScoreOutcome(root, id),
            section: { identifier: id, title: titleOf(c) },
          });
      }
      if (kindOf(c) === 'part' || kindOf(c) === 'section') visit(c);
      if (c === limit) passed = true;
    }
  };
  visit(root);
  for (const c of root.children) {
    if (!isElement(c) || c.name !== 'qti-outcome-declaration') continue;
    const id = getAttribute(c, 'identifier');
    if (id && !sectionOutcomes.has(id)) out.push({ outcome: id, section: null });
  }
  return out;
}

export interface NamedNode {
  readonly identifier: string;
  readonly kind: 'part' | 'section' | 'itemRef' | 'sectionRef' | 'exit';
  readonly title: string;
}

/** A part, section, item ref or section ref by identifier, or an `EXIT_*` target. */
export function namedNode(
  doc: TestDocument,
  id: string,
  itemTitle?: (href: string) => string | undefined,
): NamedNode {
  if (id.startsWith('EXIT_')) return { identifier: id, kind: 'exit', title: id };
  const path = pathOfIdentifier(doc, id);
  const el = path ? elementAt(doc, path) : undefined;
  const kind = el ? kindOf(el) : null;
  if (!el || !kind || kind === 'test' || kind === 'include')
    return { identifier: id, kind: 'itemRef', title: id };
  return { identifier: id, kind, title: titleOf(el, itemTitle) };
}

/** Where a jump of the owner can go (later in the same part, or `EXIT_*`; a section ref is one target). */
export function ruleTargets(
  doc: TestDocument,
  owner: NodePath,
  itemTitle?: (href: string) => string | undefined,
): NamedNode[] {
  const el = elementAt(doc, owner);
  const id = el ? getAttribute(el, 'identifier') : undefined;
  if (!id) return [];
  return rp.jumpTargets(doc.root, id).map((t) => namedNode(doc, t, itemTitle));
}

export interface Skips {
  readonly parts: readonly NamedNode[];
  readonly sections: readonly NamedNode[];
  /** Every item ref in the range, also those inside skipped sections. */
  readonly items: number;
  /**
   * The same, as the outline shows it, in document order: each part or section skipped as a whole
   * with the number of items in it, and each item skipped on its own (its section is not skipped).
   */
  readonly groups: readonly SkippedGroup[];
}

export interface SkippedGroup {
  readonly node: NamedNode;
  /** Item refs inside a skipped part or section; `null` for one item and for a section file. */
  readonly items: number | null;
}

/** What a jump from the owner to the target skips, before it runs (ADR 0046 §5). */
export function ruleSkips(
  doc: TestDocument,
  owner: NodePath,
  target: string,
  itemTitle?: (href: string) => string | undefined,
): Skips {
  const el = elementAt(doc, owner);
  const id = el ? getAttribute(el, 'identifier') : undefined;
  if (!id) return { parts: [], sections: [], items: 0, groups: [] };
  const s = rp.jumpSkips(doc.root, id, target);
  return {
    parts: s.parts.map((p) => namedNode(doc, p, itemTitle)),
    sections: s.sections.map((p) => namedNode(doc, p, itemTitle)),
    items: s.items.length,
    groups: rp
      .jumpSkipGroups(doc.root, id, target)
      .map((g) => ({ node: namedNode(doc, g.id, itemTitle), items: g.items })),
  };
}

/**
 * A simple rule on a section score that can never be true at its place (walkthrough 2026-12-19,
 * H9); `null` when it can, or when that is not known (see `rp.unreachableScore`).
 */
export function ruleNeverTrue(
  doc: TestDocument,
  owner: NodePath,
  kind: RuleKind,
  condition: { readonly outcome: string; readonly op: RuleOp; readonly value: number },
  itemPoints: (href: string) => number | undefined,
): { title: string; max: number } | null {
  const el = elementAt(doc, owner);
  if (!el) return null;
  const never = rp.unreachableScore(doc.root, el, kind, condition, itemPoints);
  return never ? { title: never.title, max: never.max } : null;
}

/** The part a node is in is nonlinear: players ignore jumps and conditions there (TEST-01). */
export function inNonlinearPart(doc: TestDocument, path: NodePath): boolean {
  const partIndex = path[0];
  if (partIndex === undefined) return false;
  const part = doc.root.children[partIndex];
  return (
    part !== undefined &&
    isElement(part) &&
    kindOf(part) === 'part' &&
    getAttribute(part, 'navigation-mode') === 'nonlinear'
  );
}

/** The part a node is in is submitted all at once: scores are not known during it (TEST-09). */
export function inSimultaneousPart(doc: TestDocument, path: NodePath): boolean {
  const partIndex = path[0];
  if (partIndex === undefined) return false;
  const part = doc.root.children[partIndex];
  return (
    part !== undefined &&
    isElement(part) &&
    kindOf(part) === 'part' &&
    getAttribute(part, 'submission-mode') === 'simultaneous'
  );
}
