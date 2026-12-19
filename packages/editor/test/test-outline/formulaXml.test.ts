// Formula bar to XML and back, for the expression attributes the matrix lists (rp-expressies): the formula the
// author types is parsed, written as the expression in outcome processing (a test) or in response processing
// (an item), checked against the ASI 3.0.1 XSD and read back to the same formula. Spec: info§5 (expressions),
// info§2.9 (outcome processing), info§2.11.2 (group F only in outcome processing, EXPR-02).
import {
  childElements,
  getAttribute,
  parseItem,
  serializeItem,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { parseFormula, testOutline as T, trEn } from '../../src';
import { rpElement, setResponseProcessing } from '../../src/scoring/rules';
import { readRules } from '../../src/scoring/rules';
import type { Rule } from '../../src/scoring/ruleTypes';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Formulas">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="Section" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="OUT" cardinality="single" base-type="float"/>
  <qti-item-body><p>x</p></qti-item-body>
</qti-assessment-item>`;

const f = (src: string) => parseFormula(src, false, trEn);

const descendants = (node: XmlNode, name: string): XmlElement[] =>
  node.kind !== 'element'
    ? []
    : [
        ...(node.name === name ? [node] : []),
        ...childElements(node).flatMap((c) => descendants(c, name)),
      ];

interface Case {
  /** The spec paragraph the attribute comes from. */
  spec: string;
  formula: string;
  element: string;
  attributes: Record<string, string>;
  /** The expression is group F (outcome processing only). */
  testOnly?: boolean;
}

const CASES: Case[] = [
  {
    spec: 'info§5.4.1, info§5.4.2 qti-any-n min, max',
    formula: 'ANYN(TRUE, FALSE, RESPONSE, min: 1, max: 2)',
    element: 'qti-any-n',
    attributes: { min: '1', max: '2' },
  },
  {
    spec: 'info§5.37.1, info§5.37.2 qti-custom-operator class, definition',
    formula:
      'CUSTOM(RESPONSE, class: "org.example.Bonus", definition: "https://example.org/bonus")',
    element: 'qti-custom-operator',
    attributes: { class: 'org.example.Bonus', definition: 'https://example.org/bonus' },
  },
  {
    spec: 'info§5.53.1 qti-field-value field-identifier',
    formula: 'FIELD(RESPONSE, field-identifier: testIdentifier)',
    element: 'qti-field-value',
    attributes: { 'field-identifier': 'testIdentifier' },
  },
  {
    spec: 'info§5.72.1 qti-index n',
    formula: 'INDEX(RESPONSE, n: 2)',
    element: 'qti-index',
    attributes: { n: '2' },
  },
  {
    spec: 'info§5.104.1 qti-pattern-match pattern',
    formula: 'PATTERNMATCH(RESPONSE, pattern: "[A-Z][a-z]+")',
    element: 'qti-pattern-match',
    attributes: { pattern: '[A-Z][a-z]+' },
  },
  {
    spec: 'info§7.28.1-5 qti-outcome-maximum outcome-identifier, weight-identifier, section-identifier, include-category, exclude-category',
    formula:
      'OUTCOMEMAX(outcome-identifier: SCORE, weight-identifier: W, section-identifier: S1, include-category: core, exclude-category: extra)',
    element: 'qti-outcome-maximum',
    attributes: {
      'outcome-identifier': 'SCORE',
      'weight-identifier': 'W',
      'section-identifier': 'S1',
      'include-category': 'core',
      'exclude-category': 'extra',
    },
    testOnly: true,
  },
  {
    spec: 'info§7.28.1-5 qti-outcome-minimum outcome-identifier, weight-identifier, section-identifier, include-category, exclude-category',
    formula:
      'OUTCOMEMIN(outcome-identifier: SCORE, weight-identifier: W, section-identifier: S1, include-category: core, exclude-category: extra)',
    element: 'qti-outcome-minimum',
    attributes: {
      'outcome-identifier': 'SCORE',
      'weight-identifier': 'W',
      'section-identifier': 'S1',
      'include-category': 'core',
      'exclude-category': 'extra',
    },
    testOnly: true,
  },
  {
    spec: 'info§7.39.1, info§7.39.3-6 qti-test-variables variable-identifier, weight-identifier, section-identifier, exclude-category, base-type',
    formula:
      'TESTVARIABLES(variable-identifier: SCORE, weight-identifier: W, section-identifier: S1, exclude-category: extra, base-type: float)',
    element: 'qti-test-variables',
    attributes: {
      'variable-identifier': 'SCORE',
      'weight-identifier': 'W',
      'section-identifier': 'S1',
      'exclude-category': 'extra',
      'base-type': 'float',
    },
    testOnly: true,
  },
  {
    spec: 'info§7.47.2 qti-variable weight-identifier',
    formula: 'VARIABLE(SCORE, weight-identifier: W)',
    element: 'qti-variable',
    attributes: { identifier: 'SCORE', 'weight-identifier': 'W' },
    testOnly: true,
  },
];

const written: Record<string, string> = {};

function ruleOf(doc: XmlElement): Rule | undefined {
  const rp =
    childElements(doc, 'qti-outcome-processing')[0] ??
    childElements(doc, 'qti-response-processing')[0];
  return readRules(rp)[0];
}

describe('formula to XML and back: expression attributes in outcome processing (a test) and response processing (an item)', () => {
  it.each(CASES)('$spec: test', ({ spec, formula, element, attributes }) => {
    const x = f(formula);
    const doc = T.writeOwnRules(T.readTestDocument(TEST), [T.newRule('set', 'OUT', x)]);
    const xml = T.writeTestDocument(doc);
    written[`test ${spec}`] = xml;
    const back = T.readTestDocument(xml);
    const el = descendants(back.root, element)[0];
    expect(el, element).toBeDefined();
    for (const [name, value] of Object.entries(attributes))
      expect(el && getAttribute(el, name), name).toBe(value);
    const rule = ruleOf(back.root);
    expect(rule?.t === 'set' ? [rule.x?.q, rule.x?.a] : null).toEqual([x.q, x.a]);
  });

  it.each(CASES.filter((c) => c.testOnly !== true))(
    '$spec: item',
    ({ spec, formula, element, attributes }) => {
      const x = f(formula);
      const item = parseItem(ITEM);
      setResponseProcessing(item.root, rpElement([{ u: 'u1', t: 'set', id: 'OUT', x }]));
      const xml = serializeItem(item);
      written[`item ${spec}`] = xml;
      const back = parseItem(xml);
      const el = descendants(back.root, element)[0];
      expect(el, element).toBeDefined();
      for (const [name, value] of Object.entries(attributes))
        expect(el && getAttribute(el, name), name).toBe(value);
      const rule = ruleOf(back.root);
      expect(rule?.t === 'set' ? [rule.x?.q, rule.x?.a] : null).toEqual([x.q, x.a]);
    },
  );

  it('info§5.87.1 qti-lookup-outcome-value identifier: Look up writes the target outcome', () => {
    const doc = T.writeOwnRules(T.readTestDocument(TEST), [
      T.newRule('lookup', 'GRADE', f('SCORE')),
    ]);
    const xml = T.writeTestDocument(doc);
    written['info§5.87.1 lookup-outcome-value'] = xml;
    const el = descendants(T.readTestDocument(xml).root, 'qti-lookup-outcome-value')[0];
    expect(el && getAttribute(el, 'identifier')).toBe('GRADE');
  });

  it('[asi-3.0.1] is XSD-valid (one batch)', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(12);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
