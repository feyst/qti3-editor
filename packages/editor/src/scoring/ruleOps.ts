import type { Expr } from './expr';
import type { Branch, Rule } from './ruleTypes';
import { newUid } from './uid';

/**
 * Pure rule-editing operations of the Rules tab (scoring.md sections 5 and 12), ported from the
 * prototype's rules.js without any DOM. Every operation is immutable: the input rules are never
 * touched; rules and branches on the changed path are copied, expressions are shared.
 */

/** Text lookup with `{name}` parameters; same shape as the i18n `tr` (defined locally on purpose). */
type Tr = (key: string, params?: Record<string, string | number>) => string;
type Params = Record<string, string | number>;

export interface Notice {
  key: string;
  params?: Params;
}

export interface OpResult {
  rules: Rule[];
  /** Uids to select afterwards (rows: a branch uid for an If/Otherwise row, else the rule uid). */
  select: string[];
  notice?: Notice;
  /** Where the focus goes: the formula bar (a draft to fill in) or the row itself. */
  focus?: 'formula' | 'row';
  /** Branch/group uids that must be expanded to show the result. */
  expand?: string[];
}

/** The operation is not allowed; `error` is a `scoring.notice.*` key to show. */
export interface OpError {
  error: string;
  params?: Params;
}

export type OpOutcome = OpResult | OpError;

export const isOpError = (o: OpOutcome | null): o is OpError => o !== null && 'error' in o;

/** `constraint` is for template processing only (`qti-template-constraint`). */
export type InsertKind =
  'if' | 'else-if' | 'else' | 'set' | 'lookup' | 'exit' | 'frag' | 'constraint';
export type MoveDir = 'up' | 'down' | 'in' | 'out';

// ---- locating -------------------------------------------------------------------------------------------------

export interface Parent {
  rule: Rule;
  branch?: Branch;
  list: Rule[];
  i: number;
}

export interface Location {
  list: Rule[];
  i: number;
  rule: Rule;
  /** Set when `u` is a branch row of an If; `j` is its index in `rule.br`. */
  branch?: Branch;
  j?: number;
  parent: Parent | null;
}

/** Find a rule or branch by uid. */
export function findByUid(rules: Rule[], u: string, parent: Parent | null = null): Location | null {
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    if (!r) continue;
    if (r.u === u) return { list: rules, i, rule: r, parent };
    if (r.t === 'cond') {
      for (let j = 0; j < r.br.length; j++) {
        const b = r.br[j];
        if (!b) continue;
        if (b.u === u) return { list: rules, i, rule: r, branch: b, j, parent };
        const f = findByUid(b.rules, u, { rule: r, branch: b, list: rules, i });
        if (f) return f;
      }
    } else if (r.t === 'frag') {
      const f = findByUid(r.rules, u, { rule: r, list: rules, i });
      if (f) return f;
    }
  }
  return null;
}

function cloneRule(r: Rule): Rule {
  if (r.t === 'cond') return { ...r, br: r.br.map((b) => ({ ...b, rules: cloneRules(b.rules) })) };
  if (r.t === 'frag') return { ...r, rules: cloneRules(r.rules) };
  return { ...r };
}
/** Copy of the rule tree (rules and branches); expressions are shared, never mutated. */
export function cloneRules(rules: Rule[]): Rule[] {
  return rules.map(cloneRule);
}

const isDraftish = (t: { draft?: string; draftNew?: boolean }): boolean =>
  t.draft !== undefined || !!t.draftNew;

export function countDrafts(rules: Rule[]): number {
  let n = 0;
  for (const r of rules) {
    if (r.t === 'cond') {
      for (const b of r.br) n += (isDraftish(b) ? 1 : 0) + countDrafts(b.rules);
    } else if (r.t === 'frag') n += countDrafts(r.rules);
    else if (r.t === 'set' || r.t === 'lookup') n += isDraftish(r) ? 1 : 0;
  }
  return n;
}

// ---- rows (treegrid) ---------------------------------------------------------------------------------------------

