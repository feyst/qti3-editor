// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../test/helpers';
import {
  interpretationOf,
  mappingTotals,
  setInterpretation,
  setMappingTotal,
} from './responseDecl';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="r" title="R" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
    <qti-mapping default-value="0"><qti-map-entry map-key="A" mapped-value="1"/></qti-mapping>
  </qti-response-declaration>
  <qti-response-declaration identifier="POINT" cardinality="single" base-type="point">
    <qti-area-mapping default-value="0"><qti-area-map-entry shape="circle" coords="10,10,5" mapped-value="1"/></qti-area-mapping>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="0">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`;

describe('meanings and totals of a response declaration (scoring.md sections 3 and 4)', () => {
  it('interpretation on the correct answer (info§5.35.1); null without a pre-filled answer (info§5.41.1)', () => {
    const item = parseItem(ITEM);
    expect(interpretationOf(item.root, 'RESPONSE', 'qti-correct-response')).toBe('');
    expect(interpretationOf(item.root, 'RESPONSE', 'qti-default-value')).toBeNull();
    expect(setInterpretation(item.root, 'RESPONSE', 'qti-default-value', 'x')).toBe(false);
    expect(setInterpretation(item.root, 'RESPONSE', 'qti-correct-response', ' A only ')).toBe(true);
    expect(interpretationOf(item.root, 'RESPONSE', 'qti-correct-response')).toBe('A only');
    setInterpretation(item.root, 'RESPONSE', 'qti-correct-response', '');
    expect(serializeItem(item)).not.toContain('interpretation');
  });

  it('bounds on qti-mapping (info§5.88.1, §5.88.2, §5.88.3) and qti-area-mapping (info§5.5.1, §5.5.2, §5.5.3), XSD-valid', async () => {
    const item = parseItem(ITEM);
    expect(mappingTotals(item.root, 'RESPONSE')?.boundsOffered).toBe(true);
    expect(mappingTotals(item.root, 'POINT')).toMatchObject({
      kind: 'qti-area-mapping',
      boundsOffered: true,
    });
    expect(setMappingTotal(item.root, 'RESPONSE', 'lower-bound', '0')).toBe(true);
    expect(setMappingTotal(item.root, 'RESPONSE', 'upper-bound', '2.5')).toBe(true);
    expect(setMappingTotal(item.root, 'RESPONSE', 'upper-bound', 'lots')).toBe(false);
    expect(setMappingTotal(item.root, 'POINT', 'lower-bound', '-1')).toBe(true);
    expect(setMappingTotal(item.root, 'POINT', 'default-value', '')).toBe(true);
    expect(setMappingTotal(item.root, 'SCORE', 'lower-bound', '0')).toBe(false);
    expect(mappingTotals(item.root, 'RESPONSE')).toMatchObject({
      lowerBound: '0',
      upperBound: '2.5',
      defaultValue: '0',
    });
    const xml = serializeItem(item);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(doc.querySelector('qti-area-mapping')?.hasAttribute('default-value')).toBe(false);
    expect(doc.querySelector('qti-area-mapping')?.getAttribute('lower-bound')).toBe('-1');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});
