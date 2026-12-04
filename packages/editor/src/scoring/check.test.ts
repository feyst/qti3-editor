import { describe, expect, it } from 'vitest';
import { checkCondition, checkExpr, fits, plainType, plainTypeA } from './check';
import type { ExprDecl, ExprEnv, ExprProblem } from './expr';
import { parseFormula } from './formula';
import { makeTr } from './texts';

const decls: Record<string, ExprDecl> = {
  RESPONSE: { kind: 'response', b: 'identifier', c: 'single', mapping: true },
  R_NUM: { kind: 'response', b: 'float', c: 'single' },
  R_TXT: { kind: 'response', b: 'string', c: 'single' },
  R_PT: { kind: 'response', b: 'point', c: 'single' },
  R_POINTS: { kind: 'response', b: 'point', c: 'single', area: true },
  OUT: { kind: 'outcome', b: 'float', c: 'single' },
  OUT_INT: { kind: 'outcome', b: 'integer', c: 'single' },
  OUT_BOOL: { kind: 'outcome', b: 'boolean', c: 'single' },
  T_N: { kind: 'template', b: 'integer', c: 'single' },
  T_F: { kind: 'template', b: 'float', c: 'single' },
  LST: { kind: 'outcome', b: 'integer', c: 'multiple' },
  ORD: { kind: 'outcome', b: 'integer', c: 'ordered' },
  CTX: { kind: 'context', b: 'record', c: 'record' },
};
const env = (testLevel = false): ExprEnv => ({ decl: (id) => decls[id], testLevel });
const run = (src: string, e: ExprEnv = env()) => {
  const errs: ExprProblem[] = [];
  const t = checkExpr(parseFormula(src), e, errs);
  return { t, errs, rules: errs.map((x) => `${x.rule}:${x.sev ?? ''}`) };
};

describe('type checker: EXPR-01 operand types (QTI 3.0 expression elements, scoring.md section 6)', () => {
  it('accepts well-typed formulas without problems', () => {
    for (const src of [
      'OUT + 1.5',
      'AND(R_NUM > 1.0, NOT(ISNULL(R_NUM)))',
      'RESPONSE = CORRECT(RESPONSE)',
      'COUNT(LST) + 1',
      'INDEX(ORD, n: 1)',
      'ISIN(#A, LIST(#A, #B))',
    ])
      expect(run(src).errs, src).toEqual([]);
  });
  it('reports a wrong operand type at the operand', () => {
    const { errs } = run('AND(R_NUM > 1.0, 1)');
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ rule: 'EXPR-01', sev: 'error', s: 17, e: 18 });
    expect(errs[0]?.msg).toBe('All true: needs true/false, this is a whole number');
  });
  it.each([
    ['SUM(#A, 1)', 'needs numbers'],
    ['GCD(1.5, 2)', 'needs whole numbers'],
    ['LT(LST, 1)', 'needs a single number'],
    ['QUOTIENT(1.5, 2)', 'needs a whole number'],
    ['DURATIONLT(1, 2)', 'needs a time in seconds'],
    ['STRINGMATCH(1, "a", case-sensitive: true)', 'needs text'],
    ['INSIDE(R_NUM, shape: circle, coords: "1,2,3")', 'needs a point'],
    ['COUNT(1)', 'needs a list'],
    ['ISIN(LST, LST)', 'needs a single value'],
    ['ISIN(1.5, LST)', 'must hold numbers, it holds whole numbers'],
    ['CONTAINS(LST, ORD)', 'must be the same kind of list'],
    ['INDEX(LST, n: 1)', 'needs an ordered list'],
    ['FIELD(1, field-identifier: x)', 'needs a record'],
    ['AVERAGE(1)', 'needs a list of numbers'],
    ['LIST(1, 1.5)', 'all values in a list must be of the same kind'],
    ['LIST(ORD)', 'can only hold single values or a list'],
    ['ORDEREDLIST(LST)', 'can only hold single values or an ordered list'],
    [
      'RESPONSE = 1',
      'must be the same kind of value as the first (answer option), this is a whole number',
    ],
    ['REPEAT(LST, number-repeats: 2)', 'needs single values or ordered lists'],
    ['TOFLOAT(1.5)', 'needs a whole number'],
    ['NOPE + 1', 'There is no variable NOPE'],
    ['RANDBETWEEN()', 'needs the setting max:'],
    ['EQUAL(1, 2, tolerance-mode: foo)', 'must be one of: exact, absolute, relative'],
    ['EQUAL(1, 2, include-lower-bound: 3)', 'must be true or false'],
    ['EQUAL(1, 2, tolerance-mode: absolute)', 'Give a margin'],
    ['EQUAL(1, 2, tolerance: "x")', 'The margin is one or two numbers'],
    ['RANDBETWEEN(max: 1.5)', 'max must be a whole number or a variable name'],
    ['RAND(max: x)', 'There is no variable x'],
    ['STRINGMATCH("a", "b", case-sensitive: true, substring: true)', 'deprecated in QTI 3'],
    ['CORRECT(OUT)', "CORRECT works on a question's answer; OUT is a outcome"],
  ])('%s -> %s', (src, text) => {
    const { errs } = run(src);
    expect(errs.map((e) => e.msg).join(' | ')).toContain(text);
    expect(errs.every((e) => e.rule.length > 0 && (e.sev === 'error' || e.sev === 'warning'))).toBe(
      true,
    );
  });
  it('reports an unknown variable at the identifier', () => {
    const { errs } = run('POINTS(NOPE)');
    expect(errs[0]).toMatchObject({ rule: 'EXPR-01', s: 7, e: 11 });
  });
  it('returns the result type', () => {
    expect(run('OUT_INT + 1').t).toEqual({ b: 'integer', c: 'single' });
    expect(run('OUT_INT + 1.5').t).toEqual({ b: 'float', c: 'single' });
    expect(run('OUT_INT / 2').t).toEqual({ b: 'float', c: 'single' });
    expect(run('TOFLOAT(OUT_INT)').t).toEqual({ b: 'float', c: 'single' });
    expect(run('LIST(1, 2)').t).toEqual({ b: 'integer', c: 'multiple' });
    expect(run('R_NUM > 1.0').t).toEqual({ b: 'boolean', c: 'single' });
    expect(run('POINTS(RESPONSE)').t).toEqual({ b: 'float', c: 'single' });
    expect(run('NULL()').t).toEqual({ b: 'any', c: 'any' });
  });
});

