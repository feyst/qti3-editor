// Declarations written from the Scoring and Test › Variables panels (matrix group item): cardinality and normal
// minimum of an outcome in an item, and `variable-identifier-ref` of a test outcome. Spec: info§4.5 (outcome
// declaration), info§2.9. The XML is read back and checked against the ASI 3.0.1 XSD (one batch).
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { readDeclarations, writeDeclaration, type Declaration } from '../src/scoring/outcomes';
import { testOutline as T } from '../src';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>x</p></qti-item-body>
</qti-assessment-item>`;
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const written: Record<string, string> = {};

describe('outcome declarations (info§4.5): what the variables panels write', () => {
  it.each(['single', 'multiple', 'ordered'])(
    'info§4.5.2 qti-outcome-declaration cardinality %s: New result in an item',
    (cardinality) => {
      const item = parseItem(ITEM);
      writeDeclaration(item.root, {
        kind: 'outcome',
        id: 'LEVELS',
        baseType: 'identifier',
        cardinality,
        defaultValues: null,
      });
      const xml = serializeItem(item);
      written[`item cardinality ${cardinality}`] = xml;
      const back = readDeclarations(parseItem(xml).root).find((d) => d.id === 'LEVELS');
      expect(back).toMatchObject({ cardinality, baseType: 'identifier' });
    },
  );

  it('info§4.5.8 qti-outcome-declaration normal-minimum: Scoring › Variables › Normal minimum', () => {
    const item = parseItem(ITEM);
    const score = readDeclarations(item.root).find((d) => d.id === 'SCORE');
    if (!score) throw new Error('no SCORE');
    writeDeclaration(item.root, { ...score, normalMinimum: '-1', normalMaximum: '4' });
    const xml = serializeItem(item);
    written['item normal-minimum'] = xml;
    expect(xml).toMatch(/<qti-outcome-declaration[^>]*normal-minimum="-1"/);
    expect(readDeclarations(parseItem(xml).root).find((d) => d.id === 'SCORE')).toMatchObject({
      normalMinimum: '-1',
      normalMaximum: '4',
    });
  });

  it('info§4.5.11 qti-outcome-declaration variable-identifier-ref: Test › Rules › Variables › Refers to', () => {
    let doc = T.readTestDocument(TEST);
    doc = T.addVariable(doc, 'outcome', 'TOTAL', 'float', 'single').doc;
    const total = readDeclarations(doc.root).find((d) => d.id === 'TOTAL');
    if (!total) throw new Error('no TOTAL');
    doc = T.saveVariable(doc, 'TOTAL', { ...total, variableIdentifierRef: 'SCORE' }).doc;
    const xml = T.writeTestDocument(doc);
    written['test variable-identifier-ref'] = xml;
    const back = T.readTestDocument(xml);
    expect(readDeclarations(back.root).find((d) => d.id === 'TOTAL')).toMatchObject({
      variableIdentifierRef: 'SCORE',
    });
    // empty again: the attribute goes
    const now = readDeclarations(back.root).find((d) => d.id === 'TOTAL') ?? total;
    const rest: Declaration = { ...now };
    Reflect.deleteProperty(rest, 'variableIdentifierRef');
    const cleared = T.saveVariable(back, 'TOTAL', rest).doc;
    expect(T.writeTestDocument(cleared)).not.toContain('variable-identifier-ref');
  });

  it('is XSD-valid (one batch)', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(4);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