export interface Row {
  /** Uid of the row: the branch uid for an If/Otherwise row, else the rule uid. */
  u: string;
  kind: 'rule' | 'branch';
  rule: Rule;
  branch?: Branch;
  /** aria-level, from 1. */
  level: number;
  /** Continues over hidden rows (like Excel). */
  rowNumber: number;
  /** Uid of the enclosing branch/group row, or null at the top. */
  parent: string | null;
  /** Branch rows and groups can be opened (even when empty). */
  hasChildren: boolean;
  /** Meaningful only when hasChildren. */
  expanded: boolean;
  /** Number of rules directly inside (for "3 rules hidden"); 0 when not a container. */
  childCount: number;
  /** aria-setsize / aria-posinset among the rows with the same parent. */
  setSize: number;
  posInSet: number;
}

/** The flat rows that are visible given the collapsed uids. Row numbers continue over hidden rows. */
export function visibleRows(rules: Rule[], collapsed: ReadonlySet<string> = new Set()): Row[] {
  const rows: Row[] = [];
  let no = 0;
  const walk = (list: Rule[], level: number, visible: boolean, parent: string | null): void => {
    const setSize = list.reduce((a, r) => a + (r.t === 'cond' ? r.br.length : 1), 0);
    let pos = 0;
    for (const r of list) {
      if (r.t === 'cond') {
        for (const b of r.br) {
          no++;
          pos++;
          const expanded = !collapsed.has(b.u);
          if (visible) {
            rows.push({
              u: b.u,
              kind: 'branch',
              rule: r,
              branch: b,
              level,
              rowNumber: no,
              parent,
              hasChildren: true,
              expanded,
              childCount: b.rules.length,
              setSize,
              posInSet: pos,
            });
          }
          walk(b.rules, level + 1, visible && expanded, b.u);
        }
      } else {
        no++;
        pos++;
        const isFrag = r.t === 'frag';
        const expanded = !collapsed.has(r.u);
        if (visible) {
          rows.push({
            u: r.u,
            kind: 'rule',
            rule: r,
            level,
            rowNumber: no,
            parent,
            hasChildren: isFrag,
            expanded,
            childCount: r.t === 'frag' ? r.rules.length : 0,
            setSize,
            posInSet: pos,
          });
        }
        if (r.t === 'frag') walk(r.rules, level + 1, visible && expanded, r.u);
      }
    }
  };
  walk(rules, 1, true, null);
  return rows;
}

// ---- insert ----------------------------------------------------------------------------------------------------

/** The rule is `u` or has it somewhere inside. */
function holds(rule: Rule, u: string): boolean {
  if (rule.u === u) return true;
  if (rule.t === 'cond') return rule.br.some((b) => b.u === u || b.rules.some((x) => holds(x, u)));
  return rule.t === 'frag' && rule.rules.some((x) => holds(x, u));
}

export interface InsertOptions {
  /** Outcome a new Set rule starts with (the first outcome not scored outside the editor); default SCORE. */
  setId?: string;
  /** Outcome a new Look up rule starts with (the first with a lookup table); default = setId. */
  lookupId?: string;
  /** Template processing: a new Set rule sets the correct answer or the starting value of `setId`. */
  setTo?: 'correct' | 'default';
}

/**
 * Insert a rule of `kind` after the selected row (scoring.md section 5, "Toevoegen"): on an If/Otherwise
 * row or a group the rule goes at the end inside it. Otherwise-if goes before an existing Otherwise;
 * Otherwise only once per If. A new If, Otherwise-if, Set or Look up is a draft (`draftNew`).
 */
