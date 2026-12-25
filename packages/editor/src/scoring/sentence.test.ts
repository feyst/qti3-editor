import { describe, expect, it } from 'vitest';
import type { ExprEnv } from './expr';
import { FN, type FnDef } from './functions';
import { parseFormula } from './formula';
import { fnRank, sayExpr } from './sentence';
import { trEn, trNl } from './texts';

const say = (src: string, tr = trEn, env: Partial<ExprEnv> = {}) =>
  sayExpr(parseFormula(src), env, tr);
const names = (tr = trEn): ExprEnv => ({
  decl: () => undefined,
  label: (id) => (id === 'RESPONSE' ? tr('scoring.say.question', { n: 1 }) : id),
  optLabel: (id) => `“${id}”`,
});

describe('plain-language sentences (scoring.md sections 6 and 9, ADR 0034 points 3 and 5)', () => {
  it('recognises the ready-made shapes', () => {
    const env = names();
    expect(say('RESPONSE = CORRECT(RESPONSE)', trEn, env)).toBe('question 1 is correct');
    expect(say('NOT(ISNULL(RESPONSE))', trEn, env)).toBe('question 1 is answered');
    expect(say('ISNULL(RESPONSE)', trEn, env)).toBe('question 1 is not answered');
    expect(say('EQUAL(CORRECT(R), R, tolerance-mode: absolute, tolerance: 0.5)', trEn, env)).toBe(
      'R is within ±0.5 of the correct answer',
    );
    expect(say('EQUAL(CORRECT(R), R, tolerance-mode: relative, tolerance: 5)', trEn, env)).toBe(
      'R is within 5% of the correct answer',
    );
  });
  it('reads comparisons, points and values', () => {
    expect(say('a < 1')).toBe('a is less than 1');
    expect(say('a <= 1')).toBe('a is at most 1');
    expect(say('a > 1')).toBe('a is more than 1');
    expect(say('a >= 1')).toBe('a is at least 1');
    expect(say('a = #A', trEn, names())).toBe('a is “A”');
    expect(say('POINTS(RESPONSE)', trEn, names())).toBe('the points for the answer to question 1');
    expect(say('AREAPOINTS(R)')).toBe('the points for the areas clicked in R');
    expect(say('CORRECT(R)')).toBe('the correct answer of R');
    expect(say('DEFAULT(R)')).toBe('the starting value of R');
    expect(say('NULL()')).toBe('nothing');
    expect(say('1.50')).toBe('1.5');
    expect(say('"hi"')).toBe('“hi”');
    expect(say('a - b * 2 / 3 + TOFLOAT(c)')).toBe('a − b × 2 ÷ 3 + c');
    expect(say('PI() * E()')).toBe('π × e');
  });
  // ADR 0034 point 5: and/or inside another expression get brackets so the sentence keeps the grouping
  it('puts brackets around and/or inside and/or', () => {
    expect(say('AND(a > 1, OR(b > 2, c > 3))')).toBe(
      'a is more than 1 and (b is more than 2 or c is more than 3)',
    );
    expect(say('OR(AND(a < 1, b < 2), c < 3)')).toBe(
      '(a is less than 1 and b is less than 2) or c is less than 3',
    );
    expect(say('AND(AND(a, b), c)')).toBe('(a and b) and c');
    expect(say('AND(a, OR(b))')).toBe('a and b');
    expect(say('OR(a, b, c)')).toBe('a or b or c');
  });
  it('brackets a not once, and keeps nested groups readable', () => {
    expect(say('NOT(AND(a, b))')).toBe('not (a and b)');
    expect(say('AND(NOT(OR(a, b)), c)')).toBe('not (a or b) and c');
  });
  it('reads any-n, equal, text and the generic form', () => {
    expect(say('ANYN(a, b, min: 1, max: 2)')).toBe('1 to 2 of (a; b) are true');
    expect(say('EQUAL(a, b)')).toBe('b equals a');
    expect(say('STRINGMATCH(a, "x", case-sensitive: true)')).toBe('a is the text “x”');
    expect(say('PARTOF("ar", a, case-sensitive: false)')).toBe('a contains “ar”');
    expect(say('SIN(0.5)')).toBe('sin (0.5)');
    expect(say('EQUALROUNDED(a, b, rounding-mode: decimalPlaces, figures: 1)')).toBe(
      'equal after rounding (a, b, rounding-mode decimalPlaces, figures 1)',
    );
  });
  it('speaks Dutch through the injected Tr, with English fallback per key', () => {
    const env = names(trNl);
    expect(say('RESPONSE = CORRECT(RESPONSE)', trNl, env)).toBe('vraag 1 goed is');
    expect(say('AND(a > 1, OR(b > 2, c > 3))', trNl)).toBe(
      'a groter is dan 1 en (b groter is dan 2 of c groter is dan 3)',
    );
    expect(say('ANYN(a, b, min: 1, max: 2)', trNl)).toBe('1 tot 2 van (a; b) waar zijn');
    expect(say('SIN(0.5)', trNl)).toBe('sin (0.5)');
    expect(say('ROUND(a)', trNl)).toBe('afronden (a)');
  });
});

