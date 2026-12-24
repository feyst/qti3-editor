// Doorloop samenhang 2026-12-12: Try the test said "the maximum was (empty)" when one item was
// scored with a response processing template. Such an item has no normal-maximum on SCORE, and the
// test's qti-outcome-maximum is NULL as soon as one item has none (info§2.11.2.7). The try runs the
// items with the maximum the editor computes (ADR 0029 section 3); the item itself is not changed.
import {
  parseItem,
  parseXml,
  QTI_ASI_NAMESPACE,
  rp,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { withComputedMaximum } from '../../src';

const NS = QTI_ASI_NAMESPACE;

const templateItem = (id: string): XmlElement =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="${id}" title="t" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`).root;

const test = rp.writeTestScore(
  parseXml(`<qti-assessment-test xmlns="${NS}" identifier="t" title="T">
  <qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`).root,
  { kind: 'sum', weighted: false, categories: [], feedback: [] },
);

const maxOf = (run: rp.TestRun): unknown => rp.scalars(run.outcomes['MAXSCORE'] ?? null)[0];

describe('Try the test: the maximum of a template item (info§2.11.2.7, ADR 0029 section 3)', () => {
  it('without it MAXSCORE is NULL; with the computed maximum it is the sum', () => {
    const items = { 'q1.xml': templateItem('q1'), 'q2.xml': templateItem('q2') };
    expect(rp.runTest(test, { items }).outcomes['MAXSCORE']).toBeNull();
    const run = rp.runTest(test, {
      items: Object.fromEntries(
        Object.entries(items).map(([href, root]) => [href, withComputedMaximum(root)]),
      ),
    });
    expect(maxOf(run)).toBe(2);
  });

  it('an item with its own normal-maximum, or without a maximum to compute, stays as it is', () => {
    const own = templateItem('q1');
    const score = own.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.attributes['identifier'] === 'SCORE',
    );
    if (!score) throw new Error('no SCORE');
    score.attributes['normal-maximum'] = '5';
    expect(withComputedMaximum(own)).toBe(own);
    const noQuestion =
      parseItem(`<qti-assessment-item xmlns="${NS}" identifier="x" title="t" time-dependent="false">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>x</p></qti-item-body>
</qti-assessment-item>`).root;
    expect(withComputedMaximum(noQuestion)).toBe(noQuestion);
  });

  // Desktop walkthrough 2026-12-24, M1: a short answer without a correct answer yet (a to-do) made
  // the maximum of the whole test empty, and Try the test said "Score: 0 of 0 points". With
  // match_correct and no correct response the item always scores 0 (info§2.11.1.4: qti-correct of
  // a response without a correct response is NULL, so the match is NULL and the else sets 0).
  it('[info§2.11.2.7 | info§2.11.1.4] a question without a correct answer counts 0, not an empty maximum (M1)', () => {
    const noKey =
      parseItem(`<qti-assessment-item xmlns="${NS}" identifier="q2" title="t" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p><qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`).root;
    const items = {
      'q1.xml': withComputedMaximum(templateItem('q1')),
      'q2.xml': withComputedMaximum(noKey),
    };
    // Only after a submission: without one, outcome processing does not run (info§5.102) and
    // MAXSCORE keeps its default; Try the test then takes the session's maximum (testTotal.test.ts).
    for (const answer of ['blank', 'right'] as const) {
      const run = rp.runTest(test, { items, answer: () => answer });
      expect(maxOf(run), answer).toBe(1);
    }
  });
});