export function insertRule(
  rules: Rule[],
  sel: string | null,
  kind: InsertKind,
  opts: InsertOptions = {},
): OpOutcome {
  const out = cloneRules(rules);
  const loc = sel ? findByUid(out, sel) : null;
  const setId = opts.setId ?? 'SCORE';

  if (kind === 'else-if' || kind === 'else') {
    const cond = loc ? (loc.branch ? loc.rule : loc.parent?.branch ? loc.parent.rule : null) : null;
    if (!cond || cond.t !== 'cond') return { error: 'scoring.notice.selectIf' };
    if (kind === 'else' && cond.br.some((b) => b.t === 'else'))
      return { error: 'scoring.notice.hasElse' };
    const nb: Branch = { u: newUid(), t: kind, x: null, rules: [] };
    if (kind === 'else-if') nb.draftNew = true;
    const ei = cond.br.findIndex((b) => b.t === 'else');
    if (kind === 'else-if' && ei >= 0) cond.br.splice(ei, 0, nb);
    else cond.br.push(nb);
    return {
      rules: out,
      select: [nb.u],
      notice: { key: kind === 'else' ? 'scoring.notice.added' : 'scoring.notice.addedDraft' },
      focus: kind === 'else' ? 'row' : 'formula',
    };
  }

  let r: Rule;
  let select: string;
  switch (kind) {
    case 'if': {
      const b: Branch = { u: newUid(), t: 'if', x: null, rules: [], draftNew: true };
      r = { u: newUid(), t: 'cond', br: [b] };
      select = b.u;
      break;
    }
    case 'set':
      r = {
        u: newUid(),
        t: 'set',
        id: setId,
        x: null,
        draftNew: true,
        ...(opts.setTo ? { to: opts.setTo } : {}),
      };
      select = r.u;
      break;
    case 'constraint':
      r = { u: newUid(), t: 'constraint', x: null, draftNew: true };
      select = r.u;
      break;
    case 'lookup':
      r = { u: newUid(), t: 'lookup', id: opts.lookupId ?? setId, x: null, draftNew: true };
      select = r.u;
      break;
    case 'exit':
      r = { u: newUid(), t: 'exit' };
      select = r.u;
      break;
    default:
      r = { u: newUid(), t: 'frag', rules: [] };
      select = r.u;
  }

  const expand: string[] = [];
  // A Draw again rule stands only directly in the template processing (info 5.150: "It may not
  // be used as a child of any other element"); from inside an If it goes right after that If.
  const lifted =
    kind === 'constraint' && !!loc && (loc.branch !== undefined || !out.includes(loc.rule));
  const top = lifted ? out.findIndex((x) => holds(x, loc.rule.u)) : -1;
  if (lifted) out.splice(top + 1, 0, r);
  else if (!loc) out.push(r);
  else if (loc.branch) {
    loc.branch.rules.push(r);
    expand.push(loc.branch.u);
  } else if (loc.rule.t === 'frag') {
    loc.rule.rules.push(r);
    expand.push(loc.rule.u);
  } else loc.list.splice(loc.i + 1, 0, r);

  const draft = kind === 'if' || kind === 'set' || kind === 'lookup' || kind === 'constraint';
  const res: OpResult = {
    rules: out,
    select: [select],
    notice: {
      key: lifted
        ? 'scoring.notice.constraintTop'
        : draft
          ? 'scoring.notice.addedDraft'
          : 'scoring.notice.added',
    },
    focus: draft ? 'formula' : 'row',
  };
  if (expand.length) res.expand = expand;
  return res;
}

// ---- delete --------------------------------------------------------------------------------------------------

/**
 * Delete the selected rows. An Otherwise(-if) row removes only that part; an If row removes the whole If
 * with all its parts; other rows remove the rule. Afterwards the row at the same position is selected.
 */
export function deleteRows(
  rules: Rule[],
  sel: string[],
  collapsed: ReadonlySet<string> = new Set(),
): OpOutcome {
  if (!sel.length) return { error: 'scoring.notice.selectRule' };
  const before = visibleRows(rules, collapsed);
  const idx = Math.min(...sel.map((u) => before.findIndex((r) => r.u === u)).filter((i) => i >= 0));
  const out = cloneRules(rules);
  let n = 0;
  let key = '';
  let params: Params | undefined;
  for (const u of sel) {
    const loc = findByUid(out, u);
    if (!loc) continue; // already gone with its parent
    n++;
    if (loc.branch && loc.branch.t !== 'if') {
      if (loc.rule.t === 'cond') loc.rule.br.splice(loc.j ?? 0, 1);
      key = 'scoring.notice.deleted.' + loc.branch.t;
    } else {
      loc.list.splice(loc.i, 1);
      if (loc.branch && loc.rule.t === 'cond') {
        key = 'scoring.notice.deleted.cond';
        params = { n: loc.rule.br.length };
      } else key = 'scoring.notice.deleted.' + loc.rule.t;
    }
  }
  if (!n) return { error: 'scoring.notice.selectRule' };
  const notice: Notice =
    n > 1
      ? { key: 'scoring.notice.deleted.many', params: { n } }
      : params
        ? { key, params }
        : { key };
  const rest = visibleRows(out, collapsed);
  const next = rest[Math.min(Number.isFinite(idx) ? idx : 0, rest.length - 1)];
  return { rules: out, select: next ? [next.u] : [], notice, focus: 'row' };
}

