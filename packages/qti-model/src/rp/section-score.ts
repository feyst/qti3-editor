import type { XmlElement, XmlNode } from '../xml/nodes';
import { QTI_ASI_NAMESPACE } from '../namespaces';

/**
 * Section scores and simple path rules of a test (ADR 0037 §2, ADR 0046).
 *
 * A path rule (`qti-branch-rule`, `qti-pre-condition`) may only read outcomes (EXPR-02, info§2.11.2),
 * so "the score of section S" is an author-only outcome `SCORE_<S>` that outcome processing keeps,
 * first, behind a NULL guard (info§2.9: outcome processing runs after each submission in an
 * individual part; info§2.11.3.40: `qti-sum` of NULL is NULL, hence the guard). The standard form
 * is recognised exactly; anything else is "own rules" and is left alone.
 *
 * All functions are pure: they return a new tree and do not touch the argument.
 */

export interface SectionScore {
  readonly section: string;
  readonly outcome: string;
  readonly weightIdentifier?: string;
}

export type PathOp = 'lt' | 'lte' | 'gt' | 'gte' | 'equal';
export type PathKind = 'branch-rule' | 'pre-condition';

export interface PathRule {
  readonly kind: PathKind;
  readonly outcome: string;
  readonly op: PathOp;
  readonly value: number;
  /** Branch rules only: an identifier, `EXIT_SECTION`, `EXIT_TESTPART` or `EXIT_TEST`. */
  readonly target?: string;
}

const PATH_OPS: readonly PathOp[] = ['lt', 'lte', 'gt', 'gte', 'equal'];

// ---- tree helpers -------------------------------------------------------------------------

export const isQ = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' &&
  n.ns === QTI_ASI_NAMESPACE &&
  (name === undefined || n.name === 'qti-' + name.replace(/^qti-/, ''));

export const kids = (e: XmlElement, name?: string): XmlElement[] =>
  e.children.filter((c): c is XmlElement => isQ(c, name));

export function mk(
  name: string,
  attributes: Record<string, string> = {},
  children: XmlNode[] = [],
): XmlElement {
  return {
    kind: 'element',
    name: 'qti-' + name,
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes,
    children,
  };
}

export const clone = <T>(x: T): T => structuredClone(x);

export function allElements(root: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  const visit = (e: XmlElement): void => {
    for (const c of e.children) {
      if (c.kind === 'element') {
        out.push(c);
        visit(c);
      }
    }
  };
  visit(root);
  return out;
}

const sectionIds = (test: XmlElement): string[] =>
  allElements(test)
    .filter((e) => isQ(e, 'assessment-section'))
    .flatMap((e) => (e.attributes['identifier'] ? [e.attributes['identifier']] : []));

const outcomeIds = (test: XmlElement): Set<string> =>
  new Set(
    kids(test)
      .filter((e) => e.name === 'qti-outcome-declaration' || e.name === 'qti-context-declaration')
      .flatMap((e) => (e.attributes['identifier'] ? [e.attributes['identifier']] : [])),
  );

// ---- recognising the standard form -----------------------------------------------------------

function testVariables(e: XmlElement | undefined): { section?: string; weight?: string } | null {
  if (!e || !isQ(e, 'test-variables')) return null;
  if (e.attributes['variable-identifier'] !== 'SCORE') return null;
  const section = e.attributes['section-identifier'];
  const weight = e.attributes['weight-identifier'];
  return {
    ...(section !== undefined ? { section } : {}),
    ...(weight !== undefined ? { weight } : {}),
  };
}

export interface Found extends SectionScore {
  readonly condition: XmlElement;
}

/** One `qti-outcome-condition` in the standard form, or null. */
function matchCondition(cond: XmlElement): Omit<Found, 'condition'> | null {
  if (!isQ(cond, 'outcome-condition')) return null;
  const parts = kids(cond);
  if (parts.length !== 1 || !isQ(parts[0] as XmlElement, 'outcome-if')) return null;
  const branch = kids(parts[0] as XmlElement);
  if (branch.length !== 2) return null;
  const [guard, set] = branch as [XmlElement, XmlElement];
  if (!isQ(guard, 'not')) return null;
  const isNull = kids(guard);
  if (isNull.length !== 1 || !isQ(isNull[0] as XmlElement, 'is-null')) return null;
  const tv = testVariables(kids(isNull[0] as XmlElement)[0]);
  if (!tv?.section) return null;
  if (!isQ(set, 'set-outcome-value')) return null;
  const outcome = set.attributes['identifier'];
  if (!outcome) return null;
  const sum = kids(set);
  if (sum.length !== 1 || !isQ(sum[0] as XmlElement, 'sum')) return null;
  const tv2 = testVariables(kids(sum[0] as XmlElement)[0]);
  if (!tv2 || tv2.section !== tv.section || tv2.weight !== tv.weight) return null;
  return {
    section: tv.section,
    outcome,
    ...(tv.weight !== undefined ? { weightIdentifier: tv.weight } : {}),
  };
}

