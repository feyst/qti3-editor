// @vitest-environment jsdom
// ADR 0029 section 3, addendum (lead 2026-12-12): when the editor writes a response processing
// template, SCORE carries normal-maximum, so a test's qti-outcome-maximum knows the item
// (info§2.11.2.7) and an export has the maximum Try the test shows. An imported item nobody
// changes keeps its XML as it was.
import { parseItem, rp, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, standardScoringOf, writeItem } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const imported = (mapping = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="T" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>${mapping}
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="2">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
      <qti-simple-choice identifier="B">b</qti-simple-choice>
      <qti-simple-choice identifier="C">c</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="${rp.RPTEMPLATE_BASE}${mapping ? 'map_response' : 'match_correct'}.xml"/>
</qti-assessment-item>`);

const scoreDecl = (xml: string): Element | null =>
  new DOMParser()
    .parseFromString(xml, 'application/xml')
    .querySelector('qti-outcome-declaration[identifier="SCORE"]');

describe('normal-maximum on SCORE with a template (ADR 0029 section 3 addendum, info§2.11.2.7)', () => {
  it('[asi-3.0.1:qti-outcome-declaration/@normal-maximum] match_correct written by the editor: 1', async () => {
    const item = imported();
    const xml = serializeItem(standardScoringOf(item, initialDoc(item)));
    expect(xml).toContain('match_correct.xml');
    expect(scoreDecl(xml)?.getAttribute('normal-maximum')).toBe('1');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('map_response: the positive points, as many as can be picked; unbounded gives none', () => {
    const item = imported(
      '<qti-mapping default-value="0"><qti-map-entry map-key="A" mapped-value="2"/><qti-map-entry map-key="B" mapped-value="1"/><qti-map-entry map-key="C" mapped-value="0.5"/></qti-mapping>',
    );
    const xml = serializeItem(standardScoringOf(item, initialDoc(item)));
    expect(xml).toContain('map_response.xml');
    expect(scoreDecl(xml)?.getAttribute('normal-maximum')).toBe('3');
    const open = imported(
      '<qti-mapping default-value="1"><qti-map-entry map-key="A" mapped-value="2"/></qti-mapping>',
    );
    const unbounded = serializeItem(standardScoringOf(open, initialDoc(open)));
    expect(scoreDecl(unbounded)?.hasAttribute('normal-maximum')).toBe(false);
  });

  it('[asi-3.0.1:qti-outcome-declaration/@normal-maximum] a maximum of 0 writes no attribute (info§4.5.7: a positive value)', () => {
    const zero = imported(
      '<qti-mapping default-value="0"><qti-map-entry map-key="A" mapped-value="0"/><qti-map-entry map-key="B" mapped-value="-1"/></qti-mapping>',
    );
    const xml = serializeItem(standardScoringOf(zero, initialDoc(zero)));
    expect(xml).toContain('map_response.xml');
    expect(scoreDecl(xml)?.hasAttribute('normal-maximum')).toBe(false);
  });

  it('an imported item nobody changes keeps its SCORE as it was', () => {
    const item = imported();
    const xml = serializeItem(writeItem(item, initialDoc(item)));
    expect(scoreDecl(xml)?.outerHTML).toBe(scoreDecl(serializeItem(item))?.outerHTML);
    expect(xml).toContain('match_correct.xml');
    expect(scoreDecl(xml)?.hasAttribute('normal-maximum')).toBe(false);
  });
});