// ---- move, indent, outdent ------------------------------------------------------------------------------------

/**
 * Move a row (scoring.md section 5): up/down within its list (Otherwise-if parts among each other, the
 * If row moves the whole If); `in` = Alt+Shift+Right (into the last part of the If or the group just
 * above); `out` = Alt+Shift+Left (directly after the parent). Never crosses levels except in/out.
 */
export function moveRule(rules: Rule[], u: string, dir: MoveDir): OpOutcome {
  const out = cloneRules(rules);
  const loc = findByUid(out, u);
  if (!loc) return { error: 'scoring.notice.selectRule' };
  const { list, i, rule } = loc;

  if (loc.branch && loc.branch.t !== 'if') {
    if (dir === 'in' || dir === 'out') return { error: 'scoring.notice.useIfRow' };
    if (rule.t !== 'cond') return { error: 'scoring.notice.selectRule' };
    const j = loc.j ?? 0;
    const k = dir === 'up' ? j - 1 : j + 1;
    const target = rule.br[k];
    if (loc.branch.t === 'else' || k < 1 || !target || target.t === 'else')
      return { error: 'scoring.notice.branchCannotMove' };
    const a = rule.br[j];
    if (!a) return { error: 'scoring.notice.branchCannotMove' };
    rule.br[j] = target;
    rule.br[k] = a;
    return {
      rules: out,
      select: [u],
      notice: { key: dir === 'up' ? 'scoring.notice.movedUp' : 'scoring.notice.movedDown' },
      focus: 'row',
    };
  }

  if (dir === 'up' || dir === 'down') {
    const k = dir === 'up' ? i - 1 : i + 1;
    const other = list[k];
    if (!other) return { error: dir === 'up' ? 'scoring.notice.atTop' : 'scoring.notice.atBottom' };
    list[k] = rule;
    list[i] = other;
    return {
      rules: out,
      select: [u],
      notice: { key: dir === 'up' ? 'scoring.notice.movedUp' : 'scoring.notice.movedDown' },
      focus: 'row',
    };
  }

  if (dir === 'in') {
    if (rule.t === 'constraint') return { error: 'scoring.notice.constraintStays' };
    const prev = list[i - 1];
    if (!prev || (prev.t !== 'cond' && prev.t !== 'frag'))
      return { error: 'scoring.notice.noIntoTarget' };
    const target = prev.t === 'cond' ? prev.br[prev.br.length - 1] : prev;
    if (!target) return { error: 'scoring.notice.noIntoTarget' };
    list.splice(i, 1);
    target.rules.push(rule);
    return {
      rules: out,
      select: [u],
      expand: [target.u],
      focus: 'row',
      notice: {
        key: prev.t === 'cond' ? 'scoring.notice.movedIntoIf' : 'scoring.notice.movedIntoGroup',
      },
    };
  }

  const p = loc.parent;
  if (!p) return { error: 'scoring.notice.atOuter' };
  list.splice(i, 1);
  p.list.splice(p.i + 1, 0, rule);
  return { rules: out, select: [u], notice: { key: 'scoring.notice.movedOut' }, focus: 'row' };
}

// ---- wrap (Ctrl+Shift+I) ----------------------------------------------------------------------------------------

/**
 * Put the selected rules under Otherwise of a new If ("Put in If ... otherwise"). They must be in the
 * same list; they end up together at the position of the first. Focus goes to the new condition.
 */
