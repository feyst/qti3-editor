// Properties › Attributes in the test outline (ADR 0056): `class` and free `data-*` on the test,
// a part, a section, a section ref and an item ref (info§5.4, info§5.152, info§5.6, info§5.8,
// info§5.5). Every written test is checked against the ASI 3.0.1 XSD.
import { describe, expect, it } from 'vitest';
import { attributeSection, testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Attributes">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="S" href="../sections/s.xml"/>
  </qti-test-part>
</qti-assessment-test>`;

const written: Record<string, string> = {};
const open = () => T.readTestDocument(TEST);
const at = (doc: T.TestDocument, id: string) => T.pathOfIdentifier(doc, id) ?? [];

const CASES: ReadonlyArray<[string, string | null]> = [
  ['qti-assessment-test', null],
  ['qti-test-part', 'p1'],
  ['qti-assessment-section', 'A'],
  ['qti-assessment-section-ref', 'S'],
  ['qti-assessment-item-ref', 'q1'],
];

describe('Attributes of the test and its parts write the XML (info§4.4, info§5.159; asi-3.0.1)', () => {
  for (const [element, id] of CASES) {
    it(`asi-3.0.1:${element}/@class and asi-3.0.1:${element}/@data-*: Attributes`, () => {
      let doc = open();
      const path = id === null ? [] : at(doc, id);
      const el = T.elementAt(doc, path);
      if (!el) throw new Error(element);
      expect(el.name).toBe(element);
      // The rows come from the XSD: class, and free data-* (anyAttribute).
      const section = attributeSection({ type: { name: el.name }, attrs: { xml: el } });
      expect(section?.rows.map((r) => r.name)).toContain('class');
      expect(section?.dataAttributes).toBe(true);
      const r = T.setNodeAttributes(doc, path, {
        ...el.attributes,
        class: 'wide calm',
        'data-origin': 'bank-7',
      });
      expect(r.changed).toBe(true);
      expect(r.selected).toEqual(path);
      doc = r.doc;
      const after = T.elementAt(doc, path);
      expect(after?.attributes['class']).toBe('wide calm');
      expect(after?.attributes['data-origin']).toBe('bank-7');
      // The other attributes stay; an empty value takes one away.
      expect(after?.attributes['identifier']).toBe(el.attributes['identifier']);
      const rest = Object.fromEntries(
        Object.entries(after?.attributes ?? {}).filter(([n]) => n !== 'data-origin'),
      );
      doc = T.setNodeAttributes(doc, path, rest).doc;
      expect(T.elementAt(doc, path)?.attributes['data-origin']).toBeUndefined();
      // Nothing to change: unchanged.
      expect(T.setNodeAttributes(doc, path, rest).changed).toBe(false);
      written[element] = T.writeTestDocument(
        T.setNodeAttributes(doc, path, { ...rest, 'data-origin': 'bank-7' }).doc,
      );
    });
  }

  it('every test written above is valid against the XSD', async () => {
    expect(Object.keys(written).length).toBe(CASES.length);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
