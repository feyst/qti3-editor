import { describe, expect, it } from 'vitest';
import { parseDocument, QTI_ASI_NAMESPACE, rp } from '../src';

const flt = (n: number): rp.Value => rp.float(n);
const int = (n: number): rp.Value => rp.int(n);
const fmt = (value: rp.Value, options: rp.PrintedVariableOptions = {}): string | null =>
  rp.formatPrintedVariable(value, options).text;
const f = (format: string, n: number): string | null => fmt(flt(n), { format });
const i = (format: string, n: number): string | null => fmt(int(n), { format });
const codes = (value: rp.Value, options: rp.PrintedVariableOptions): string[] =>
  rp.formatPrintedVariable(value, options).messages.map((m) => m.code);

describe('printed variable: format, conversions f e E g G (info§2.3.4, C standard)', () => {
  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] f: precision, rounding half to even on the exact value, width and flags`, () => {
    expect(f('%.2f', 3.14159)).toBe('3.14');
    expect(f('%f', 1.5)).toBe('1.500000');
    // Exact ties go to even, as in C; 2.675 is just below its tie in a double.
    expect(f('%.0f', 0.5)).toBe('0');
    expect(f('%.0f', 1.5)).toBe('2');
    expect(f('%.0f', 2.5)).toBe('2');
    expect(f('%.1f', 0.25)).toBe('0.2');
    expect(f('%.2f', 2.675)).toBe('2.67');
    expect(f('%8.3f', 3.14159)).toBe('   3.142');
    expect(f('%-8.1f|', 3.14159)).toBe('3.1     |');
    expect(f('%08.2f', -3.14159)).toBe('-0003.14');
    expect(f('%+.1f', 0)).toBe('+0.0');
    expect(f('% .1f', 2)).toBe(' 2.0');
    expect(f('%#.0f', 3)).toBe('3.');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] e and E: mantissa, at least two exponent digits`, () => {
    expect(f('%e', 12345.6789)).toBe('1.234568e+04');
    expect(f('%E', 0.00012)).toBe('1.200000E-04');
    expect(f('%.0e', 15)).toBe('2e+01');
    expect(f('%.2e', 9.999)).toBe('1.00e+01');
    expect(f('%.3e', 0)).toBe('0.000e+00');
    expect(f('%e', 1.7976931348623157e308)).toBe('1.797693e+308');
    expect(f('%e', 5e-324)).toBe('4.940656e-324');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] g and G: shortest of e and f, trailing zeros removed unless #`, () => {
    expect(f('%g', 100000)).toBe('100000');
    expect(f('%g', 1000000)).toBe('1e+06');
    expect(f('%g', 0.0001)).toBe('0.0001');
    expect(f('%g', 0.00001)).toBe('1e-05');
    expect(f('%g', 0.1 + 0.2)).toBe('0.3');
    expect(f('%G', 1e-10)).toBe('1E-10');
    expect(f('%#g', 1)).toBe('1.00000');
    expect(f('%.3g', 1234.5)).toBe('1.23e+03');
    expect(f('%.3g', 0.000123456)).toBe('0.000123');
    expect(f('%.0g', 123)).toBe('1e+02');
    expect(f('%g', 0)).toBe('0');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] r and R: significant figures; scientific only when fewer figures than digits left of the point`, () => {
    expect(f('%.3r', 12.3456)).toBe('12.3');
    expect(f('%.3r', 1234.5)).toBe('1.23e+03');
    expect(f('%.3R', 1234.5)).toBe('1.23E+03');
    expect(f('%.5r', 123456)).toBe('1.2346e+05');
    expect(f('%.6r', 123456)).toBe('123456');
    expect(f('%.3r', 1500)).toBe('1.5e+03');
    // g would switch to scientific form below 1e-4; r does not.
    expect(f('%.3g', 0.000012345)).toBe('1.23e-05');
    expect(f('%.3r', 0.000012345)).toBe('0.0000123');
    expect(f('%.2r', 0.5)).toBe('0.5');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] literal text around the specifier and %% for a percent sign`, () => {
    expect(f('$%.2f', 3.14159)).toBe('$3.14');
    expect(f('%.1f%%', 50)).toBe('50.0%');
    expect(f('about %.0f cm', 12.4)).toBe('about 12 cm');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] a format that is not one specifier is reported and the default is used`, () => {
    for (const bad of ['abc', '%d', '%.2f %.2f', '%', '%5', '%z']) {
      expect(codes(flt(0.5), { format: bad }), bad).toEqual(['rp.printed-variable-bad-format']);
      expect(fmt(flt(0.5), { format: bad }), bad).toBe('0.5');
      expect(fmt(flt(1234567.5), { format: bad }), bad).toBe('1234567.5');
    }
    expect(fmt(int(7), { format: '%d' })).toBe('7');
  });
});

describe('printed variable: format, conversions i o x X and the defaults', () => {
  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] i: flags, width and precision as minimum digits`, () => {
    expect(i('%i', 42)).toBe('42');
    expect(i('%+i', 5)).toBe('+5');
    expect(i('% i', 5)).toBe(' 5');
    expect(i('%05i', -42)).toBe('-0042');
    expect(i('%5i', 42)).toBe('   42');
    expect(i('%-5i|', 42)).toBe('42   |');
    expect(i('%.3i', 7)).toBe('007');
    // A precision turns the 0 flag off, and precision 0 prints nothing for 0 (C).
    expect(i('%05.3i', 7)).toBe('  007');
    expect(i('%.0i', 0)).toBe('');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] o, x and X, with # for the prefix; negative values keep their sign`, () => {
    expect(i('%o', 8)).toBe('10');
    expect(i('%#o', 8)).toBe('010');
    expect(i('%x', 255)).toBe('ff');
    expect(i('%X', 255)).toBe('FF');
    expect(i('%#x', 255)).toBe('0xff');
    expect(i('%#X', 255)).toBe('0XFF');
    expect(i('%#x', 0)).toBe('0');
    expect(i('%x', -255)).toBe('-ff');
    expect(i('%06x', 255)).toBe('0000ff');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] without format an integer is %i and a float is the shortest text that reads back (ADR 0035)`, () => {
    expect(fmt(int(-5))).toBe('-5');
    expect(fmt(flt(0.5))).toBe('0.5');
    // %g would give 1.23457e+06: no digits are lost.
    expect(fmt(flt(1234567.5))).toBe('1234567.5');
    expect(fmt(flt(0.1 + 0.2))).toBe('0.30000000000000004');
    expect(fmt(flt(3))).toBe('3');
    expect(fmt(flt(0.000001))).toBe('0.000001');
    expect(fmt(flt(1.5e21))).toBe('1.5e+21');
    expect(fmt(flt(1e-7))).toBe('1e-7');
    expect(fmt(flt(-0))).toBe('-0');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] an integer can take a float conversion; a float with an integer conversion is reported`, () => {
    expect(i('%.2f', 3)).toBe('3.00');
    expect(i('%e', 12345)).toBe('1.234500e+04');
    expect(i('%g', 12)).toBe('12');
    expect(i('%.3r', 12345)).toBe('1.23e+04');
    expect(codes(int(3), { format: '%f' })).toEqual([]);
    expect(codes(flt(2.5), { format: '%i' })).toEqual(['rp.printed-variable-format-type']);
    expect(fmt(flt(2.5), { format: '%x' })).toBe('2.5');
    expect(fmt(flt(1234567.5), { format: '%i' })).toBe('1234567.5');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] a duration is a float in seconds`, () => {
    expect(fmt(rp.single('duration', 90.5), { format: '%.1f' })).toBe('90.5');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] width and precision above 100 are limited and reported (ADR 0035)`, () => {
    const r = rp.formatPrintedVariable(flt(1), { format: '%.1000000f' });
    expect(r.messages.map((m) => m.code)).toEqual(['rp.printed-variable-size-limit']);
    expect(r.text).toBe(`1.${'0'.repeat(100)}`);
    expect(fmt(int(1), { format: '%500i' })?.length).toBe(100);
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] INF and NaN`, () => {
    expect(f('%f', Infinity)).toBe('inf');
    expect(f('%E', -Infinity)).toBe('-INF');
    expect(f('%g', NaN)).toBe('nan');
    expect(f('%5.1f', Infinity)).toBe('  inf');
    expect(f('%+f', Infinity)).toBe('+inf');
    expect(f('%05f', Infinity)).toBe('  inf');
  });
});

describe('printed variable: edge cases (NULL, big numbers, negatives)', () => {
  it(`[info§7.30#Derived_PrintedVariable] NULL is ignored: no text, no message`, () => {
    const r = rp.formatPrintedVariable(null, { format: '%d', index: 2 });
    expect(r.text).toBeNull();
    expect(r.parts).toEqual([]);
    expect(r.messages).toEqual([]);
    expect(fmt(rp.single('string', ''))).toBeNull();
    expect(fmt(rp.container('multiple', 'integer', []))).toBeNull();
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] large numbers are exact, with no limit on size`, () => {
    expect(f('%f', 1e300)).toBe(`${BigInt(1e300).toString()}.000000`);
    expect(f('%.0f', 1e21)).toBe('1000000000000000000000');
    expect(i('%i', 9007199254740991)).toBe('9007199254740991');
    expect(i('%x', 9007199254740991)).toBe('1fffffffffffff');
    expect(f('%.20f', 0.1)).toBe('0.10000000000000000555');
    expect(f('%.3g', 123456789012)).toBe('1.23e+11');
  });

  it(`[info§7.30.7#DerivedCharacteristic_PrintedVariable.Attr_format] negative values: sign, zero padding after the sign, negative zero`, () => {
    expect(f('%.1f', -0.04)).toBe('-0.0');
    expect(f('%g', -0)).toBe('-0');
    expect(f('%.2f', -1234.5678)).toBe('-1234.57');
    expect(f('% 7.1f', -2)).toBe('   -2.0');
    expect(f('%e', -0.000123)).toBe('-1.230000e-04');
    expect(f('%.3g', -1234.5)).toBe('-1.23e+03');
    expect(i('%+i', -3)).toBe('-3');
    expect(i('%5i', -42)).toBe('  -42');
  });

  it(`[info§7.30#Derived_PrintedVariable] other base types print as they are`, () => {
    expect(fmt(rp.single('string', 'hello'), { format: '%d' })).toBe('hello');
    expect(fmt(rp.single('identifier', 'RED'))).toBe('RED');
    expect(fmt(rp.bool(true))).toBe('true');
    expect(fmt(rp.bool(false))).toBe('false');
    expect(fmt(rp.single('point', [3, -4]))).toBe('3 -4');
    expect(fmt(rp.single('directedPair', ['A', 'B']))).toBe('A B');
    expect(fmt(rp.single('uri', 'https://example.org/x'))).toBe('https://example.org/x');
    // A uri or file is a control to open it: the part says so (info§7.30).
    expect(rp.formatPrintedVariable(rp.single('uri', 'https://example.org/x')).parts).toEqual([
      { text: 'https://example.org/x', kind: 'uri' },
    ]);
    expect(rp.formatPrintedVariable(rp.single('file', 'a.pdf')).parts[0]?.kind).toBe('file');
  });
});