export function wrapInIf(rules: Rule[], sel: string[]): OpOutcome {
  const out = cloneRules(rules);
  const locs = [...new Set(sel)]
    .map((u) => findByUid(out, u))
    .filter((l): l is Location => l !== null);
  const first = locs[0];
  if (!first) return { error: 'scoring.notice.selectRule' };
  if (locs.some((l) => l.list !== first.list)) return { error: 'scoring.notice.sameLevel' };
  const idx = [...new Set(locs.map((l) => l.i))].sort((a, b) => a - b);
  const list = first.list;
  const moved = idx.map((i) => list[i]).filter((r): r is Rule => r !== undefined);
  for (let k = idx.length - 1; k >= 0; k--) list.splice(idx[k] as number, 1);
  const ifBranch: Branch = { u: newUid(), t: 'if', x: null, rules: [], draftNew: true };
  const cond: Rule = {
    u: newUid(),
    t: 'cond',
    br: [ifBranch, { u: newUid(), t: 'else', x: null, rules: moved }],
  };
  list.splice(idx[0] as number, 0, cond);
  return {
    rules: out,
    select: [ifBranch.u],
    focus: 'formula',
    notice:
      moved.length === 1
        ? { key: 'scoring.notice.wrapped' }
        : { key: 'scoring.notice.wrappedMany', params: { n: moved.length } },
  };
}

// ---- group label --------------------------------------------------------------------------------------------------

/** Rename a group of rules; an empty label removes the name. */
export function renameGroup(rules: Rule[], u: string, label: string): OpOutcome {
  const out = cloneRules(rules);
  const loc = findByUid(out, u);
  if (!loc || loc.branch || loc.rule.t !== 'frag') return { error: 'scoring.notice.notAGroup' };
  const t = label.trim();
  if (t) loc.rule.label = t;
  else delete loc.rule.label;
  return { rules: out, select: [u], notice: { key: 'scoring.notice.renamed' }, focus: 'row' };
}

// ---- make a step of the longest part ---------------------------------------------------------------------------

export const LONG_CONDITION = 90;

/** What the caller must add to the declarations for a `STEP_n` made by `splitCondition`. */
export interface StepDeclaration {
  kind: 'outcome';
  identifier: string;
  baseType: 'boolean';
  cardinality: 'single';
  view: 'author';
}

export interface SplitResult extends OpResult {
  declaration: StepDeclaration;
}

const isAndOr = (x: Expr | null): x is Expr =>
  !!x && (x.q === 'and' || x.q === 'or') && x.k.length > 1;

/** A condition with and/or of at least 2 parts whose printed form is longer than 90 characters. */
export function isLongCondition(x: Expr | null, print: (x: Expr) => string): boolean {
  return isAndOr(x) && print(x).length > LONG_CONDITION;
}

/**
 * "Make a step of the longest part" (scoring.md section 12 item 5): the longest operand of the condition
 * of branch `u` becomes a new boolean outcome STEP_n (view author), set by a new Set rule directly before
 * the If; the condition refers to the step. `usedIds` are all identifiers already in the item.
 */
export function splitCondition(
  rules: Rule[],
  u: string,
  print: (x: Expr) => string,
  usedIds: readonly string[],
): SplitResult | OpError {
  const out = cloneRules(rules);
  const loc = findByUid(out, u);
  const b = loc?.branch;
  if (!loc || !b || !isLongCondition(b.x, print) || !b.x)
    return { error: 'scoring.notice.notLong' };
  const x = b.x;
  let best = 0;
  x.k.forEach((c, i) => {
    if (print(c).length > print(x.k[best] as Expr).length) best = i;
  });
  let n = 1;
  while (usedIds.includes(`STEP_${String(n)}`)) n++;
  const id = `STEP_${String(n)}`;
  const part = x.k[best] as Expr;
  b.x = {
    ...x,
    k: x.k.map((c, i) => (i === best ? { q: 'variable', a: { identifier: id }, k: [] } : c)),
  };
  const setRule: Rule = { u: newUid(), t: 'set', id, x: part };
  loc.list.splice(loc.i, 0, setRule);
  return {
    rules: out,
    select: [setRule.u],
    focus: 'row',
    notice: { key: 'scoring.notice.stepMade', params: { id } },
    declaration: {
      kind: 'outcome',
      identifier: id,
      baseType: 'boolean',
      cardinality: 'single',
      view: 'author',
    },
  };
}

