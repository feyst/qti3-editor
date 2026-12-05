// The Test score sheet on the standard test score (ADR 0046 §6, kaart.md §6). Spec: info§2.9
// (outcome processing), info§7.39 (test variables, weight), info§5.157 (test feedback);
// skipped items count in the maximum (ADR 0036). Every written test is checked against the XSD.
import { parseDocument, parseItem, rp, validate, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Rules">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-assessment-item-ref identifier="q3" href="q3.xml"/>
      <qti-assessment-item-ref identifier="q4" href="q4.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="R" href="extra.xml"/>
    <qti-assessment-section identifier="C" title="Section C" visible="true">
      <qti-assessment-item-ref identifier="q5" href="q5.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const item = (id: string): XmlElement =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>a</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="a">A</qti-simple-choice>
      <qti-simple-choice identifier="b">B</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`).root;

const ITEMS = Object.fromEntries(
  ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].map((q) => [`${q}.xml`, item(q)]),
);
const SECTION_R = parseDocument(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="${NS}" identifier="R" title="Extra" visible="true">
  <qti-assessment-item-ref identifier="q6" href="q6.xml"/>
</qti-assessment-section>`).root;

const written: Record<string, string> = {};
function expectValid(doc: T.TestDocument): string {
  const xml = T.writeTestDocument(doc);
  written[
    `${expect.getState().currentTestName ?? 'test'} #${String(Object.keys(written).length)}`
  ] = xml;
  expect(validate(doc).filter((p) => p.severity === 'error')).toEqual([]);
  return xml;
}
const open = () => T.readTestDocument(TEST);
const at = (doc: T.TestDocument, id: string) => {
  const p = T.pathOfIdentifier(doc, id);
  if (!p) throw new Error(`no ${id}`);
  return p;
};

describe('test score', () => {
  it('an empty test score, then percent with feedback at the end, valid and read back', () => {
    let doc = open();
    expect(T.readScore(doc)).toMatchObject({ kind: 'sum', empty: true });
    doc = T.setScore(doc, {
      kind: 'percent',
      weighted: false,
      categories: [],
      feedback: [
        { threshold: 50, identifier: 'FB_1', title: 'Passed' },
        { threshold: 80, identifier: 'FB_2', title: 'Very good' },
      ],
    }).doc;
    const xml = expectValid(doc);
    expect(xml).toContain('identifier="PERCENT"');
    expect(xml).toContain('<qti-test-feedback');
    const back = T.readScore(doc);
    expect(back?.kind).toBe('percent');
    expect(back?.feedback.map((f) => f.threshold)).toEqual([80, 50]);
  });

  it('the first weight makes the score weighted, removing the last one undoes that', () => {
    let doc = T.setScore(open(), {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [],
    }).doc;
    doc = T.setWeight(doc, at(doc, 'q1'), 2).doc;
    expect(T.readScore(doc)?.weighted).toBe(true);
    expect(T.itemWeights(doc).find((w) => w.identifier === 'q1')?.weight).toBe(2);
    expectValid(doc);
    doc = T.setWeight(doc, at(doc, 'q1'), null).doc;
    expect(T.readScore(doc)?.weighted).toBe(false);
  });

  it('a score per category, and own rules are recognised', () => {
    let doc = T.setNodeAttribute(open(), at(open(), 'q1'), 'category', 'algebra').doc;
    expect(T.categoriesOf(doc)).toEqual(['algebra']);
    doc = T.setScore(doc, {
      kind: 'sum',
      weighted: false,
      categories: ['algebra'],
      feedback: [],
    }).doc;
    expect(expectValid(doc)).toContain('identifier="CATEGORY_algebra"');
    const own = T.readTestDocument(
      T.writeTestDocument(doc)
        .replace('<qti-sum>', '<qti-max>')
        .replace('</qti-sum>', '</qti-max>'),
    );
    expect(T.readScore(own)).toBeNull();
  });

  it('skipped questions still count in the maximum (ADR 0036)', () => {
    const plain = T.readTestDocument(
      TEST.replace('<qti-assessment-section-ref identifier="R" href="extra.xml"/>', ''),
    );
    let doc = T.setScore(plain, { kind: 'sum', weighted: false, categories: [], feedback: [] }).doc;
    doc = T.setRule(doc, at(doc, 'A'), 0, {
      kind: 'branch-rule',
      condition: { outcome: 'SCORE_A', op: 'lt', value: 2 },
      target: 'C',
    }).doc;
    const run = rp.runTest(doc.root, {
      items: ITEMS,
      answer: (id) => (id === 'q1' ? 'right' : 'wrong'),
    });
    expect(run.items.filter((i) => i.status === 'skipped').map((i) => i.identifier)).toEqual([
      'q3',
      'q4',
    ]);
    expect(run.outcomes['SCORE']).toMatchObject({ value: 1 });
    expect(run.outcomes['MAXSCORE']).toMatchObject({ value: 5 });
  });

  it('questions in a section file count in the maximum too (info§7.5)', () => {
    let doc = T.setScore(open(), {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [],
    }).doc;
    doc = T.setRule(doc, at(doc, 'A'), 0, {
      kind: 'branch-rule',
      condition: { outcome: 'SCORE_A', op: 'lt', value: 2 },
      target: 'C',
    }).doc;
    const run = rp.runTest(doc.root, {
      items: ITEMS,
      sections: { 'extra.xml': SECTION_R },
      answer: (id) => (id === 'q1' ? 'right' : 'wrong'),
    });
    expect(run.items.find((i) => i.identifier === 'q6')?.status).toBe('skipped');
    expect(run.outcomes['MAXSCORE']).toMatchObject({ value: 6 });
  });
});

describe('XSD (ASI 3.0.1, libxml2)', () => {
  it('every test written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(2);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