describe('printed variable: base, index, power-form, delimiter, field, mapping-indicator', () => {
  it(`[info§7.30.8#DerivedCharacteristic_PrintedVariable.Attr_base] base sets the number base of the i conversion (default 10)`, () => {
    expect(fmt(int(10), { format: '%i', base: 2 })).toBe('1010');
    expect(fmt(int(255), { format: '%i', base: 16 })).toBe('ff');
    expect(fmt(int(35), { format: '%i', base: 36 })).toBe('z');
    expect(fmt(int(-5), { format: '%i', base: 2 })).toBe('-101');
    expect(fmt(int(8), { base: 8 })).toBe('10');
    expect(fmt(int(10), { format: '%08i', base: 2 })).toBe('00001010');
    expect(fmt(int(255), { format: '%i' })).toBe('255');
  });

  it(`[info§7.30.8#DerivedCharacteristic_PrintedVariable.Attr_base] a base outside 2 to 36 is reported and 10 is used; a float ignores the base`, () => {
    expect(codes(int(10), { base: 1 })).toEqual(['rp.printed-variable-bad-base']);
    expect(fmt(int(10), { base: 37 })).toBe('10');
    expect(codes(int(10), { base: 2.5 })).toEqual(['rp.printed-variable-bad-base']);
    expect(fmt(flt(2.5), { base: 2 })).toBe('2.5');
    expect(fmt(int(255), { format: '%x', base: 2 })).toBe('ff');
  });

  const ordered = rp.container('ordered', 'identifier', ['A', 'B', 'C']);
  it(`[info§7.30.9#DerivedCharacteristic_PrintedVariable.Attr_index] index (1-based) picks one value of an ordered container`, () => {
    expect(fmt(ordered, { index: 1 })).toBe('A');
    expect(fmt(ordered, { index: 3 })).toBe('C');
    expect(fmt(ordered)).toBe('A;B;C');
  });

  it(`[info§7.30.9#DerivedCharacteristic_PrintedVariable.Attr_index] an index out of range is ignored and reported; other cardinalities do not use it`, () => {
    for (const index of [0, 4, -1, 1.5]) {
      const r = rp.formatPrintedVariable(ordered, { index });
      expect(r.text, String(index)).toBeNull();
      expect(r.messages.map((m) => m.code)).toEqual(['rp.printed-variable-index-range']);
    }
    const multi = rp.container('multiple', 'identifier', ['A', 'B']);
    expect(fmt(multi, { index: 2 })).toBe('A;B');
    expect(codes(multi, { index: 2 })).toEqual(['rp.printed-variable-index-ignored']);
    expect(fmt(int(5), { index: 2 })).toBe('5');
  });

  it(`[info§7.30.10#DerivedCharacteristic_PrintedVariable.Attr_power-form] power-form turns the exponent of a scientific result into "x 10 to the power n"`, () => {
    expect(fmt(flt(1234567), { format: '%g', powerForm: true })).toBe('1.23457 × 10⁶');
    expect(fmt(flt(0.00001), { format: '%g', powerForm: true })).toBe('1 × 10⁻⁵');
    // The default form has an exponent only beyond 1e21 and below 1e-6.
    expect(fmt(flt(1.5e21), { powerForm: true })).toBe('1.5 × 10²¹');
    expect(fmt(flt(1e-7), { powerForm: true })).toBe('1 × 10⁻⁷');
    // Also an integer that was formatted with e.
    expect(fmt(int(1500), { format: '%.1e', powerForm: true })).toBe('1.5 × 10³');
    expect(fmt(flt(-1234567), { format: '%.2e', powerForm: true })).toBe('-1.23 × 10⁶');
    expect(fmt(flt(1.5e100), { format: '%E', powerForm: true })).toBe('1.500000 × 10¹⁰⁰');
    const parts = rp.formatPrintedVariable(flt(1234567), { format: '%g', powerForm: true }).parts;
    expect(parts).toEqual([{ text: '1.23457 × 10' }, { text: '⁶', superscript: true }]);
  });

  it(`[info§7.30.10#DerivedCharacteristic_PrintedVariable.Attr_power-form] without power-form the e form stays; fixed results and integers are unchanged`, () => {
    expect(fmt(flt(1234567), { format: '%g', powerForm: false })).toBe('1.23457e+06');
    expect(fmt(flt(1.5e21))).toBe('1.5e+21');
    expect(fmt(flt(1234567), { format: '%.1f', powerForm: true })).toBe('1234567.0');
    expect(fmt(flt(12), { powerForm: true })).toBe('12');
    expect(fmt(int(1234567), { powerForm: true })).toBe('1234567');
  });

  it(`[info§7.30.12#DerivedCharacteristic_PrintedVariable.Attr_delimiter] delimiter joins the values of ordered and multiple containers (default ";")`, () => {
    const multi = rp.container('multiple', 'integer', [3, 1, 2]);
    expect(fmt(multi)).toBe('3;1;2');
    expect(fmt(multi, { delimiter: ', ' })).toBe('3, 1, 2');
    expect(fmt(multi, { delimiter: '' })).toBe('312');
    expect(
      fmt(rp.container('ordered', 'float', [0.5, 2]), { delimiter: ' | ', format: '%.2f' }),
    ).toBe('0.50 | 2.00');
  });

  const record = rp.record({
    a: { baseType: 'integer', value: 1 },
    b: { baseType: 'float', value: 2.5 },
    c: { baseType: 'string', value: 'x' },
  });
  it(`[info§7.30.12#DerivedCharacteristic_PrintedVariable.Attr_delimiter] a record prints name, indicator and value joined with the delimiter`, () => {
    expect(fmt(record)).toBe('a=1;b=2.5;c=x');
    expect(fmt(record, { delimiter: ', ' })).toBe('a=1, b=2.5, c=x');
    expect(fmt(record, { format: '%.2f' })).toBe('a=1.00;b=2.50;c=x');
  });

  it(`[info§7.30.13#DerivedCharacteristic_PrintedVariable.Attr_mapping-indicator] mapping-indicator sits between field name and value (default "=")`, () => {
    expect(fmt(record, { mappingIndicator: ': ' })).toBe('a: 1;b: 2.5;c: x');
    expect(fmt(record, { mappingIndicator: ' -> ', delimiter: '\n' })).toBe(
      'a -> 1\nb -> 2.5\nc -> x',
    );
  });

  it(`[info§7.30.11#DerivedCharacteristic_PrintedVariable.Attr_field] field prints the value of one field, formatted by its own type`, () => {
    expect(fmt(record, { field: 'b' })).toBe('2.5');
    expect(fmt(record, { field: 'a', format: '%03i' })).toBe('001');
    expect(fmt(record, { field: 'c', format: '%d' })).toBe('x');
    const missing = rp.formatPrintedVariable(record, { field: 'zz' });
    expect(missing.text).toBeNull();
    expect(missing.messages.map((m) => m.code)).toEqual(['rp.printed-variable-field-missing']);
    // Other cardinalities do not use field.
    expect(fmt(int(3), { field: 'a' })).toBe('3');
  });
});

