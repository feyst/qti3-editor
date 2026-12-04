import { describe, expect, it } from 'vitest';
import { checkCondition, checkExpr } from './check';
import { allSamples } from './exprSamples';
import type { ExprEnv, ExprProblem } from './expr';
import { parseFormula, printFormula } from './formula';
import { FN, type FnDef, fnDesc, fnLabel, fnNullNote, fnOperandName } from './functions';
import { fnRank, sayExpr } from './sentence';
import { SCORING_TEXTS, SCORING_TEXTS_NL, makeTr, trEn, trNl, type Tr } from './texts';

/** A Tr that fails on every key that is not in the English table, and records what was asked. */
const used = new Set<string>();
const strict: Tr = (key, params) => {
  expect(SCORING_TEXTS, `missing key ${key}`).toHaveProperty([key]);
  used.add(key);
  return trEn(key, params);
};
const env: ExprEnv = { decl: () => undefined };
const fnRow = (name: string): FnDef => {
  const row = FN.find((f) => f.f === name);
  if (!row) throw new Error(name);
  return row;
};

describe('texts (scoring.md section 9: keys scoring.*, named placeholders, per-key fallback)', () => {
  it('has a plain name, description and NULL note for every function', () => {
    for (const f of FN) {
      expect(SCORING_TEXTS[`scoring.fn.${f.f}`], f.f).toBe(f.label);
      expect(SCORING_TEXTS[`scoring.fnd.${f.f}`], f.f).toBe(f.d);
      expect(SCORING_TEXTS[`scoring.fnn.${f.f}`], f.f).toBe(f.n);
      f.opn.forEach((_o, i) => {
        expect(SCORING_TEXTS[`scoring.fno.${f.f}.${String(i)}`]).toBeTruthy();
      });
    }
  });
  it('only uses keys that start with scoring. and have no unnamed placeholders', () => {
    for (const [k, v] of Object.entries(SCORING_TEXTS)) {
      expect(k.startsWith('scoring.'), k).toBe(true);
      expect(v.length, k).toBeGreaterThan(0);
      expect(/\{\d*\}/.test(v.replace(/\{\{/g, '')), k).toBe(false);
    }
  });
  it('Dutch has no key that English lacks, and the same placeholders', () => {
    const ph = (s: string) =>
      [...s.matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join(',');
    for (const [k, v] of Object.entries(SCORING_TEXTS_NL)) {
      expect(SCORING_TEXTS, k).toHaveProperty([k]);
      if (!k.startsWith('scoring.fn.')) expect(ph(v), k).toBe(ph(SCORING_TEXTS[k] ?? ''));
    }
    // every function has a Dutch plain name (SIN, COS, ... are called by their formula name in both languages)
    for (const f of FN.filter((x) => x.label.toLowerCase() !== x.f.toLowerCase()))
      expect(SCORING_TEXTS_NL[`scoring.fn.${f.f}`], f.f).toBeTruthy();
  });
  it('falls back to English per key', () => {
    expect(trNl('scoring.fn.AND')).toBe('Alles waar');
    expect(trNl('scoring.fnd.AND')).toBe(SCORING_TEXTS['scoring.fnd.AND']);
    expect(trNl('scoring.check.noVariable', { id: 'X' })).toBe('There is no variable X');
    expect(fnLabel(fnRow('AND'), trNl)).toBe('Alles waar');
    expect(fnDesc(fnRow('AND'), trNl)).toBe(fnRow('AND').d);
    expect(fnNullNote(fnRow('AND'), trNl)).toBe(fnRow('AND').n);
    expect(fnOperandName(fnRow('MATCH'), 1, trNl)).toBe('Compared with');
    expect(fnOperandName(fnRow('AND'), 5, trNl)).toBe('Condition');
    expect(fnOperandName(fnRow('NULL'), 0, trNl)).toBe('');
  });
  it('fills named placeholders, leaves missing ones empty, returns the key for an unknown key', () => {
    expect(trEn('scoring.say.is', { a: 'x', b: 'y' })).toBe('x is y');
    expect(trEn('scoring.say.is', { a: 'x' })).toBe('x is ');
    expect(trEn('scoring.nope')).toBe('scoring.nope');
    expect(makeTr({ 'scoring.say.is': '{b} <- {a}' })('scoring.say.is', { a: 1, b: 2 })).toBe(
      '2 <- 1',
    );
    expect(trEn('scoring.check.patternVar', { v: 'X' })).toBe(
      '{X} must name a template or result variable',
    );
  });
  it('falls back to the table label when a Tr knows no key at all', () => {
    const none: Tr = (key) => key;
    const f = fnRow('GTE');
    expect(fnLabel(f, none)).toBe('At least (>=)');
    expect(fnRank(f, 'at least', none)).toBe(100);
    expect(sayExpr(parseFormula('SIN(0.5)'), env, none)).toBe('scoring.say.generic');
  });

  // every message the parser, the checker and the sentences ask for exists in SCORING_TEXTS
  it('every key the code uses exists in SCORING_TEXTS', () => {
    const bad = [
      '3 +',
      'a = b = c',
      '(a + b',
      'a)',
      'FOO(1)',
      '"abc',
      'a <> b',
      'a; b',
      'a @',
      '-x',
      '2 ^ 3 ^ 4',
      '#',
      'NOT()',
      'AND()',
      'EQUAL(a)',
      'NOT(a, b)',
      'NULL(a)',
      'NOT(a, foo: 1)',
      'EQUAL(a, b, foo: 1)',
      'EQUAL(a, b, tolerance: )',
      'CORRECT(1 + 2)',
      'VALUE("x", foo)',
      'a b',
      'AND(a, b',
      'VARIABLE(a, b)',
    ];
    for (const src of bad) expect(() => parseFormula(src, false, strict), src).toThrow();
    const e: ExprEnv = {
      decl: (id) => ({
        kind: id.startsWith('R') ? 'response' : 'outcome',
        b: id.endsWith('I') ? 'integer' : 'float',
        c: 'single',
      }),
      testLevel: false,
    };
    const errs: ExprProblem[] = [];
    const checked = [
      'AND(1, TRUE)',
      'SUM(#A)',
      'GCD(1.5)',
      'LT(LST, 1)',
      'QUOTIENT(1.5, 2)',
      'DURATIONLT(1, 2)',
      'STRINGMATCH(1, "a", case-sensitive: true, substring: true)',
      'INSIDE(1, shape: foo, coords: "1")',
      'COUNT(1)',
      'ISIN(LIST(1), LIST(1))',
      'ISIN(1.5, LIST(1))',
      'CONTAINS(LIST(1), ORDEREDLIST(1))',
      'INDEX(LIST(1), n: 0)',
      'FIELD(1, field-identifier: x)',
      'AVERAGE(1)',
      'LIST(1, 1.5)',
      'LIST(ORDEREDLIST(1))',
      'ORDEREDLIST(LIST(1))',
      'REPEAT(LIST(1), number-repeats: 0)',
      'TOFLOAT(1.5)',
      'RANDBETWEEN()',
      'RANDBETWEEN(max: 1.5)',
      'RANDBETWEEN(max: R)',
      'RANDBETWEEN(max: O)',
      'RANDBETWEEN(max: Q)',
      'RAND(max: x)',
      'RAND(max: "x")',
      'EQUAL(1, 2, tolerance-mode: foo, include-lower-bound: 3)',
      'EQUAL(1, 2, tolerance-mode: absolute)',
      'EQUAL(1, 2, tolerance: "x")',
      'ROUNDTO(1.5, rounding-mode: significantFigures, figures: 0)',
      'PATTERNMATCH("a", pattern: "^a$")',
      'PATTERNMATCH("a", pattern: "{R}")',
      'VALUE("A", pair)',
      'VALUE("1", point)',
      'VALUE("x", duration)',
      'POINTS(NOPE)',
      'POINTS(O)',
      'POINTS(R)',
      'AREAPOINTS(R)',
      'AREAPOINTS(O)',
      'CORRECT(O)',
      'VARIABLE(O, weight-identifier: W)',
      'NUMBERCORRECT()',
      'R = 1.5',
      'VALUE("1", duration) = VALUE("1", duration)',
      'R = 1',
      'NOT(1.5)',
    ];
    for (const src of checked) checkExpr(parseFormula(src), e, errs, strict);
    checkExpr({ q: 'custom-operator', a: {}, k: [] }, e, errs, strict);
    checkExpr({ q: 'qti-nope', a: {}, k: [] }, e, errs, strict);
    checkCondition(parseFormula('1 + 1'), e, errs, strict);
    expect(errs.length).toBeGreaterThan(40);
    // sentences and every table row (checker, sentence, rank, names)
    for (const { f, n } of allSamples()) {
      checkExpr(n, e, [], strict);
      sayExpr(n, env, strict);
      sayExpr(parseFormula(printFormula(n)), env, strict);
      fnRank(f, 'x', strict);
      fnLabel(f, strict);
      fnDesc(f, strict);
      fnNullNote(f, strict);
      f.opn.forEach((_o, i) => fnOperandName(f, i, strict));
    }
    for (const key of ['correct', 'answered', 'notAnswered', 'within', 'withinPct'])
      sayExpr(
        parseFormula(
          key === 'within'
            ? 'EQUAL(CORRECT(R), R, tolerance-mode: absolute, tolerance: 1)'
            : 'R = CORRECT(R)',
        ),
        env,
        strict,
      );
    // the keys that were asked for exist, and we really exercised parser, checker and types
    for (const k of used) expect(SCORING_TEXTS).toHaveProperty([k]);
    expect([...used].filter((k) => k.startsWith('scoring.parse.')).length).toBeGreaterThan(20);
    expect([...used].filter((k) => k.startsWith('scoring.check.')).length).toBeGreaterThan(45);
    expect([...used].filter((k) => k.startsWith('scoring.type')).length).toBeGreaterThan(5);
  });
});
