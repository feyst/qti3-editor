import { describe, expect, it } from 'vitest';
import { allSamples } from './exprSamples';
import {
  FormulaError,
  keepLexical,
  parseFormula,
  printFormula,
  stripSpans,
  tokenize,
} from './formula';
import { FN } from './functions';
import { trNl } from './texts';

const parse = (s: string) => stripSpans(parseFormula(s));
const roundTrip = (s: string) => printFormula(parse(s));
const errOf = (src: string, loose = false): FormulaError => {
  try {
    parseFormula(src, loose);
  } catch (e) {
    if (e instanceof FormulaError) return e;
    throw e;
  }
  throw new Error(`no error for ${src}`);
};

describe('print / parse round trip (scoring.md section 6: parse(print(x)) == x)', () => {
  it('covers all 64 QTI expression elements', () => {
    expect(new Set(FN.map((f) => f.q)).size).toBe(64);
  });

  // scoring.md section 6, QTI 3.0 expression elements: every table row, every element
  it.each(allSamples().map((s) => [`${s.f.f} (${String(s.n.k.length)} operands)`, s.n] as const))(
    '%s',
    (_label, n) => {
      const src = printFormula(n);
      const back = stripSpans(parseFormula(src));
      expect(back).toEqual(n);
      expect(printFormula(back)).toBe(src);
    },
  );

  // scoring.md section 6, "Printer": brackets only where the grouping needs them
  it.each([
    ['a + b + c', 'a + b + c'],
    ['(a + b) + c', '(a + b) + c'],
    ['a + (b + c)', 'a + (b + c)'],
    ['a - b - c', 'a - b - c'],
    ['a - (b - c)', 'a - (b - c)'],
    ['a * b / c', 'a * b / c'],
    ['a / (b * c)', 'a / (b * c)'],
    ['2 * (3 + 4)', '2 * (3 + 4)'],
    ['2 + 3 * 4', '2 + 3 * 4'],
    ['(2 + 3) * 4', '(2 + 3) * 4'],
    ['(a ^ b) ^ c', '(a ^ b) ^ c'],
    ['a ^ (b ^ c)', 'a ^ (b ^ c)'],
    ['a + b < c * d', 'a + b < c * d'],
    ['AND(a < 1, b >= 2)', 'AND(a < 1, b >= 2)'],
    ['(a = b) = c', '(a = b) = c'],
    ['sum(a, b)', 'a + b'],
    ['1', '1'],
    ['1.0', '1.0'],
    ['1e3', '1e3'],
    ['"say ""hi"""', '"say ""hi"""'],
    ['#ChoiceA', '#ChoiceA'],
    ['TRUE', 'TRUE'],
    ['VARIABLE(TRUE)', 'VARIABLE(TRUE)'],
    ['VALUE("A B", pair)', 'VALUE("A B", pair)'],
    ['VARIABLE(X, weight-identifier: W)', 'VARIABLE(X, weight-identifier: W)'],
    [
      'EQUAL(a, b, tolerance-mode: absolute, tolerance: 0.5)',
      'EQUAL(a, b, tolerance-mode: absolute, tolerance: 0.5)',
    ],
    [
      'FIELD(QTI_CONTEXT, field-identifier: testIdentifier)',
      'FIELD(QTI_CONTEXT, field-identifier: testIdentifier)',
    ],
    ['INDEX(L, n: -1)', 'INDEX(L, n: -1)'],
  ])('%s prints as %s', (src, printed) => {
    expect(roundTrip(src)).toBe(printed);
  });

  // scoring.md section 6, "Flatten": a + b + c is one qti-sum, brackets make their own node
  it('flattens a + b + c into one sum, brackets give a nested sum', () => {
    expect(parse('a + b + c').k).toHaveLength(3);
    const nested = parse('(a + b) + c');
    expect(nested.k).toHaveLength(2);
    expect(nested.k[0]?.q).toBe('sum');
  });

  // scoring.md section 6, "Waarden": a float without "." prints as 1.0, integer stays
  it('keeps the base-type of numbers: 3 is integer, 3.0 and 1e3 are float', () => {
    expect(parse('3').a['base-type']).toBe('integer');
    expect(parse('3.0').a['base-type']).toBe('float');
    expect(parse('1e3').a['base-type']).toBe('float');
    expect(printFormula({ q: 'base-value', a: { 'base-type': 'float' }, k: [], text: '1' })).toBe(
      '1.0',
    );
  });

  // scoring.md section 6: precedence = compare < additive < multiplicative < power
  it('parses with the precedence of the grammar', () => {
    expect(parse('1 + 2 * 3').q).toBe('sum');
    expect(parse('1 * 2 + 3').q).toBe('sum');
    expect(parse('a + 1 < b * 2').q).toBe('lt');
    expect(parse('2 * 3 ^ 2').q).toBe('product');
  });

  // scoring.md section 6, "Lexicale vorm" (keepLexical): an unchanged float 1 stays 1
  it('keepLexical gives literals with the same value their old text back', () => {
    const old = parse('SUM(1, 2.50)');
    old.k[0] = { q: 'base-value', a: { 'base-type': 'float' }, k: [], text: '1' };
    const edited = parse('1.0 + 2.5');
    const first = edited.k[0];
    if (first) first.a['base-type'] = 'float';
    const kept = keepLexical(edited, old);
    expect(kept.k.map((c) => c.text)).toEqual(['1', '2.50']);
    // a changed value keeps the new text
    const changed = keepLexical(parse('1.0 + 3.0'), old);
    expect(changed.k.map((c) => c.text)).toEqual(['1', '3.0']);
  });

  it('prints the sample formulas of the prototype (every-expression.xml) stably', () => {
    const sources = [
      'AND(OR(OUT_BOOL, NOT(OUT_BOOL)), ANYN(TRUE, FALSE, OUT_BOOL, min: 1, max: 2))',
      'AND(EQUAL(CORRECT(RESPONSE_3), RESPONSE_3, tolerance-mode: absolute, tolerance: 0.5), EQUALROUNDED(RESPONSE_3, 3.5, rounding-mode: decimalPlaces, figures: 1), RESPONSE_3 < 4.0, DURATIONLT(duration, VALUE("600", duration)), STRINGMATCH(RESPONSE_2, "Paris", case-sensitive: false), PATTERNMATCH(RESPONSE_2, pattern: "[A-Z][a-z]+"), INSIDE(RESPONSE_4, shape: circle, coords: "100,80,30"), RESPONSE_1 = CORRECT(RESPONSE_1))',
      'QUOTIENT(7, 2) + MOD(7, 2) + ROUND(2.5) + TRUNC(-2.7) + GCD(12, 18) + LCM(4, 6) + SIGN(-3.0) + FLOOR(2.7) + CEILING(2.1)',
      'TOFLOAT(OUT_INT) * 2.0 - 1.0 / 4.0 + 2.0 ^ 3.0',
      'AVERAGE(LIST(1.0, 2.0, 3.0)) + VAR.S(LIST(1.0, 2.0, 3.0)) + STDEV.P(LIST(1.0, 2.0, 3.0))',
      'REPEAT(INDEX(OUT_ORD, n: 1), 4, number-repeats: 2)',
      'NUMBERCORRECT() + NUMBERINCORRECT(section-identifier: S1) + NUMBERPRESENTED(include-category: core)',
    ];
    for (const src of sources) {
      const once = roundTrip(src);
      expect(parse(once)).toEqual(parse(src));
      expect(roundTrip(once)).toBe(once);
    }
  });
});

