import { describe, expect, it } from 'vitest';
import { createItem, parseDocument, setAttribute } from '../../src';
import { checkSerializable, isSerializable, validate } from '../../src/validation';
import { loadExamples } from '../helpers/examples';
import { basicItem, body, choice, choiceInt, item, resp } from './builders';

const variants = (xml: string): string[] =>
  checkSerializable(parseDocument(xml)).map((p) => p.messageKey.replace('validation.XSD.', ''));

describe('checkSerializable (ADR 0013)', () => {
  it('accepts a valid item and an item made by createItem', () => {
    expect(variants(basicItem())).toEqual([]);
    expect(isSerializable(createItem({ identifier: 'x', title: 'T' }))).toBe(true);
  });

  it('[asi-3.0.1] accepts an incomplete item: an empty choice list is a rule problem, not invalid QTI... except where the XSD demands content', () => {
    // No correct answer, no response processing: XSD-valid, only problems in the list.
    const incomplete = item(resp('RESPONSE', 'single', 'identifier') + body(choiceInt()));
    expect(isSerializable(parseDocument(incomplete))).toBe(true);
    expect(validate(parseDocument(incomplete)).every((p) => p.kind === 'incomplete')).toBe(true);
  });

  it('[info§5.20.8] data-catalog-idref to no id is an xs:IDREF without ID (Xerces), reported as dangling-idref', () => {
    const dangling = item(body('<p data-catalog-idref="c1">t</p>'));
    expect(variants(dangling)).toEqual(['dangling-idref']);
    const ok = item(
      body('<p data-catalog-idref="c1">t</p>') +
        '<qti-catalog-info><qti-catalog id="c1"><qti-card support="glossary-on-screen"><qti-card-entry xml:lang="en"><qti-html-content><p>x</p></qti-html-content></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>',
    );
    expect(variants(ok)).toEqual([]);
  });

  // Each of these is rejected by Xerces (cvc-id.1, cvc-id.2) and accepted by libxml2.
  it('[info§5.20.8] an id used twice is reported as duplicate-id (xs:ID)', () => {
    expect(variants(item(body('<p id="a">x</p><p id="a">y</p>')))).toEqual(['duplicate-id']);
    expect(variants(item(body('<p id="a">x</p><p id="b">y</p>')))).toEqual([]);
  });

  it('[info§5.20.8] an ARIA reference to no id is dangling-idref, per value of an IDREFS list', () => {
    expect(variants(item(body('<p id="a" aria-labelledby="a nowhere">x</p>')))).toEqual([
      'dangling-idref',
    ]);
    expect(variants(item(body('<p id="a" aria-labelledby="a">x</p>')))).toEqual([]);
    expect(variants(item(body('<p aria-details="gone">x</p>')))).toEqual(['dangling-idref']);
  });

  it('[info§5.162.1] a text entry for a response that is not declared is dangling-idref (xs:IDREF to the declaration)', () => {
    const entry = '<p><qti-text-entry-interaction response-identifier="RESPONSE"/></p>';
    expect(variants(item(body(entry)))).toEqual(['dangling-idref']);
    expect(variants(item(resp('RESPONSE', 'single', 'string') + body(entry)))).toEqual([]);
  });

  it('reports a missing required attribute', () => {
    expect(variants(item('<qti-outcome-declaration identifier="S" base-type="float"/>'))).toEqual([
      'missing-attribute',
    ]);
  });

  it('reports enumeration, boolean and integer values', () => {
    expect(
      variants(
        item(
          resp() +
            body(
              `<qti-choice-interaction response-identifier="RESPONSE" shuffle="maybe" max-choices="x" orientation="up">${choice('A')}</qti-choice-interaction>`,
            ),
        ),
      ).sort(),
    ).toEqual(['invalid-boolean', 'invalid-integer', 'invalid-enum-value'].sort());
  });

  it('reports an unknown attribute on an element without extension attributes', () => {
    expect(
      variants(
        item(
          '<qti-outcome-declaration identifier="S" cardinality="single" base-type="float" bogus="1"/>',
        ),
      ),
    ).toEqual(['unknown-attribute']);
  });

  it('reports an invalid identifier', () => {
    expect(variants(item(resp('1bad')))).toEqual(['invalid-identifier']);
  });

  it('reports content that is out of order, unknown or missing', () => {
    expect(variants(item(body('<p>x</p>') + resp()))).toEqual(['unexpected-child']);
    expect(
      variants(
        item(
          resp() +
            body(
              `<qti-choice-interaction response-identifier="RESPONSE"><p>no choices</p></qti-choice-interaction>`,
            ),
        ),
      ),
    ).toContain('unexpected-child');
    expect(
      variants(item(body(`<qti-choice-interaction response-identifier="RESPONSE"/>`))),
    ).toEqual(['incomplete-content']);
  });

  it('reports text where only elements are allowed', () => {
    expect(variants(item('stray text' + body('<p>x</p>')))).toEqual(['unexpected-text']);
  });

  it('reports a root that is not a QTI document element', () => {
    expect(variants('<foo xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"/>')).toEqual([
      'unknown-root',
    ]);
  });

  it('notices a change made through the model API', () => {
    const doc = createItem({ identifier: 'x', title: 'T' });
    setAttribute(doc.root, 'time-dependent', 'perhaps');
    expect(checkSerializable(doc).map((p) => p.messageKey)).toEqual([
      'validation.XSD.invalid-boolean',
    ]);
    expect(checkSerializable(doc)[0]?.kind).toBe('invalid-qti');
  });

  it('[asi-3.0.1] finds no problem in the official examples that the XSD itself accepts', () => {
    // These three fail the XSD themselves (docs/spec-inventaris.md: Validatie werkt, twijfelpunt 9).
    const knownInvalid = new Set([
      'qtiv3-examples/packaging/items/data-attributes.xml',
      'qtiv3-examples/packaging/pci/src/fractions_deps_2.xml',
    ]);
    const bad: string[] = [];
    for (const ex of loadExamples()) {
      const name = ex.name.replace(/^qti-examples\//, '');
      if (knownInvalid.has(name)) continue;
      const problems = checkSerializable(parseDocument(ex.xml));
      if (problems.length > 0)
        bad.push(`${name}: ${problems.map((p) => p.messageKey + ' ' + p.path).join('; ')}`);
    }
    expect(bad).toEqual([]);
  });

  it('does find the known-invalid examples', () => {
    const found = loadExamples().filter((e) =>
      /data-attributes\.xml|fractions_deps_2\.xml/.test(e.name),
    );
    expect(found.length).toBe(2);
    for (const ex of found) expect(isSerializable(parseDocument(ex.xml)), ex.name).toBe(false);
  });
});
