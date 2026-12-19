import { parseDocument, rp, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { copyIndex, playerTestXml } from './testCopy';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (id: string): XmlElement =>
  parseDocument(`<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`).root;

const TEST = parseDocument(`<qti-assessment-test xmlns="${NS}" identifier="T" title="T">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="One" visible="true">
      <qti-selection select="2"/>
      <qti-ordering shuffle="true"/>
      <qti-rubric-block view="candidate"><qti-content-body><p>Read this.</p></qti-content-body></qti-rubric-block>
      <qti-assessment-item-ref identifier="I1" href="items/i1.xml"/>
      <qti-assessment-item-ref identifier="I2" href="items/i2.xml"/>
      <qti-assessment-item-ref identifier="I3" href="items/i3.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="extra" href="sections/extra.xml"/>
  </qti-test-part>
  <qti-outcome-processing>
    <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum></qti-set-outcome-value>
  </qti-outcome-processing>
</qti-assessment-test>`).root;

const SECTION =
  parseDocument(`<qti-assessment-section xmlns="${NS}" identifier="inner" title="Extra" visible="true">
  <qti-assessment-item-ref identifier="I4" href="../items/i4.xml"/>
</qti-assessment-section>`).root;

const items = {
  'items/i1.xml': item('i1'),
  'items/i2.xml': item('i2'),
  'items/i3.xml': item('i3'),
  '../items/i4.xml': item('i4'),
};
const sections = { 'sections/extra.xml': SECTION };

const REPEAT = parseDocument(`<qti-assessment-test xmlns="${NS}" identifier="R" title="R">
  <qti-test-part identifier="P1" navigation-mode="nonlinear" submission-mode="individual">
    <qti-assessment-section identifier="S1" title="One" visible="true">
      <qti-selection select="3" with-replacement="true"/>
      <qti-assessment-item-ref identifier="I1" href="items/i1.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`).root;

const hrefsOf = (xml: string): string[] =>
  [...xml.matchAll(/href="([^"]*)"/g)].map((m) => m[1] ?? '');

describe('playerTestXml (ADR 0052 aanvulling: the copy of the model, with addresses the player loads)', () => {
  for (const seed of [1, 2, 3, 7]) {
    it(`gives every question of the copy its blob address, draw number ${String(seed)}`, () => {
      const session = rp.createTestSession(TEST, { items, sections, seed });
      const copy = rp.resolvedTestForPlayer(session);
      const xml = playerTestXml(copy, (href) => `blob:${href}`);
      // The questions of the plan, each by the address of its file; the section file's question
      // keeps its own href as key (relative to the section file, as testFiles reads it).
      expect(hrefsOf(xml)).toEqual(copy.items.map((i) => `blob:${i.href}`));
      expect(copy.items).toHaveLength(3);
      expect(xml).not.toContain('qti-selection');
      expect(xml).not.toContain('qti-assessment-section-ref');
    });
  }

  it('keeps an href without an address', () => {
    const session = rp.createTestSession(TEST, { items, sections, seed: 1 });
    const copy = rp.resolvedTestForPlayer(session);
    const xml = playerTestXml(copy, () => undefined);
    expect(hrefsOf(xml)).toEqual(copy.items.map((i) => i.href));
  });

  it('leaves the test of the author as it was', () => {
    const before = JSON.stringify(TEST);
    const session = rp.createTestSession(TEST, { items, sections, seed: 1 });
    playerTestXml(rp.resolvedTestForPlayer(session), (href) => `blob:${href}`);
    expect(JSON.stringify(TEST)).toBe(before);
  });
});

describe('copyIndex (a question drawn more than once, info§5.129.2)', () => {
  it('translates a renamed occurrence back to the plan and the plan to the copy', () => {
    const session = rp.createTestSession(REPEAT, { items, seed: 1 });
    const copy = rp.resolvedTestForPlayer(session);
    const index = copyIndex(copy.items);
    const ids = copy.items.map((i) => i.identifier);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    for (const [n, id] of ids.entries()) {
      expect(index.planOf(id)).toMatchObject({ planIdentifier: 'I1', occurrence: n + 1 });
      expect(index.copyIdOf('I1', n + 1)).toBe(id);
    }
    expect(index.copyIdOf('I1', 1)).toBe('I1');
    expect(index.planOf('nothing')).toBeUndefined();
  });
});