/** The declaration in the standard form: float, single, `view="author"`, default 0. */
function isStandardDeclaration(decl: XmlElement): boolean {
  if (decl.attributes['cardinality'] !== 'single' || decl.attributes['base-type'] !== 'float')
    return false;
  if (decl.attributes['view'] !== 'author') return false;
  const dv = kids(decl, 'default-value')[0];
  const v = dv ? kids(dv, 'value')[0] : undefined;
  const t = v?.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();
  return t !== undefined && t !== '' && Number(t) === 0;
}

export function findFound(test: XmlElement): Found[] {
  const op = kids(test, 'outcome-processing')[0];
  if (!op) return [];
  const decls = new Map(
    kids(test, 'outcome-declaration').flatMap((d) =>
      d.attributes['identifier'] ? [[d.attributes['identifier'], d] as const] : [],
    ),
  );
  const out: Found[] = [];
  for (const c of kids(op)) {
    const m = matchCondition(c);
    const d = m ? decls.get(m.outcome) : undefined;
    if (m && d && isStandardDeclaration(d)) out.push({ ...m, condition: c });
  }
  return out;
}

/** Section scores in exactly the standard form (declaration and NULL-guard condition). */
export function findSectionScores(test: XmlElement): SectionScore[] {
  return findFound(test).map(({ section, outcome, weightIdentifier }) => ({
    section,
    outcome,
    ...(weightIdentifier !== undefined ? { weightIdentifier } : {}),
  }));
}

/** The outcome that holds the score of a section: the one there is, or a free `SCORE_<S>[_n]`. */
export function sectionScoreOutcome(test: XmlElement, sectionId: string): string {
  const have = findSectionScores(test).find((s) => s.section === sectionId);
  if (have) return have.outcome;
  const taken = outcomeIds(test);
  let id = `SCORE_${sectionId}`;
  let i = 1;
  while (taken.has(id)) id = `SCORE_${sectionId}_${String(++i)}`;
  return id;
}

/** Which section an outcome is the score of (also a name that `ensureSectionScore` would make). */
export function sectionOfScoreOutcome(test: XmlElement, outcomeId: string): string | null {
  const have = findSectionScores(test).find((s) => s.outcome === outcomeId);
  if (have) return have.section;
  const m = /^SCORE_(.+)$/.exec(outcomeId);
  if (!m?.[1] || outcomeIds(test).has(outcomeId)) return null;
  const sections = sectionIds(test);
  if (sections.includes(m[1]) && sectionScoreOutcome(test, m[1]) === outcomeId) return m[1];
  const m2 = /^(.+)_\d+$/.exec(m[1]);
  const base = m2?.[1];
  return base !== undefined &&
    sections.includes(base) &&
    sectionScoreOutcome(test, base) === outcomeId
    ? base
    : null;
}

// ---- making and removing ---------------------------------------------------------------------

/** The weight identifier of the standard test score (`SCORE` summed over the whole test). */
function testScoreWeight(test: XmlElement): string | undefined {
  const op = kids(test, 'outcome-processing')[0];
  if (!op) return undefined;
  for (const e of allElements(op)) {
    const tv = testVariables(e);
    if (tv && !tv.section && tv.weight) return tv.weight;
  }
  return undefined;
}

function tv(section: string, weight: string | undefined): XmlElement {
  return mk('test-variables', {
    'section-identifier': section,
    'variable-identifier': 'SCORE',
    ...(weight !== undefined ? { 'weight-identifier': weight } : {}),
  });
}

function conditionFor(section: string, outcome: string, weight: string | undefined): XmlElement {
  return mk('outcome-condition', {}, [
    mk('outcome-if', {}, [
      mk('not', {}, [mk('is-null', {}, [tv(section, weight)])]),
      mk('set-outcome-value', { identifier: outcome }, [mk('sum', {}, [tv(section, weight)])]),
    ]),
  ]);
}