describe('search rank (scoring.md section 6.1)', () => {
  const ranked = (q: string, tr = trEn) =>
    FN.map((f) => ({ f: f.f, r: fnRank(f, q, tr) }))
      .filter((x) => x.r > 0)
      .sort((a, b) => b.r - a.r);
  const f = (name: string): FnDef => {
    const row = FN.find((x) => x.f === name);
    if (!row) throw new Error(name);
    return row;
  };

  // 6.1: "at least" gives GTE first, then "At least one true"
  it('"at least" gives GTE first, then OR', () => {
    const r = ranked('at least');
    expect(r[0]).toEqual({ f: 'GTE', r: 100 });
    expect(r[1]).toEqual({ f: 'OR', r: 80 });
  });
  it('"minstens" gives GTE first, then OR, in Dutch', () => {
    const r = ranked('minstens', trNl);
    expect(r[0]).toEqual({ f: 'GTE', r: 100 });
    expect(r[1]).toEqual({ f: 'OR', r: 80 });
  });
  // 6.1: 100 = exact plain name without the operator sign, formula name, QTI name or operator sign
  it.each([
    ['=', 'MATCH'],
    ['>=', 'GTE'],
    ['sum', 'SUM'],
    ['qti-sum', 'SUM'],
    ['integer-divide', 'QUOTIENT'],
    ['round', 'ROUND'],
    ['Add up', 'SUM'],
  ])('%s -> 100 for %s', (q, name) => {
    expect(fnRank(f(name), q)).toBe(100);
  });
  // 6.1: 80 plain name starts with, 70 formula name starts with, 60 QTI name contains, 40 plain name contains, 10 description
  it('ranks the other levels', () => {
    expect(fnRank(f('ROUNDTO'), 'round')).toBe(80);
    expect(fnRank(f('EQUALROUNDED'), 'equalr')).toBe(70);
    expect(fnRank(f('GTE'), 'gt')).toBe(70);
    expect(fnRank(f('NUMBERCORRECT'), 'number-corr')).toBe(60);
    expect(fnRank(f('EQUAL'), 'margin')).toBe(40);
    expect(fnRank(f('ISNULL'), 'unanswered')).toBe(10);
    expect(fnRank(f('ISNULL'), 'zzzz')).toBe(0);
    expect(fnRank(f('ISNULL'), '  ')).toBe(1);
  });
  // 6.1: the plain name is translated and English
  it('matches the English name in Dutch too', () => {
    expect(fnRank(f('GTE'), 'at least', trNl)).toBe(100);
    expect(fnRank(f('GTE'), 'minstens', trNl)).toBe(100);
    expect(fnRank(f('GTE'), 'minstens', trEn)).toBe(0);
  });
});

describe('a whole sentence per operator, so a translation orders its own words (ADR 0034 point 3)', () => {
  // every template turned around: what comes out shows that no piece of a sentence is glued in code
  const turned: typeof trEn = (key, params) => {
    const forms: Record<string, string> = {
      'scoring.say.andPair': '{b} & {a}',
      'scoring.say.orPair': '{b} | {a}',
      'scoring.say.sum': '{b} plus {a}',
      'scoring.say.subtract': '{b} subtracted from {a}',
      'scoring.say.product': '{b} times {a}',
      'scoring.say.divide': '{b} dividing {a}',
      'scoring.say.grouped': '（{x}）',
      'scoring.say.listPair': '{a}、{b}',
      'scoring.say.conditionPair': '{a} / {b}',
    };
    const form = forms[key];
    return form
      ? form.replace(/\{(\w+)\}/g, (_, n: string) => String(params?.[n] ?? ''))
      : trEn(key, params);
  };

  it('takes the order of and, or and the calculations from the template [info§2.11#Main2p11]', () => {
    expect(say('a + b + c', turned)).toBe('c plus b plus a');
    expect(say('a - b', turned)).toBe('b subtracted from a');
    expect(say('a * b / c', turned)).toBe('c dividing b times a');
    expect(say('AND(x, y, z)', turned)).toBe('z & y & x');
    expect(say('OR(x, y)', turned)).toBe('y | x');
  });

  it('takes the brackets and the separators from the catalogue too [info§2.11#Main2p11]', () => {
    expect(say('OR(AND(a, b), c)', turned)).toBe('c | （b & a）');
    expect(say('ANYN(a, b, min: 1, max: 2)', turned)).toBe('1 to 2 of (a / b) are true');
    expect(say('CONTAINS(a, b)', turned)).toContain('a、b');
  });
});