// ---- deviation from the standard form ----------------------------------------------------------------------------

export interface Deviation {
  /** Index in the top-level rules (the length of `rules` for a missing rule). */
  index: number;
  /** Row uid of the deviating rule (first branch of an If); null when a rule is missing. */
  u: string | null;
  /** Row number as shown in the grid; null when a rule is missing. */
  rowNumber: number | null;
  reason: 'differs' | 'extra' | 'missing';
}

function normalizeExpr(x: Expr | null): unknown {
  if (!x) return null;
  const o: Record<string, unknown> = { q: x.q, a: x.a, k: x.k.map(normalizeExpr) };
  if (x.text !== undefined) o.text = x.text;
  if (x.raw) o.raw = x.raw;
  return o;
}
function normalizeRule(r: Rule): unknown {
  switch (r.t) {
    case 'cond':
      return {
        t: r.t,
        br: r.br.map((b) => ({ t: b.t, x: normalizeExpr(b.x), rules: b.rules.map(normalizeRule) })),
      };
    case 'set':
    case 'lookup':
      return { t: r.t, id: r.id, x: normalizeExpr(r.x) };
    case 'exit':
      return { t: r.t };
    case 'frag':
      return { t: r.t, label: r.label ?? null, rules: r.rules.map(normalizeRule) };
    case 'include':
      return { t: r.t, href: r.href };
  }
}
const sameRule = (a: Rule, b: Rule): boolean =>
  JSON.stringify(normalizeRule(a)) === JSON.stringify(normalizeRule(b));

/**
 * Which row keeps the rules from being the standard scoring (scoring.md section 2 item 4): the first
 * top-level rule that differs from `standardRules` (structural comparison; uids, spans and draft flags
 * are ignored). Null when the rules equal the standard form.
 */
export function deviation(rules: Rule[], standardRules: Rule[]): Deviation | null {
  const rows = visibleRows(rules);
  const rowOf = (r: Rule): Row | undefined =>
    rows.find((x) => x.u === (r.t === 'cond' ? r.br[0]?.u : r.u));
  const n = Math.max(rules.length, standardRules.length);
  for (let i = 0; i < n; i++) {
    const r = rules[i];
    const s = standardRules[i];
    if (r && s && sameRule(r, s)) continue;
    if (!r) return { index: i, u: null, rowNumber: null, reason: 'missing' };
    const row = rowOf(r);
    return {
      index: i,
      u: row?.u ?? r.u,
      rowNumber: row?.rowNumber ?? null,
      reason: s ? 'differs' : 'extra',
    };
  }
  return null;
}

// ---- sentences ----------------------------------------------------------------------------------------------------

export type SayExpr = (x: Expr) => string;

function say(sayExpr: SayExpr, x: Expr | null, tr: Tr): string {
  if (!x) return tr('scoring.row.noExpr');
  try {
    return sayExpr(x);
  } catch {
    return tr('scoring.row.noExpr');
  }
}

/** The sentence of one row: "If question 1 is correct, then:" (scoring.md section 5). */
export function rowSentence(row: Row, sayExpr: SayExpr, tr: Tr): string {
  const b = row.branch;
  if (b) {
    if (b.t === 'else') return tr('scoring.row.else');
    return tr(b.t === 'if' ? 'scoring.row.if' : 'scoring.row.elseif', { x: say(sayExpr, b.x, tr) });
  }
  const r = row.rule;
  switch (r.t) {
    case 'set':
      return tr(
        r.to === 'correct'
          ? 'scoring.row.setCorrect'
          : r.to === 'default'
            ? 'scoring.row.setDefault'
            : 'scoring.row.set',
        { id: r.id, x: say(sayExpr, r.x, tr) },
      );
    case 'constraint':
      return tr('scoring.row.constraint', { x: say(sayExpr, r.x, tr) });
    case 'lookup':
      return tr('scoring.row.lookup', { id: r.id, x: say(sayExpr, r.x, tr) });
    case 'exit':
      return tr('scoring.row.exit');
    case 'frag':
      return r.label
        ? tr('scoring.row.groupNamed', { label: r.label, n: r.rules.length })
        : tr('scoring.row.group', { n: r.rules.length });
    case 'include':
      return tr('scoring.row.include', { f: r.href });
    case 'cond':
      return '';
  }
}