function declarationFor(outcome: string): XmlElement {
  return mk(
    'outcome-declaration',
    { identifier: outcome, cardinality: 'single', 'base-type': 'float', view: 'author' },
    [mk('default-value', {}, [mk('value', {}, [{ kind: 'text', value: '0' }])])],
  );
}

/** Index in `children` to insert a new section-score element: after the last one of them. */
function insertAfterLast(
  parent: XmlElement,
  isMine: (e: XmlElement) => boolean,
  fallback: (children: XmlNode[]) => number,
): number {
  let last = -1;
  parent.children.forEach((c, i) => {
    if (c.kind === 'element' && isMine(c)) last = i;
  });
  return last >= 0 ? last + 1 : fallback(parent.children);
}

/**
 * Makes the declaration and the condition (first in outcome processing) when they are not there;
 * idempotent. The weight is that of the standard test score (ADR 0046 decision 3).
 */
export function ensureSectionScore(
  test: XmlElement,
  sectionId: string,
): { test: XmlElement; outcome: string } {
  const outcome = sectionScoreOutcome(test, sectionId);
  if (findSectionScores(test).some((s) => s.section === sectionId)) return { test, outcome };
  const next = clone(test);
  const mine = new Set(findSectionScores(next).map((s) => s.outcome));
  const decl = declarationFor(outcome);
  const declAt = insertAfterLast(
    next,
    (e) => e.name === 'qti-outcome-declaration' && mine.has(e.attributes['identifier'] ?? ''),
    (ch) => {
      const firstOutcome = ch.findIndex((c) => isQ(c, 'outcome-declaration'));
      if (firstOutcome >= 0) return firstOutcome;
      let afterContext = 0;
      ch.forEach((c, i) => {
        if (isQ(c, 'context-declaration')) afterContext = i + 1;
      });
      return afterContext;
    },
  );
  next.children.splice(declAt, 0, decl);
  let op = kids(next, 'outcome-processing')[0];
  if (!op) {
    op = mk('outcome-processing');
    let at = next.children.length;
    next.children.forEach((c, i) => {
      if (isQ(c, 'test-part')) at = i + 1;
    });
    next.children.splice(at, 0, op);
  }
  const condAt = insertAfterLast(
    op,
    (e) => matchCondition(e) !== null && mine.has(matchCondition(e)?.outcome ?? ''),
    () => 0,
  );
  op.children.splice(condAt, 0, conditionFor(sectionId, outcome, testScoreWeight(next)));
  return { test: next, outcome };
}

function usedByRules(test: XmlElement): Set<string> {
  const used = new Set<string>();
  for (const r of allElements(test)) {
    if (isQ(r, 'branch-rule') || isQ(r, 'pre-condition')) {
      for (const e of [r, ...allElements(r)]) {
        if (isQ(e, 'variable') && e.attributes['identifier']) used.add(e.attributes['identifier']);
      }
    }
  }
  return used;
}

/** Removes each standard section score that no branch rule or pre-condition reads any more. */
export function pruneSectionScores(test: XmlElement): XmlElement {
  const used = usedByRules(test);
  const gone = findFound(test).filter((s) => !used.has(s.outcome));
  if (gone.length === 0) return test;
  const next = clone(test);
  const names = new Set(gone.map((g) => g.outcome));
  const op = kids(next, 'outcome-processing')[0];
  if (op) {
    op.children = op.children.filter((c) => {
      if (c.kind !== 'element') return true;
      const m = matchCondition(c);
      return !(m && names.has(m.outcome));
    });
    if (kids(op).length === 0) next.children = next.children.filter((c) => c !== op);
  }
  next.children = next.children.filter(
    (c) => !(isQ(c, 'outcome-declaration') && names.has(c.attributes['identifier'] ?? '')),
  );
  return next;
}

/** Gives every section score the weight identifier of the test score (or none). */
export function syncSectionScoreWeights(test: XmlElement): XmlElement {
  const weight = testScoreWeight(test);
  const found = findFound(test).filter((s) => s.weightIdentifier !== weight);
  if (found.length === 0) return test;
  const next = clone(test);
  const names = new Set(found.map((f) => f.outcome));
  const op = kids(next, 'outcome-processing')[0];
  if (!op) return next;
  for (const c of kids(op)) {
    const m = matchCondition(c);
    if (!m || !names.has(m.outcome)) continue;
    for (const e of allElements(c)) {
      if (isQ(e, 'test-variables')) {
        if (weight === undefined) Reflect.deleteProperty(e.attributes, 'weight-identifier');
        else e.attributes['weight-identifier'] = weight;
      }
    }
  }
  return next;
}

