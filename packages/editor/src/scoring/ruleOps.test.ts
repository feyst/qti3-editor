import { beforeEach, describe, expect, it } from 'vitest';
import type { Expr } from './expr';
import {
  deleteRows,
  deviation,
  findByUid,
  insertRule,
  isOpError,
  moveRule,
  renameGroup,
  rowName,
  ruleSentence,
  splitCondition,
  summarize,
  visibleRows,
  wrapInIf,
  type OpOutcome,
  type OpResult,
} from './ruleOps';
import { RULE_OPS_TEXTS } from './ruleOpsTexts';

type Tr = (key: string, params?: Record<string, string | number>) => string;
import type { Branch, Rule } from './ruleTypes';
import { resetUidForTests } from './uid';

const tr: Tr = (key, params) =>
  (RULE_OPS_TEXTS[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(params?.[k] ?? ''));
const sayExpr = (x: Expr): string => (x.q === 'variable' ? (x.a.identifier ?? '?') : x.q);
const V = (id: string): Expr => ({ q: 'variable', a: { identifier: id }, k: [] });
const num = (n: number): Expr => ({
  q: 'base-value',
  a: { 'base-type': 'float' },
  k: [],
  text: String(n),
});
const set = (u: string, id = 'SCORE', x: Expr | null = num(1)): Rule => ({ u, t: 'set', id, x });
const br = (
  u: string,
  t: Branch['t'],
  rules: Rule[] = [],
  x: Expr | null = t === 'else' ? null : V('c'),
): Branch => ({ u, t, x, rules });
const cond = (u: string, ...b: Branch[]): Rule => ({ u, t: 'cond', br: b });
const ok = (o: OpOutcome | null): OpResult => {
  if (!o || isOpError(o)) throw new Error('expected a result, got ' + JSON.stringify(o));
  return o;
};
const err = (o: OpOutcome | null): string => {
  if (!o || !isOpError(o)) throw new Error('expected an error');
  return o.error;
};
const frozen = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const uids = (rules: Rule[]): string[] => visibleRows(rules).map((r) => r.u);

beforeEach(resetUidForTests);

describe('insertRule (scoring.md section 5, Toevoegen)', () => {
  it('appends at the end without a selection and makes If, Set and Look up drafts', () => {
    const r1 = ok(insertRule([set('a')], null, 'set'));
    expect(r1.rules).toHaveLength(2);
    expect(r1.rules[1]).toMatchObject({ t: 'set', id: 'SCORE', draftNew: true });
    expect(r1.focus).toBe('formula');
    const r2 = ok(insertRule([], null, 'if'));
    const c = r2.rules[0] as Extract<Rule, { t: 'cond' }>;
    expect(c.br).toHaveLength(1);
    expect(c.br[0]).toMatchObject({ t: 'if', x: null, draftNew: true });
    expect(r2.select).toEqual([c.br[0]?.u]);
    const r3 = ok(insertRule([], null, 'lookup', { setId: 'SCORE', lookupId: 'GRADE' }));
    expect(r3.rules[0]).toMatchObject({ t: 'lookup', id: 'GRADE', draftNew: true });
  });

  it('Stop scoring and Group are no drafts and keep the focus on the row', () => {
    for (const kind of ['exit', 'frag'] as const) {
      const r = ok(insertRule([], null, kind));
      expect(r.rules[0]).not.toHaveProperty('draftNew');
      expect(r.focus).toBe('row');
    }
  });

  it('goes after a plain rule, but inside an If row (at the end) and inside a group', () => {
    const rules = [
      set('a'),
      cond('c', br('b1', 'if', [set('s1')])),
      { u: 'g', t: 'frag', rules: [] } as Rule,
    ];
    const afterSet = ok(insertRule(rules, 'a', 'exit'));
    expect(afterSet.rules.map((r) => r.u)[0]).toBe('a');
    expect(afterSet.rules[1]?.t).toBe('exit');
    const inIf = ok(insertRule(rules, 'b1', 'exit'));
    const c = inIf.rules[1] as Extract<Rule, { t: 'cond' }>;
    expect(c.br[0]?.rules.map((r) => r.t)).toEqual(['set', 'exit']);
    expect(inIf.expand).toEqual(['b1']);
    const inGroup = ok(insertRule(rules, 'g', 'set'));
    expect((inGroup.rules[2] as Extract<Rule, { t: 'frag' }>).rules).toHaveLength(1);
    expect(inGroup.expand).toEqual(['g']);
  });

  it('Otherwise if goes before an existing Otherwise, after other Otherwise-if parts', () => {
    const rules = [cond('c', br('i', 'if'), br('e1', 'else-if'), br('el', 'else'))];
    const r = ok(insertRule(rules, 'i', 'else-if'));
    const c = r.rules[0] as Extract<Rule, { t: 'cond' }>;
    expect(c.br.map((b) => b.t)).toEqual(['if', 'else-if', 'else-if', 'else']);
    expect(c.br[2]?.draftNew).toBe(true);
    expect(r.select).toEqual([c.br[2]?.u]);
  });

  it('Otherwise only once per If; goes after the Otherwise-if parts; works from a rule inside a part', () => {
    const rules = [cond('c', br('i', 'if', [set('s')]), br('e1', 'else-if'))];
    const r = ok(insertRule(rules, 's', 'else')); // Spec 5: from a rule inside the If
    const c = r.rules[0] as Extract<Rule, { t: 'cond' }>;
    expect(c.br.map((b) => b.t)).toEqual(['if', 'else-if', 'else']);
    expect(c.br[2]).not.toHaveProperty('draftNew');
    expect(err(insertRule(r.rules, 'i', 'else'))).toBe('scoring.notice.hasElse');
  });

  it('refuses Otherwise(-if) without an If selected', () => {
    expect(err(insertRule([set('a')], 'a', 'else'))).toBe('scoring.notice.selectIf');
    expect(err(insertRule([], null, 'else-if'))).toBe('scoring.notice.selectIf');
  });

  it('does not touch its input', () => {
    const rules = [cond('c', br('i', 'if', [set('s')]))];
    const snap = frozen(rules);
    insertRule(rules, 'i', 'set');
    insertRule(rules, 'i', 'else');
    expect(rules).toEqual(snap);
  });
});

describe('deleteRows (scoring.md section 5, Delete)', () => {
  const rules = (): Rule[] => [
    set('a'),
    cond('c', br('i', 'if', [set('s1')]), br('e1', 'else-if', [set('s2')]), br('el', 'else')),
    set('z'),
  ];

  it('deletes a plain rule and selects the row at the same position', () => {
    const r = ok(deleteRows(rules(), ['a']));
    expect(r.rules.map((x) => x.u)).toEqual(['c', 'z']);
    expect(r.select).toEqual(['i']);
    expect(r.notice?.key).toBe('scoring.notice.deleted.set');
  });

  it('deletes the whole If from the If row', () => {
    const r = ok(deleteRows(rules(), ['i']));
    expect(r.rules.map((x) => x.u)).toEqual(['a', 'z']);
    expect(r.notice).toEqual({ key: 'scoring.notice.deleted.cond', params: { n: 3 } });
    expect(r.select).toEqual(['z']);
  });

  it('deletes one Otherwise part only', () => {
    const r = ok(deleteRows(rules(), ['e1']));
    const c = r.rules[1] as Extract<Rule, { t: 'cond' }>;
    expect(c.br.map((b) => b.u)).toEqual(['i', 'el']);
    expect(r.notice?.key).toBe('scoring.notice.deleted.else-if');
    expect(ok(deleteRows(rules(), ['el'])).notice?.key).toBe('scoring.notice.deleted.else');
  });

  it('deletes several rules, also a child that disappears with its parent', () => {
    const r = ok(deleteRows(rules(), ['a', 'c', 's1']));
    expect(r.rules.map((x) => x.u)).toEqual(['z']);
    expect(r.notice).toEqual({ key: 'scoring.notice.deleted.many', params: { n: 2 } });
  });

  it('selects the previous row after deleting the last and nothing when empty', () => {
    const r = ok(deleteRows([set('a'), set('b')], ['b']));
    expect(r.select).toEqual(['a']);
    expect(ok(deleteRows([set('a')], ['a'])).select).toEqual([]);
  });

  it('refuses an empty selection and unknown uids; input untouched', () => {
    expect(err(deleteRows(rules(), []))).toBe('scoring.notice.selectRule');
    expect(err(deleteRows(rules(), ['nope']))).toBe('scoring.notice.selectRule');
    const input = rules();
    const snap = frozen(input);
    deleteRows(input, ['i', 'e1']);
    expect(input).toEqual(snap);
  });
});

describe('moveRule (scoring.md section 5, Alt+Shift+arrows)', () => {
  it('moves up and down inside the list and refuses at the edges', () => {
    const rules = [set('a'), set('b'), set('c')];
    expect(ok(moveRule(rules, 'b', 'up')).rules.map((r) => r.u)).toEqual(['b', 'a', 'c']);
    expect(ok(moveRule(rules, 'b', 'down')).rules.map((r) => r.u)).toEqual(['a', 'c', 'b']);
    expect(err(moveRule(rules, 'a', 'up'))).toBe('scoring.notice.atTop');
    expect(err(moveRule(rules, 'c', 'down'))).toBe('scoring.notice.atBottom');
  });

  it('does not cross levels with up/down: first rule in an If part stays', () => {
    const rules = [set('a'), cond('c', br('i', 'if', [set('s1'), set('s2')]))];
    expect(err(moveRule(rules, 's1', 'up'))).toBe('scoring.notice.atTop');
    expect(err(moveRule(rules, 's2', 'down'))).toBe('scoring.notice.atBottom');
  });

  it('the If row moves the whole If', () => {
    const rules = [set('a'), cond('c', br('i', 'if'), br('e', 'else'))];
    const r = ok(moveRule(rules, 'i', 'up'));
    expect(r.rules.map((x) => x.u)).toEqual(['c', 'a']);
    expect(r.select).toEqual(['i']);
  });

  it('moves Otherwise-if parts among each other, never the If or Otherwise', () => {
    const rules = [
      cond('c', br('i', 'if'), br('e1', 'else-if'), br('e2', 'else-if'), br('el', 'else')),
    ];
    const order = (r: OpResult): string[] =>
      (r.rules[0] as Extract<Rule, { t: 'cond' }>).br.map((b) => b.u);
    expect(order(ok(moveRule(rules, 'e2', 'up')))).toEqual(['i', 'e2', 'e1', 'el']);
    expect(order(ok(moveRule(rules, 'e1', 'down')))).toEqual(['i', 'e2', 'e1', 'el']);
    expect(err(moveRule(rules, 'e1', 'up'))).toBe('scoring.notice.branchCannotMove');
    expect(err(moveRule(rules, 'e2', 'down'))).toBe('scoring.notice.branchCannotMove');
    expect(err(moveRule(rules, 'el', 'up'))).toBe('scoring.notice.branchCannotMove');
    expect(err(moveRule(rules, 'e1', 'in'))).toBe('scoring.notice.useIfRow');
  });

  it('indents into the last part of the If above, or into a group above', () => {
    const rules = [
      cond('c', br('i', 'if'), br('el', 'else', [set('x')])),
      set('a'),
      { u: 'g', t: 'frag', rules: [] } as Rule,
      set('b'),
    ];
    const r = ok(moveRule(rules, 'a', 'in'));
    expect(r.rules.map((x) => x.u)).toEqual(['c', 'g', 'b']);
    expect(findByUid(r.rules, 'a')?.branch).toBeUndefined();
    expect(findByUid(r.rules, 'a')?.parent?.branch?.u).toBe('el');
    expect(r.expand).toEqual(['el']);
    const g = ok(moveRule(r.rules, 'b', 'in'));
    expect(findByUid(g.rules, 'b')?.parent?.rule.u).toBe('g');
  });

  it('refuses indent without an If or group just above', () => {
    expect(err(moveRule([set('a'), set('b')], 'b', 'in'))).toBe('scoring.notice.noIntoTarget');
    expect(err(moveRule([set('a')], 'a', 'in'))).toBe('scoring.notice.noIntoTarget');
  });

  it('outdents directly after the parent and refuses at the top level', () => {
    const rules = [cond('c', br('i', 'if', [set('s1'), set('s2')])), set('z')];
    const r = ok(moveRule(rules, 's1', 'out'));
    expect(r.rules.map((x) => x.u)).toEqual(['c', 's1', 'z']);
    expect((r.rules[0] as Extract<Rule, { t: 'cond' }>).br[0]?.rules.map((x) => x.u)).toEqual([
      's2',
    ]);
    expect(err(moveRule(rules, 'z', 'out'))).toBe('scoring.notice.atOuter');
  });

  it('indent then outdent is a round trip for the position (out lands after the If)', () => {
    const rules = [cond('c', br('i', 'if')), set('a')];
    const inn = ok(moveRule(rules, 'a', 'in'));
    expect(findByUid(inn.rules, 'a')?.parent?.branch?.u).toBe('i');
    const back = ok(moveRule(inn.rules, 'a', 'out'));
    expect(back.rules.map((x) => x.u)).toEqual(['c', 'a']);
    expect(back.rules).toEqual(rules);
  });

  it('input untouched', () => {
    const rules = [cond('c', br('i', 'if', [set('s')])), set('a')];
    const snap = frozen(rules);
    moveRule(rules, 'a', 'in');
    moveRule(rules, 's', 'out');
    moveRule(rules, 'a', 'up');
    expect(rules).toEqual(snap);
  });
});

describe('wrapInIf (scoring.md section 5, Ctrl+Shift+I)', () => {
  it('puts the selected rules under Otherwise of a new draft If and focuses the condition', () => {
    const rules = [set('a'), set('b'), set('c')];
    const r = ok(wrapInIf(rules, ['b']));
    expect(r.rules).toHaveLength(3);
    const c = r.rules[1] as Extract<Rule, { t: 'cond' }>;
    expect(c.br.map((b) => b.t)).toEqual(['if', 'else']);
    expect(c.br[0]).toMatchObject({ x: null, draftNew: true, rules: [] });
    expect(c.br[1]?.rules.map((x) => x.u)).toEqual(['b']);
    expect(r.select).toEqual([c.br[0]?.u]);
    expect(r.focus).toBe('formula');
    expect(r.notice?.key).toBe('scoring.notice.wrapped');
  });

  it('wraps several rules together at the position of the first, in order', () => {
    const r = ok(wrapInIf([set('a'), set('b'), set('c'), set('d')], ['d', 'b']));
    expect(r.rules.map((x) => x.t)).toEqual(['set', 'cond', 'set']);
    expect((r.rules[1] as Extract<Rule, { t: 'cond' }>).br[1]?.rules.map((x) => x.u)).toEqual([
      'b',
      'd',
    ]);
    expect(r.notice).toEqual({ key: 'scoring.notice.wrappedMany', params: { n: 2 } });
  });

  it('works inside a part and with an If row (the whole If is wrapped)', () => {
    const rules = [cond('c', br('i', 'if', [set('s1'), set('s2')]))];
    const inner = ok(wrapInIf(rules, ['s2']));
    expect(findByUid(inner.rules, 's2')?.parent?.branch?.t).toBe('else');
    const whole = ok(wrapInIf(rules, ['i']));
    expect(findByUid(whole.rules, 'c')?.parent?.branch?.t).toBe('else');
  });

  it('refuses rules on different levels and an empty selection', () => {
    const rules = [set('a'), cond('c', br('i', 'if', [set('s')]))];
    expect(err(wrapInIf(rules, ['a', 's']))).toBe('scoring.notice.sameLevel');
    expect(err(wrapInIf(rules, []))).toBe('scoring.notice.selectRule');
  });

  it('input untouched', () => {
    const rules = [set('a'), set('b')];
    const snap = frozen(rules);
    wrapInIf(rules, ['a']);
    expect(rules).toEqual(snap);
  });
});

describe('renameGroup (scoring.md section 12 item 3)', () => {
  const rules: Rule[] = [{ u: 'g', t: 'frag', rules: [], label: 'Old' }, set('a')];
  it('sets, trims and clears the label; input untouched', () => {
    const r = ok(renameGroup(rules, 'g', '  Bonus rules '));
    expect((r.rules[0] as Extract<Rule, { t: 'frag' }>).label).toBe('Bonus rules');
    const c = ok(renameGroup(rules, 'g', ' '));
    expect(c.rules[0]).not.toHaveProperty('label');
    expect((rules[0] as Extract<Rule, { t: 'frag' }>).label).toBe('Old');
  });
  it('refuses something that is not a group', () => {
    expect(err(renameGroup(rules, 'a', 'x'))).toBe('scoring.notice.notAGroup');
    expect(err(renameGroup(rules, 'nope', 'x'))).toBe('scoring.notice.notAGroup');
  });
});

describe('visibleRows (scoring.md section 5 and 12 item 1)', () => {
  const rules: Rule[] = [
    set('a'),
    cond(
      'c',
      br('i', 'if', [set('s1'), { u: 'g', t: 'frag', rules: [set('s2')] }]),
      br('el', 'else', [set('s3')]),
    ),
    set('z'),
  ];

  it('lists rows with level, parent and set size', () => {
    const rows = visibleRows(rules);
    expect(rows.map((r) => [r.u, r.rowNumber, r.level, r.parent])).toEqual([
      ['a', 1, 1, null],
      ['i', 2, 1, null],
      ['s1', 3, 2, 'i'],
      ['g', 4, 2, 'i'],
      ['s2', 5, 3, 'g'],
      ['el', 6, 1, null],
      ['s3', 7, 2, 'el'],
      ['z', 8, 1, null],
    ]);
    const i = rows.find((r) => r.u === 'i');
    expect(i).toMatchObject({
      kind: 'branch',
      hasChildren: true,
      expanded: true,
      childCount: 2,
      setSize: 4,
      posInSet: 2,
    });
    expect(rows.find((r) => r.u === 'z')).toMatchObject({
      setSize: 4,
      posInSet: 4,
      hasChildren: false,
    });
    expect(rows.find((r) => r.u === 's2')).toMatchObject({ setSize: 1, posInSet: 1 });
  });

  it('hides children of collapsed rows but keeps numbering continuing', () => {
    const rows = visibleRows(rules, new Set(['i']));
    expect(rows.map((r) => [r.u, r.rowNumber])).toEqual([
      ['a', 1],
      ['i', 2],
      ['el', 6],
      ['s3', 7],
      ['z', 8],
    ]);
    expect(rows.find((r) => r.u === 'i')).toMatchObject({ expanded: false, childCount: 2 });
  });

  it('a collapsed group hides only its own children; nested collapsed state stays hidden', () => {
    expect(visibleRows(rules, new Set(['g'])).map((r) => r.u)).toEqual([
      'a',
      'i',
      's1',
      'g',
      'el',
      's3',
      'z',
    ]);
    expect(visibleRows(rules, new Set(['i', 'g'])).map((r) => r.rowNumber)).toEqual([
      1, 2, 6, 7, 8,
    ]);
  });
});

describe('findByUid', () => {
  it('finds rules, branches and nested rules with their parent', () => {
    const rules = [cond('c', br('i', 'if', [set('s')]), br('el', 'else'))];
    expect(findByUid(rules, 'el')).toMatchObject({ j: 1, rule: { u: 'c' }, parent: null });
    expect(findByUid(rules, 's')?.parent).toMatchObject({ branch: { u: 'i' }, i: 0 });
    expect(findByUid(rules, 'nope')).toBeNull();
  });
});

describe('splitCondition (scoring.md section 12 item 5)', () => {
  const print = (x: Expr): string =>
    x.q === 'variable'
      ? (x.a.identifier ?? '')
      : x.q === 'base-value'
        ? (x.text ?? '')
        : `${x.q}(${x.k.map(print).join(', ')})`;
  const longPart = V('X'.repeat(60));
  const longCond: Expr = { q: 'and', a: {}, k: [V('short'), longPart, V('Y'.repeat(40))] };

  it('makes a step of the longest part, before the If, and returns the declaration', () => {
    const rules = [set('a'), cond('c', br('i', 'if', [], longCond))];
    const r = splitCondition(rules, 'i', print, ['SCORE']);
    if (isOpError(r)) throw new Error('unexpected');
    expect(r.declaration).toEqual({
      kind: 'outcome',
      identifier: 'STEP_1',
      baseType: 'boolean',
      cardinality: 'single',
      view: 'author',
    });
    expect(r.rules.map((x) => x.t)).toEqual(['set', 'set', 'cond']);
    expect(r.rules[1]).toMatchObject({ t: 'set', id: 'STEP_1', x: longPart });
    const c = r.rules[2] as Extract<Rule, { t: 'cond' }>;
    expect(c.br[0]?.x?.k.map(print)).toEqual(['short', 'STEP_1', 'Y'.repeat(40)]);
    expect(r.select).toEqual([r.rules[1]?.u]);
    expect(rules[1]).toEqual(cond('c', br('i', 'if', [], longCond))); // input untouched
  });

  it('picks the next free STEP_n', () => {
    const r = splitCondition([cond('c', br('i', 'if', [], longCond))], 'i', print, [
      'STEP_1',
      'STEP_2',
    ]);
    if (isOpError(r)) throw new Error('unexpected');
    expect(r.declaration.identifier).toBe('STEP_3');
  });

  it('refuses short conditions, a single operand, other operators and non-branch rows', () => {
    const short: Expr = { q: 'and', a: {}, k: [V('a'), V('b')] };
    const single: Expr = { q: 'and', a: {}, k: [longPart] };
    const other: Expr = { q: 'sum', a: {}, k: [longPart, longPart, longPart] };
    for (const x of [short, single, other]) {
      expect(err(splitCondition([cond('c', br('i', 'if', [], x))], 'i', print, []))).toBe(
        'scoring.notice.notLong',
      );
    }
    expect(err(splitCondition([set('a')], 'a', print, []))).toBe('scoring.notice.notLong');
  });
});

describe('deviation (scoring.md section 2 item 4)', () => {
  const std = (): Rule[] => [
    set('s0', 'SCORE', num(0)),
    cond('s1', br('s1b', 'if', [set('s1s', 'SCORE', num(1))])),
  ];

  it('is null for structurally equal rules, ignoring uids, draft flags and spans', () => {
    const mine: Rule[] = [
      set('x0', 'SCORE', { ...num(0), s: 0, e: 1 }),
      {
        u: 'x1',
        t: 'cond',
        br: [{ ...br('x1b', 'if', [set('x1s', 'SCORE', num(1))]), draftNew: true }],
      },
    ];
    expect(deviation(mine, std())).toBeNull();
  });

  it('names the first top-level rule that differs, with its row number', () => {
    const mine = [
      std()[0] as Rule,
      cond('c', br('cb', 'if', [set('q', 'SCORE', num(2))])),
      set('extra'),
    ];
    expect(deviation(mine, std())).toEqual({ index: 1, u: 'cb', rowNumber: 2, reason: 'differs' });
    expect(deviation([set('a', 'SCORE', num(5))], std())).toMatchObject({
      index: 0,
      u: 'a',
      rowNumber: 1,
    });
  });

  it('reports extra and missing rules', () => {
    expect(deviation([...std(), set('more')], std())).toMatchObject({
      index: 2,
      reason: 'extra',
      u: 'more',
    });
    expect(deviation([std()[0] as Rule], std())).toEqual({
      index: 1,
      u: null,
      rowNumber: null,
      reason: 'missing',
    });
  });
});

describe('sentences (scoring.md sections 5 and 12 item 2)', () => {
  const rules: Rule[] = [
    cond('c', br('i', 'if', [set('s1', 'SCORE', V('q1'))]), br('el', 'else')),
    { u: 'g', t: 'frag', label: 'Bonus', rules: [{ u: 'e', t: 'exit' }] },
  ];

  it('names a row: row number, level, sentence, hidden count and draft', () => {
    const rows = visibleRows(rules, new Set(['i']));
    expect(rowName(rows[0] as never, sayExpr, tr)).toBe(
      'Row 1, level 1: If c, then: 1 rule hidden.',
    );
    expect(rowName(rows[1] as never, sayExpr, tr)).toBe('Row 3, level 1: in every other case:');
    const draft = visibleRows([{ u: 'd', t: 'set', id: 'SCORE', x: null, draftNew: true }]);
    expect(rowName(draft[0] as never, sayExpr, tr)).toBe(
      'Row 1, level 1: SCORE becomes …. Draft, not in the file.',
    );
  });

  it('summarizes as nested sentences, with a placeholder for empty parts', () => {
    const s = summarize(rules, sayExpr, tr);
    expect(s.map((n) => n.text)).toEqual(['If c:', 'Otherwise:', 'Group “Bonus”:']);
    expect(s[0]?.children?.[0]?.text).toBe('SCORE becomes q1.');
    expect(s[1]?.children).toEqual([{ u: 'el:empty', text: 'nothing' }]);
    expect(s[2]?.children?.[0]?.text).toBe('Stop.');
  });

  // info§2.11: a translation decides where the condition and the colon go
  it('takes every head line of the summary whole from the catalogue [info§2.11#Main2p11]', () => {
    const turned: Tr = (key, params) => {
      const forms: Record<string, string> = {
        'scoring.row.ifLine': '{x} -- if',
        'scoring.row.elseIfLine': '{x} -- or if',
        'scoring.row.elseLine': 'else!',
        'scoring.row.groupLine': 'group!',
        'scoring.row.groupNamedLine': '{name} <- group',
      };
      const form = forms[key];
      return form
        ? form.replace(/\{(\w+)\}/g, (_, k: string) => String(params?.[k] ?? ''))
        : tr(key, params);
    };
    const s = summarize(
      [
        cond('c', br('i', 'if', [], V('a')), br('ei', 'else-if', [], V('b')), br('el', 'else')),
        { u: 'g', t: 'frag', label: 'Bonus', rules: [] },
        { u: 'h', t: 'frag', label: '', rules: [] },
      ],
      sayExpr,
      turned,
    );
    expect(s.map((n) => n.text)).toEqual([
      'a -- if',
      'b -- or if',
      'else!',
      'Bonus <- group',
      'group!',
    ]);
  });

  it('turns one rule into one sentence', () => {
    expect(ruleSentence(rules[0] as Rule, sayExpr, tr)).toBe(
      'If c: SCORE becomes q1. Otherwise: nothing',
    );
  });

  it('does not throw when the expression sayer does', () => {
    const boom = (): string => {
      throw new Error('x');
    };
    expect(ruleSentence(set('a'), boom, tr)).toBe('SCORE becomes ….');
  });
});

describe('uids', () => {
  it('new rows get distinct uids', () => {
    const a = ok(insertRule([], null, 'if'));
    const b = ok(insertRule(a.rules, null, 'set'));
    const all = uids(b.rules);
    expect(new Set(all).size).toBe(all.length);
  });
});