describe('type checker: other rule codes', () => {
  // scoring.md section 6, EXPR-02: test-level expressions are never valid in an item
  it('EXPR-02: group F and weight-identifier only at test level', () => {
    expect(run('NUMBERCORRECT()').rules).toEqual(['EXPR-02:error']);
    expect(run('NUMBERCORRECT()', env(true)).errs).toEqual([]);
    expect(run('VARIABLE(OUT, weight-identifier: W)').rules).toEqual(['EXPR-02:error']);
    expect(run('VARIABLE(OUT, weight-identifier: W)', env(true)).errs).toEqual([]);
  });
  // scoring.md section 6, EXPR-03: match on float is a warning, on duration an error
  it('EXPR-03: = on float warns, on duration fails', () => {
    expect(run('R_NUM = 1.5').rules).toEqual(['EXPR-03:warning']);
    expect(run('VALUE("1", duration) = VALUE("2", duration)').rules).toEqual(['EXPR-03:error']);
    expect(run('OUT_INT = 2').errs).toEqual([]);
  });
  // scoring.md section 6, EXPR-04: literal figures / n / number-repeats, ^ and $ in a pattern
  it('EXPR-04: literal settings out of range and pattern anchors', () => {
    expect(run('ROUNDTO(1.5, rounding-mode: significantFigures, figures: 0)').rules).toEqual([
      'EXPR-04:error',
    ]);
    expect(run('ROUNDTO(1.5, rounding-mode: decimalPlaces, figures: 0)').errs).toEqual([]);
    expect(run('INDEX(ORD, n: 0)').rules).toEqual(['EXPR-04:error']);
    expect(run('REPEAT(1, number-repeats: 0)').rules).toEqual(['EXPR-04:error']);
    expect(run('PATTERNMATCH(R_TXT, pattern: "^a$")').rules).toEqual(['EXPR-04:warning']);
  });
  // scoring.md section 6, TPL-02: a variable in a setting must be a template or result variable
  it('TPL-02: variables in settings', () => {
    expect(run('RANDBETWEEN(max: T_N)').errs).toEqual([]);
    expect(run('RANDBETWEEN(max: RESPONSE)').rules).toEqual(['TPL-02:error']);
    expect(run('RANDBETWEEN(max: T_F)').rules).toEqual(['TPL-02:error']);
    expect(run('RAND(max: T_F)').errs).toEqual([]);
    expect(run('PATTERNMATCH(R_TXT, pattern: "{RESPONSE}")').rules).toEqual(['TPL-02:error']);
    expect(run('PATTERNMATCH(R_TXT, pattern: "{T_F}")').errs).toEqual([]);
  });
  // scoring.md section 6, MAP-01: POINTS needs a mapping, AREAPOINTS an area mapping on a point answer
  it('MAP-01: mapping and area mapping', () => {
    expect(run('POINTS(RESPONSE)').errs).toEqual([]);
    expect(run('POINTS(R_NUM)').rules).toEqual(['MAP-01:error']);
    expect(run('POINTS(OUT)').rules).toEqual(['EXPR-01:error']);
    expect(run('AREAPOINTS(R_POINTS)').errs).toEqual([]);
    expect(run('AREAPOINTS(R_PT)').rules).toEqual(['MAP-01:error']);
    expect(run('AREAPOINTS(R_NUM)').rules).toEqual(['MAP-01:error']);
  });
  // scoring.md section 6, VAL-01: a literal must fit its base-type
  it('VAL-01: invalid literal values', () => {
    expect(run('VALUE("A B", pair)').errs).toEqual([]);
    expect(run('VALUE("A", pair)').errs[0]).toMatchObject({ rule: 'VAL-01' });
    expect(run('VALUE("A", pair)').errs[0]?.msg).toBe(
      '"A" is not a valid pair (two names with a space: A B)',
    );
    expect(run('VALUE("1", point)').errs[0]?.msg).toContain('two whole numbers');
    expect(run('VALUE("x", duration)').rules).toEqual(['VAL-01:error']);
    expect(run('VALUE("INF", float)').errs).toEqual([]);
  });
  // scoring.md section 6: a custom operator is kept as read, with an extension warning
  it('EXT: custom operator warns', () => {
    const errs: ExprProblem[] = [];
    checkExpr({ q: 'custom-operator', a: {}, k: [] }, env(), errs);
    expect(errs.map((e) => `${e.rule}:${e.sev ?? ''}`)).toEqual(['EXT:warning']);
  });
  it('reports an element it does not know', () => {
    const errs: ExprProblem[] = [];
    checkExpr({ q: 'qti-nope', a: {}, k: [] }, env(), errs);
    expect(errs[0]).toMatchObject({ rule: 'EXPR-01' });
  });
  // scoring.md section 6, RP-03: the condition of an If is a single true/false
  it('RP-03: a condition must be true/false', () => {
    const errs: ExprProblem[] = [];
    checkCondition(parseFormula('OUT + 1'), env(), errs);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ rule: 'RP-03', sev: 'error', s: 0, e: 7 });
    expect(errs[0]?.msg).toBe('A condition must be true or false; this is a number');
    const ok: ExprProblem[] = [];
    checkCondition(parseFormula('OUT_BOOL'), env(), ok);
    checkCondition(parseFormula('NULL()'), env(), ok);
    expect(ok).toEqual([]);
  });
});

