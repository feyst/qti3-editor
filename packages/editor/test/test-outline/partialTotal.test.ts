// The total of the test when one item has no points yet (walkthrough 2026-12-25 and 25b, L1): the
// test, its part and its section show the points of the items that have them and how many have none.
// Spec: info§2.11.2.7 (the maximum of the test is the sum over the items; an item without a maximum
// leaves it open).
import { parseTest } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Rivers">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="rivers.xml"/>
      <qti-assessment-item-ref identifier="q2" href="short.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

describe('test outline: a partial total', () => {
  it('[info§2.11.2.7] the test row shows 2 points and 1 item without points', () => {
    const rows = T.outlineRows(parseTest(TEST), {
      show: 'all',
      collapsed: new Set(),
      itemPoints: (href) => (href === 'rivers.xml' ? 2 : undefined),
    });
    const of = (kind: string) => rows.find((r) => r.kind === kind);
    for (const kind of ['test', 'part', 'section'])
      expect(of(kind), kind).toMatchObject({ points: 2, unscored: 1 });
    expect(rows.filter((r) => r.kind === 'itemRef').map((r) => r.points)).toEqual([2, null]);
  });
});
