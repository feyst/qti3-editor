import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { itemMaximum } from './itemMaximum';

const NS = QTI_ASI_NAMESPACE;
const item = (name: string, decl: string, template = true): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="${name}" title="${name}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  ${decl}
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  ${template ? `<qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/>` : ''}
</qti-assessment-item>`;

const test = parseDocument(
  `<qti-assessment-test xmlns="${NS}" identifier="t" title="t"><qti-test-part identifier="P" navigation-mode="nonlinear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true"><qti-assessment-item-ref identifier="A" href="a.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`,
).root;

const submitOf = (xml: string): ReturnType<rp.TestSession['submit']> =>
  rp
    .createTestSession(test, { items: { 'a.xml': parseItem(xml).root } })
    .submit({ RESPONSE: rp.single('identifier', 'A') });

describe('highest score of the answered question in Try the test', () => {
  it('[info§4.5.7] a template question has a maximum from its normal-maximum, no MAXSCORE needed', () => {
    const res = submitOf(
      item(
        'A',
        '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="2"/>',
      ),
    );
    expect(res.attempt?.outcomes['MAXSCORE']).toBeUndefined();
    expect(itemMaximum(res)).toBe(2);
  });

  it('falls back on the MAXSCORE the question sets itself', () => {
    const res = submitOf(
      item(
        'A',
        `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/><qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>4</qti-value></qti-default-value></qti-outcome-declaration>`,
      ),
    );
    expect(itemMaximum(res)).toBe(4);
  });

  it('[info§2.11.2.7] is null with neither', () => {
    const res = submitOf(
      item(
        'A',
        '<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>',
      ),
    );
    expect(itemMaximum(res)).toBeNull();
  });
});