// ---- path rules --------------------------------------------------------------------------------

/** A branch rule or pre-condition: "if `outcome` `op` `value`" (and, for a branch rule, go to `target`). */
export function buildPathRule(
  kind: PathKind,
  cond: { outcome: string; op: PathOp; value: number },
  target?: string,
): XmlElement {
  const expr = mk(cond.op, {}, [
    mk('variable', { identifier: cond.outcome }),
    mk('base-value', { 'base-type': 'float' }, [{ kind: 'text', value: String(cond.value) }]),
  ]);
  return mk(kind, kind === 'branch-rule' && target !== undefined ? { target } : {}, [expr]);
}

/** The simple form of a rule, or null ("my own formula"). */
export function readPathRule(el: XmlElement): PathRule | null {
  const kind: PathKind | null = isQ(el, 'branch-rule')
    ? 'branch-rule'
    : isQ(el, 'pre-condition')
      ? 'pre-condition'
      : null;
  if (!kind) return null;
  const parts = kids(el);
  if (parts.length !== 1) return null;
  const expr = parts[0] as XmlElement;
  const op = PATH_OPS.find((o) => isQ(expr, o));
  if (!op) return null;
  const [a, b, ...rest] = kids(expr);
  if (!a || !b || rest.length > 0 || !isQ(a, 'variable') || !isQ(b, 'base-value')) return null;
  const outcome = a.attributes['identifier'];
  const bt = b.attributes['base-type'];
  const raw = b.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();
  const value = Number(raw);
  if (!outcome || (bt !== 'float' && bt !== 'integer') || raw === '' || Number.isNaN(value))
    return null;
  const target = el.attributes['target'];
  if (kind === 'pre-condition') return { kind, outcome, op, value };
  return { kind, outcome, op, value, ...(target !== undefined ? { target } : {}) };
}

const OWNERS = ['test-part', 'assessment-section', 'assessment-item-ref'];

export function findOwner(test: XmlElement, ownerId: string): XmlElement | null {
  return (
    allElements(test).find(
      (e) => OWNERS.some((n) => isQ(e, n)) && e.attributes['identifier'] === ownerId,
    ) ?? null
  );
}

const isRule = (n: XmlNode): n is XmlElement => isQ(n, 'branch-rule') || isQ(n, 'pre-condition');

/**
 * Sets, replaces (`index` < number of rules) or appends (`index` >= number of rules) a path rule
 * of the owner, at its XSD place (before the other children; pre-conditions before branch rules).
 * `index` counts the owner's pre-conditions and branch rules together, in document order.
 * Replacing a rule of the same kind keeps its place. Unused section scores are pruned afterwards. A rule that reads a section
 * score that is not there yet gets it made.
 */
export function setPathRule(
  test: XmlElement,
  ownerId: string,
  index: number,
  rule: PathRule | null,
): XmlElement {
  let next = clone(test);
  const owner = findOwner(next, ownerId);
  if (!owner) return test;
  const rules = owner.children.filter(isRule);
  const old = rules[index];
  let replaced = false;
  if (old && rule && isQ(old, rule.kind)) {
    // Same kind: replace in place; the order of rules matters (the first true branch rule wins, info§7.4).
    const at = owner.children.indexOf(old);
    owner.children[at] = buildPathRule(rule.kind, rule, rule.target);
    replaced = true;
  } else if (old) owner.children = owner.children.filter((c) => c !== old);
  if (rule) {
    const fresh = buildPathRule(rule.kind, rule, rule.target);
    const lastOf = (pred: (e: XmlElement) => boolean): number => {
      let at = -1;
      owner.children.forEach((c, i) => {
        if (c.kind === 'element' && pred(c)) at = i;
      });
      return at;
    };
    const at =
      rule.kind === 'pre-condition'
        ? lastOf((e) => isQ(e, 'pre-condition')) + 1
        : Math.max(lastOf(isRule), -1) + 1;
    if (!replaced) owner.children.splice(at, 0, fresh);
    const section = sectionOfScoreOutcome(next, rule.outcome);
    if (section !== null && !findSectionScores(next).some((s) => s.outcome === rule.outcome)) {
      next = ensureSectionScore(next, section).test;
    }
  }
  return pruneSectionScores(next);
}