describe('printed variable: from the element (variable references in base and index)', () => {
  const el = (attrs: string) =>
    parseDocument(`<qti-printed-variable xmlns="${QTI_ASI_NAMESPACE}" identifier="V" ${attrs}/>`)
      .root;
  const values =
    (map: Record<string, rp.Value>) =>
    (id: string): rp.Value | undefined =>
      map[id];

  it(`[info§7.30#Derived_PrintedVariable] reads every attribute of the element and prints the variable it names`, () => {
    const r = rp.renderPrintedVariable(
      el('format="%.1f" delimiter=", " power-form="true"'),
      values({ V: rp.container('multiple', 'float', [1.25, 2]) }),
    );
    expect(r.text).toBe('1.2, 2.0');
    const missing = rp.renderPrintedVariable(el(''), values({}));
    expect(missing.text).toBeNull();
  });

  it(`[info§7.30.8#DerivedCharacteristic_PrintedVariable.Attr_base] base and index may name an integer variable (IntegerOrVariableRef)`, () => {
    const vals = values({
      V: int(255),
      B: int(16),
      I: int(2),
      L: rp.container('ordered', 'identifier', ['x', 'y']),
    });
    expect(rp.renderPrintedVariable(el('format="%i" base="B"'), vals).text).toBe('ff');
    const list = rp.renderPrintedVariable(
      parseDocument(`<qti-printed-variable xmlns="${QTI_ASI_NAMESPACE}" identifier="L" index="I"/>`)
        .root,
      vals,
    );
    expect(list.text).toBe('y');
  });

  it(`[info§7.30.9#DerivedCharacteristic_PrintedVariable.Attr_index] a reference that is no integer variable is reported and the attribute is left out`, () => {
    const r = rp.renderPrintedVariable(el('base="NOPE"'), values({ V: int(10) }));
    expect(r.text).toBe('10');
    expect(r.messages.map((m) => m.code)).toEqual(['rp.printed-variable-unresolved']);
  });
});
