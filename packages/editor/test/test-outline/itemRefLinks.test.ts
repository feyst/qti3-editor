// Variable names… and Template values… of an item in the test (ADR 0054 section 2, kaart.md §7).
// Spec: info§7.48 (qti-variable-mapping), info§5.152 (qti-template-default), info§5.6.12-14
// (their place in qti-assessment-item-ref). Every written test is checked against the XSD.
import { describe, expect, it } from 'vitest';
import { parseFormula, printFormula, testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Links">
  <qti-outcome-declaration identifier="START" cardinality="single" base-type="float"/>
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml">
        <qti-weight identifier="WEIGHT" value="2"/>
        <qti-template-default template-identifier="Z"><qti-variable identifier="START"/></qti-template-default>
      </qti-assessment-item-ref>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

/** The path of the one item ref (paths count every child node). */
const AT = T.itemWeights(T.readTestDocument(TEST))[0]?.path ?? [];
const names = (doc: T.TestDocument): string[] => {
  const el = T.elementAt(doc, AT);
  return (el?.children ?? []).flatMap((c) => (c.kind === 'element' ? [c.name] : []));
};

describe('links of an item ref (ADR 0054 section 2)', () => {
  it('variable names: written before the weight (info§5.6.12-13), read back, removed when empty', async () => {
    const doc = T.readTestDocument(TEST);
    const r = T.setVariableMappings(doc, AT, [{ source: 'SCORE', target: 'SCORE_A' }]);
    expect(r.changed).toBe(true);
    expect(T.variableMappings(r.doc, AT)).toEqual([{ source: 'SCORE', target: 'SCORE_A' }]);
    expect(names(r.doc)).toEqual(['qti-variable-mapping', 'qti-weight', 'qti-template-default']);
    const xml = T.writeTestDocument(r.doc);
    expect((await validateXsd({ links: xml }))['links']?.errors ?? []).toEqual([]);
    expect(T.variableMappings(T.setVariableMappings(r.doc, AT, []).doc, AT)).toEqual([]);
  });

  it('template values: an expression of the test after the weight (info§5.6.14, info§5.152), read back as a formula', async () => {
    const doc = T.readTestDocument(TEST);
    const read = T.templateDefaults(doc, AT);
    expect(read.map((t) => t.identifier)).toEqual(['Z']);
    expect(read[0]?.expr ? printFormula(read[0].expr) : null).toBe('START');
    const r = T.setTemplateDefaults(doc, AT, [
      ...read,
      { identifier: 'N', expr: parseFormula('START + 1') },
    ]);
    expect(names(r.doc)).toEqual(['qti-weight', 'qti-template-default', 'qti-template-default']);
    const xml = T.writeTestDocument(r.doc);
    expect(xml).toMatch(
      /<qti-template-default template-identifier="N">\s*<qti-sum>\s*<qti-variable identifier="START"\/>/,
    );
    const back = T.templateDefaults(r.doc, AT)[1];
    expect(back?.expr ? printFormula(back.expr) : null).toBe('START + 1');
    expect((await validateXsd({ links: xml }))['links']?.errors ?? []).toEqual([]);
    expect(names(T.setTemplateDefaults(r.doc, AT, []).doc)).toEqual(['qti-weight']);
  });

  it('not an item ref: nothing changes', () => {
    const doc = T.readTestDocument(TEST);
    expect(
      T.setVariableMappings(doc, AT.slice(0, -1), [{ source: 'a', target: 'b' }]).changed,
    ).toBe(false);
  });
});