// ---- jumps ---------------------------------------------------------------------------------------

interface Entry {
  readonly el: XmlElement;
  readonly kind: 'part' | 'section' | 'item';
  readonly id: string;
  readonly parent: number;
  /** Index after the last entry of this subtree. */
  end: number;
}

/** Document order of the sections and item refs of a test, flat. */
function flatten(test: XmlElement): Entry[] {
  const out: Entry[] = [];
  const visit = (e: XmlElement, parent: number): void => {
    for (const c of kids(e)) {
      const kind = isQ(c, 'test-part')
        ? 'part'
        : isQ(c, 'assessment-section')
          ? 'section'
          : isQ(c, 'assessment-item-ref') || isQ(c, 'assessment-section-ref')
            ? 'item'
            : null;
      if (!kind) continue;
      const entry: Entry = { el: c, kind, id: c.attributes['identifier'] ?? '', parent, end: 0 };
      out.push(entry);
      const here = out.length - 1;
      visit(c, here);
      entry.end = out.length;
    }
  };
  visit(test, -1);
  return out;
}

const EXITS = ['EXIT_SECTION', 'EXIT_TESTPART', 'EXIT_TEST'] as const;

function partOf(flat: Entry[], i: number): number {
  let p = i;
  while (flat[p] && flat[p]?.kind !== 'part') p = flat[p]?.parent ?? -1;
  return p;
}

/**
 * Where a rule of the owner can jump to: identifiers that come later in the same test part (later
 * test parts for a part), plus the `EXIT_*` targets. `EXIT_SECTION` is not offered on a section
 * that stands directly in the part (TEST-02).
 */
export function jumpTargets(test: XmlElement, ownerId: string): string[] {
  const flat = flatten(test);
  const at = flat.findIndex((e) => e.id === ownerId);
  const owner = flat[at];
  if (!owner) return [];
  const targets: string[] = [];
  if (owner.kind === 'part') {
    for (const e of flat.slice(owner.end)) if (e.kind === 'part') targets.push(e.id);
    return [...targets, 'EXIT_TESTPART', 'EXIT_TEST'];
  }
  const part = flat[partOf(flat, at)];
  const stop = part ? part.end : flat.length;
  for (const e of flat.slice(owner.end, stop)) targets.push(e.id);
  const directInPart = owner.kind === 'section' && flat[owner.parent]?.kind === 'part';
  return [...targets, ...EXITS.filter((x) => !(x === 'EXIT_SECTION' && directInPart))];
}

/**
 * What a jump skips, statically: the sections that lie wholly between the owner and the target
 * and every item ref between them, within the same part. For a part owner the skipped parts are
 * in `parts` (with their sections and items). `EXIT_SECTION` skips the rest of the enclosing
 * section, `EXIT_TESTPART` the rest of the part, `EXIT_TEST` also all later parts (in `parts`, with
 * their sections and items).
 */
export function jumpSkips(
  test: XmlElement,
  ownerId: string,
  target: string,
): { sections: string[]; items: string[]; parts: string[] } {
  const flat = flatten(test);
  const range = skipRange(flat, ownerId, target);
  const out = { sections: [] as string[], items: [] as string[], parts: [] as string[] };
  if (!range) return out;
  const [from, to] = range;
  flat.slice(from, to).forEach((e) => {
    // A section that holds the target (or ends after the range) is only partly skipped.
    if (isQ(e.el, 'assessment-section-ref')) out.sections.push(e.id);
    else if (e.kind === 'item') out.items.push(e.id);
    else if (e.end <= to) (e.kind === 'part' ? out.parts : out.sections).push(e.id);
  });
  return out;
}

/** The entries a jump passes over: from after the owner up to the target (`null`: no such jump). */
function skipRange(flat: Entry[], ownerId: string, target: string): [number, number] | null {
  const at = flat.findIndex((e) => e.id === ownerId);
  const owner = flat[at];
  if (!owner) return null;
  const from = owner.end;
  if (target === 'EXIT_SECTION') {
    let s = owner.parent;
    while (flat[s] && flat[s]?.kind === 'item') s = flat[s]?.parent ?? -1;
    return [from, flat[s]?.end ?? from];
  }
  if (target === 'EXIT_TEST') return [from, flat.length];
  if (target === 'EXIT_TESTPART') {
    const part = flat[partOf(flat, at)];
    return [from, owner.kind === 'part' ? owner.end : (part?.end ?? from)];
  }
  const t = flat.findIndex((e, i) => e.id === target && i >= owner.end);
  return t < 0 ? null : [from, t];
}

