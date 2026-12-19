import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { invalidQtiBaseline, newInvalidQti, type InvalidQtiBaseline } from '../../src/validation';
import { body, choice, choiceInt, correct, item, resp } from './builders';

const L = 'xml:lang="en"';
const base = (bodyInner: string, extra = ''): string =>
  item(resp('RESPONSE', 'single', 'identifier', correct('A')) + body(bodyInner) + extra, L);
const keys = (xml: string, before: string): string[] =>
  newInvalidQti(parseDocument(before), parseDocument(xml)).map((p) => p.messageKey);

// ADR 0013, addendum 2026-12-05: what arrived invalid stays as it was; only what the author's own
// change makes invalid is reported as new.
describe('newInvalidQti: errors the author made, against what arrived invalid', () => {
  const arrived = base(
    `${choiceInt()}<p aria-details="gone" id="a">x</p><p id="a">y</p><p zz-unknown="1">z</p>`,
  );

  it('[ADR 0013 | info§5.20.8] an item that arrived with errors has no new errors while it is unchanged', () => {
    expect(newInvalidQti(parseDocument(arrived), parseDocument(arrived))).toEqual([]);
    expect(invalidQtiBaseline(parseDocument(arrived)).counts).not.toEqual({});
  });

  it('[ADR 0013] is the same error after the file was written and read again', () => {
    const reread = serializeXml(parseDocument(arrived));
    expect(keys(reread, arrived)).toEqual([]);
  });

  it('[ADR 0013 | info§5.20.8] is the same error when content before it shifts its position', () => {
    const shifted = base(
      `<p>one</p><p>two</p>${choiceInt()}<p>three</p><p aria-details="gone" id="a">x</p><p id="a">y</p><p zz-unknown="1">z</p>`,
    );
    expect(keys(shifted, arrived)).toEqual([]);
  });

  it('[ADR 0013 | info§5.20.8] reports an error the change made, and only that one', () => {
    const worse = base(
      `${choiceInt()}<p aria-details="gone" id="a">x</p><p id="a">y</p><p zz-unknown="1">z</p><p aria-labelledby="nowhere">w</p>`,
    );
    expect(keys(worse, arrived)).toEqual(['validation.IDREF-01.dangling']);
  });

  it('[asi-3.0.1 | ADR 0013] reports a new XSD error of the author, such as a choice without identifier', () => {
    const own = base(choiceInt('', choice('A') + '<qti-simple-choice>B</qti-simple-choice>'));
    const fresh = newInvalidQti(parseDocument(base(choiceInt())), parseDocument(own));
    expect(fresh.map((p) => p.messageKey)).toEqual(['validation.XSD.missing-attribute']);
  });

  it('[ADR 0013] counts equal problems: only the surplus is new', () => {
    const before = base('<p id="a">x</p><p id="a">y</p>');
    const after = base('<p id="a">x</p><p id="a">y</p><p id="a">z</p>');
    expect(keys(after, before)).toEqual(['validation.IDREF-01.duplicate-id']);
    expect(keys(before, after)).toEqual([]);
  });

  it('[ADR 0013] an error that was fixed is not reported, and one cause is one report', () => {
    const fixed = base(`${choiceInt()}<p id="a">x</p><p id="b">y</p>`);
    expect(keys(fixed, arrived)).toEqual([]);
    const fresh = newInvalidQti(parseDocument(fixed), parseDocument(arrived));
    // A doubled id is IDREF-01 once, not also XSD.duplicate-id.
    expect(fresh.filter((p) => p.messageKey.includes('duplicate')).map((p) => p.ruleId)).toEqual([
      'IDREF-01',
    ]);
  });

  it('[ADR 0013] the baseline is plain data: it survives JSON and can be asked repeatedly', () => {
    const stored = JSON.parse(
      JSON.stringify(invalidQtiBaseline(parseDocument(arrived))),
    ) as InvalidQtiBaseline;
    expect(newInvalidQti(stored, parseDocument(arrived))).toEqual([]);
    expect(
      newInvalidQti(stored, parseDocument(base(`${choiceInt()}<p aria-details="x">q</p>`))).length,
    ).toBeGreaterThan(0);
  });
});