describe('every message goes through Tr (scoring.md section 9)', () => {
  it('ExprProblem.msg is the translated text; the rule code stays', () => {
    const tr = (key: string) => `[${key}]`;
    const errs: ExprProblem[] = [];
    checkExpr(parseFormula('AND(1)'), env(), errs, tr);
    expect(errs[0]?.rule).toBe('EXPR-01');
    expect(errs[0]?.msg).toBe('[scoring.check.at]');
    const own = makeTr({ 'scoring.check.noVariable': 'Geen variabele {id}' });
    const e2: ExprProblem[] = [];
    checkExpr(parseFormula('NOPE'), env(), e2, own);
    expect(e2[0]?.msg).toBe('Geen variabele NOPE');
  });
});

describe('type helpers', () => {
  // scoring.md section 6: RP-02 uses exact types, integer is not float
  it('fits', () => {
    expect(fits({ b: 'integer', c: 'single' }, { b: 'float', c: 'single' }, true)).toBe(false);
    expect(fits({ b: 'integer', c: 'single' }, { b: 'float', c: 'single' })).toBe(false);
    expect(fits({ b: 'num', c: 'single' }, { b: 'float', c: 'single' })).toBe(true);
    expect(fits({ b: 'num', c: 'single' }, { b: 'float', c: 'single' }, true)).toBe(false);
    expect(fits({ b: 'integer', c: 'single' }, { b: 'num', c: 'single' })).toBe(true);
    expect(fits({ b: 'any', c: 'any' }, { b: 'float', c: 'multiple' }, true)).toBe(true);
    expect(fits({ b: 'float', c: 'multiple' }, { b: 'float', c: 'single' })).toBe(false);
    expect(fits({ b: 'identifier', c: 'single' }, { b: 'any', c: 'any' })).toBe(true);
  });
  it('plainType', () => {
    expect(plainType({ b: 'integer', c: 'single' })).toBe('whole number');
    expect(plainType({ b: 'identifier', c: 'multiple' })).toBe('list of answer options');
    expect(plainType({ b: 'float', c: 'ordered' })).toBe('ordered list of numbers');
    expect(plainType({ b: 'record', c: 'record' })).toBe('record');
    expect(plainType(undefined)).toBe('value');
    expect(plainTypeA({ b: 'identifier', c: 'single' })).toBe('an answer option');
    expect(plainTypeA({ b: 'integer', c: 'ordered' })).toBe('an ordered list of whole numbers');
    expect(plainType({ b: 'weird', c: 'single' })).toBe('weird');
  });
});