/** One thing a jump skips: a whole part or section with its items, or one item on its own. */
export interface SkippedGroup {
  readonly id: string;
  readonly kind: 'part' | 'section' | 'sectionRef' | 'item';
  /** The item refs inside a part or a section; `null` for an item and for a section file. */
  readonly items: number | null;
}

/**
 * What a jump skips, as the author sees it in the outline, in document order: each part or section
 * that is skipped as a whole, once, with the number of item refs in it (also those in its
 * subsections), and each item that is skipped while its section is not (the section holds the
 * owner or the target). So an item is counted with the section it is in, never with another one.
 */
export function jumpSkipGroups(test: XmlElement, ownerId: string, target: string): SkippedGroup[] {
  const flat = flatten(test);
  const range = skipRange(flat, ownerId, target);
  if (!range) return [];
  const [from, to] = range;
  const out: SkippedGroup[] = [];
  for (let i = from; i < to;) {
    const e = flat[i];
    if (!e) break;
    if (isQ(e.el, 'assessment-section-ref')) {
      out.push({ id: e.id, kind: 'sectionRef', items: null });
      i += 1;
    } else if (e.kind === 'item') {
      out.push({ id: e.id, kind: 'item', items: null });
      i += 1;
    } else if (e.end <= to) {
      const inside = flat
        .slice(i + 1, e.end)
        .filter((x) => x.kind === 'item' && !isQ(x.el, 'assessment-section-ref'));
      out.push({ id: e.id, kind: e.kind, items: inside.length });
      i = e.end;
    } else {
      // Partly skipped (it holds the target): its skipped content stands on its own.
      i += 1;
    }
  }
  return out;
}

// ---- a score that cannot be reached ----------------------------------------------------------

export interface UnreachableScore {
  readonly section: string;
  readonly title: string;
  /** The most points the section can have earned at the rule. */
  readonly max: number;
}

/**
 * Whether a rule on a section score can never be true (walkthrough 2026-12-19, H9). `owner` is the
 * element the rule sits on: a branch rule is read after the owner is finished, a pre-condition
 * before it starts. `maxOf(href)` is the highest score of an item file. Silent (`null`) when the
 * outcome is not a section score, an item has no known maximum, or a weight or a section file is
 * involved. `lt` and `lte` are not judged.
 */
export function unreachableScore(
  test: XmlElement,
  owner: XmlElement,
  kind: PathKind,
  rule: { readonly outcome: string; readonly op: PathOp; readonly value: number },
  maxOf: (href: string) => number | undefined,
): UnreachableScore | null {
  if (rule.op === 'lt' || rule.op === 'lte') return null;
  const sectionId = sectionOfScoreOutcome(test, rule.outcome);
  if (sectionId === null) return null;
  const flat = [test, ...allElements(test)];
  const section = flat.find(
    (e) => isQ(e, 'assessment-section') && e.attributes['identifier'] === sectionId,
  );
  if (!section) return null;
  const within = (root: XmlElement): XmlElement[] => [root, ...allElements(root)];
  const inside = within(section);
  if (inside.some((e) => isQ(e, 'weight') || isQ(e, 'assessment-section-ref'))) return null;
  const ownerAt = flat.indexOf(owner);
  if (ownerAt < 0) return null;
  const ownerEnd = ownerAt + within(owner).length - 1;
  const reached = inside.filter((e) => {
    if (!isQ(e, 'assessment-item-ref')) return false;
    const at = flat.indexOf(e);
    return kind === 'branch-rule' ? at <= ownerEnd : at < ownerAt;
  });
  const maxima: number[] = [];
  for (const ref of reached) {
    const m = maxOf(ref.attributes['href'] ?? '');
    if (m === undefined) return null;
    maxima.push(m);
  }
  const selectEl = kids(section, 'qti-selection')[0];
  const select = Number(selectEl?.attributes['select']);
  const count = Number.isFinite(select) && select >= 0 ? select : Infinity;
  const max = maxima
    .sort((a, b) => b - a)
    .slice(0, count)
    .reduce((a, b) => a + b, 0);
  const never = rule.op === 'gt' ? max <= rule.value : rule.value >= 0 && max < rule.value;
  return never
    ? { section: sectionId, title: section.attributes['title'] ?? sectionId, max }
    : null;
}