const isDraftRow = (row: Row): boolean => {
  const t = row.branch ?? row.rule;
  return (
    (t.t === 'if' ||
      t.t === 'else-if' ||
      t.t === 'set' ||
      t.t === 'lookup' ||
      t.t === 'constraint') &&
    isDraftish(t)
  );
};

/**
 * Accessible name of a row: "Row 1, level 1: If ..., then:" plus "3 rules hidden." for a collapsed row and
 * "Draft, not in the file." The caller appends problems and the example-student columns.
 */
export function rowName(row: Row, sayExpr: SayExpr, tr: Tr): string {
  const parts = [
    tr('scoring.row.name', {
      n: row.rowNumber,
      level: row.level,
      sentence: rowSentence(row, sayExpr, tr),
    }),
  ];
  if (row.hasChildren && !row.expanded) {
    parts.push(
      row.childCount === 1
        ? tr('scoring.row.hiddenOne')
        : tr('scoring.row.hiddenMany', { n: row.childCount }),
    );
  }
  if (isDraftRow(row)) parts.push(tr('scoring.row.draft'));
  return parts.join(' ');
}

export interface SummaryNode {
  /** Row uid (a synthetic `<uid>:empty` for the "nothing" placeholder). */
  u: string;
  text: string;
  children?: SummaryNode[];
}

/**
 * "In short": the rules as nested sentences (brackets come from `sayExpr`). An If becomes one node per part.
 * Always the same as the rows: Ctrl+Shift+R uses `ruleSentence`, which flattens one of these.
 */
export function summarize(rules: Rule[], sayExpr: SayExpr, tr: Tr): SummaryNode[] {
  const list = (u: string, rs: Rule[]): SummaryNode[] =>
    rs.length ? summarize(rs, sayExpr, tr) : [{ u: u + ':empty', text: tr('scoring.row.nothing') }];
  const out: SummaryNode[] = [];
  for (const r of rules) {
    switch (r.t) {
      case 'cond':
        for (const b of r.br) {
          const head = tr(
            b.t === 'if'
              ? 'scoring.row.sumIf'
              : b.t === 'else-if'
                ? 'scoring.row.sumElseIf'
                : 'scoring.row.sumElse',
          );
          out.push({
            u: b.u,
            text: b.t === 'else' ? `${head}:` : `${head} ${say(sayExpr, b.x, tr)}:`,
            children: list(b.u, b.rules),
          });
        }
        break;
      case 'set':
        out.push({
          u: r.u,
          text: tr('scoring.row.becomes', { id: r.id, x: say(sayExpr, r.x, tr) }),
        });
        break;
      case 'lookup':
        out.push({
          u: r.u,
          text: tr('scoring.row.lookedUp', { id: r.id, x: say(sayExpr, r.x, tr) }),
        });
        break;
      case 'exit':
        out.push({ u: r.u, text: tr('scoring.row.stop') });
        break;
      case 'frag':
        out.push({
          u: r.u,
          text: `${tr('scoring.row.groupSum')}${r.label ? ` “${r.label}”` : ''}:`,
          children: list(r.u, r.rules),
        });
        break;
      case 'include':
        out.push({ u: r.u, text: tr('scoring.row.include', { f: r.href }) });
        break;
    }
  }
  return out;
}

export function flattenSummary(nodes: SummaryNode[]): string {
  return nodes
    .map((n) => (n.children ? `${n.text} ${flattenSummary(n.children)}` : n.text))
    .join(' ');
}

/** One rule (with its children) as a single sentence with brackets: Ctrl+Shift+R. */
export function ruleSentence(rule: Rule, sayExpr: SayExpr, tr: Tr): string {
  return flattenSummary(summarize([rule], sayExpr, tr));
}