describe('parser errors carry a range in the formula text (scoring.md section 6, "Fouten met positie")', () => {
  // [source, start, end, part of the English message]
  it.each([
    ['3 +', 3, 3, 'ends too early'],
    ['a = b = c', 6, 7, 'Compare two things'],
    ['(a + b', 6, 6, 'bracket is not closed'],
    ['a)', 1, 2, ') too many'],
    ['FOO(1)', 0, 3, 'There is no function FOO'],
    ['"abc', 0, 4, 'no closing quote'],
    ['a <> b', 2, 4, 'NOT(a = b)'],
    ['a; b', 1, 2, 'comma'],
    ['a @', 2, 3, '"@" cannot be used'],
    ['-x', 0, 1, 'minus sign only goes before a number'],
    ['2 ^ 3 ^ 4', 6, 7, 'brackets'],
    ['#', 0, 1, 'option name'],
    ['NOT()', 0, 5, 'NOT needs 1 value'],
    ['AND()', 0, 5, 'AND needs at least 1 value'],
    ['EQUAL(a)', 0, 8, 'EQUAL needs 2 values'],
    ['NOT(a, b)', 7, 8, 'NOT takes at most 1'],
    ['NULL(a)', 5, 6, 'NULL takes no values'],
    ['CORRECT(1 + 2)', 0, 14, 'CORRECT needs the name of a variable'],
    ['EQUAL(a, b, foo: 1)', 12, 15, 'it has: tolerance-mode'],
    ['NOT(a, foo: 1)', 7, 10, 'NOT has no setting "foo"'],
    ['EQUAL(a, b, tolerance: )', 23, 24, 'Give a value for tolerance'],
    ['VALUE("x", foo)', 0, 15, 'VALUE("text", type)'],
    ['a b', 2, 3, 'operator or comma'],
    ['AND(a, b', 8, 8, 'AND( is not closed'],
  ])('%s', (src, s, e, text) => {
    const err = errOf(src);
    expect(err.message).toContain(text);
    expect([err.s, err.e]).toEqual([s, e]);
  });

  // scoring.md section 6, "Function arguments": loose parsing leaves out values and the identifier
  it('loose mode allows too few values and a missing identifier', () => {
    expect(() => parseFormula('EQUAL(a)', true)).not.toThrow();
    expect(() => parseFormula('CORRECT()', true)).not.toThrow();
    expect(() => parseFormula('CORRECT()')).toThrow(FormulaError);
    expect(() => parseFormula('NOT(a, b)', true)).toThrow(FormulaError);
  });

  // scoring.md section 9: the message comes through the injected Tr
  it('translates the message with the injected Tr', () => {
    const tr = (key: string) => `<${key}>`;
    expect(() => parseFormula('3 +', false, tr)).toThrow('<scoring.parse.endEarly>');
    expect(() => parseFormula('3 +', false, trNl)).toThrow('The formula ends too early'); // NL falls back to English per key
  });

  // scoring.md section 6: source ranges on the nodes (squiggles, Function arguments)
  it('sets ranges on nodes, identifiers and settings', () => {
    const n = parseFormula('x + CORRECT(RESP)');
    expect([n.s, n.e]).toEqual([0, 17]);
    const c = n.k[1];
    expect([c?.s, c?.e, c?.idSpan]).toEqual([4, 17, [12, 16]]);
    const q = parseFormula('EQUAL(a, b, tolerance: 1)');
    expect(q.atSpan?.tolerance).toEqual([12, 24]);
    expect(parseFormula('(a)').paren).toBe(true);
  });

  it('tokenizes names without trailing - or ., and a-b as one name', () => {
    expect(tokenize('a-b').map((t) => t.v)).toEqual(['a-b', '']);
    expect(tokenize('a - b').map((t) => t.v)).toEqual(['a', '-', 'b', '']);
    expect(tokenize('a- b').map((t) => t.v)).toEqual(['a', '-', 'b', '']);
  });
});

describe('custom operator in the formula bar (ADR 0049 point 2; info§5.37)', () => {
  it('[asi-3.0.1:qti-custom-operator | asi-3.0.1:qti-custom-operator/@{##other}*] CUSTOM(args, class:, definition:) reads and prints; typing it again keeps the extra settings', () => {
    const src = 'CUSTOM(RESPONSE, "nl", class: fuzzyMatch, definition: "https://example.org/op")';
    const x = parse(src);
    expect(x).toMatchObject({
      q: 'custom-operator',
      a: { class: 'fuzzyMatch', definition: 'https://example.org/op' },
    });
    expect(x.k).toHaveLength(2);
    expect(printFormula(x)).toBe(src);
    const old = {
      ...x,
      ext: [{ prefix: 'ext', ns: 'https://example.org/ns', name: 'threshold', value: '0.8' }],
      xmlns: { ext: 'https://example.org/ns' },
    };
    // One value less, the class changed: the extra settings stay.
    const typed = keepLexical(parse('CUSTOM(RESPONSE, class: fuzzy2)'), old);
    expect(typed.ext).toEqual(old.ext);
    expect(typed.xmlns).toEqual(old.xmlns);
    expect(stripSpans(typed).ext).toEqual(old.ext);
  });
});
