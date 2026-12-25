import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { attentionOf, resetCheckup } from './attention';
import { applyFix } from './fixes';
import { indexPackage } from './lines';

/**
 * TEST-10 (info§4.1.1, ADR 0069) where the test cannot solve it: the identifier of the item is
 * already that of a section, so the reference cannot take it, and there is no PKG-08 either. The
 * other direction stays: the item takes the identifier of its reference.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string) =>
  parseItem(
    `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="${NS}" identifier="${id}" title="Question" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p>Q</p></qti-item-body></qti-assessment-item>`,
  );
const TEST = `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-test xmlns="${NS}" identifier="t1" title="Test"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="A" title="A" visible="true"><qti-assessment-item-ref identifier="q1" href="../items/a.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`;

const attention = (p: cp.QtiPackage) => {
  resetCheckup();
  return attentionOf(p, indexPackage(p)).flat;
};

describe('[info§4.1.1] TEST-10 when the identifier of the item is taken in the test', () => {
  it('has no PKG-08, and offers to give the item the identifier of its reference', () => {
    const p = cp.createPackage({ identifier: 'PKG-t10' });
    cp.addItem(p, item('A'), { path: 'items/a.xml' });
    cp.addTest(p, TEST, { path: 'tests/t1.xml', identifier: 't1' });
    cp.finalizePackage(p);
    const before = attention(p);
    expect(before.map((a) => a.rule)).not.toContain('PKG-08');
    const note = before.find((a) => a.rule === 'TEST-10');
    expect(note?.fixes.map((f) => f.id)).toEqual(['rule', 'openDoc']);
    const fix = note?.fixes[0];
    if (!fix) return;
    const test = cp.bytesToText(p.files.get('tests/t1.xml') ?? new Uint8Array());
    expect(applyFix(p, indexPackage(p), fix).changed).toBe(true);
    expect(cp.bytesToText(p.files.get('items/a.xml') ?? new Uint8Array())).toContain(
      'identifier="q1"',
    );
    expect(cp.bytesToText(p.files.get('tests/t1.xml') ?? new Uint8Array())).toBe(test);
    expect(attention(p).map((a) => a.rule)).not.toContain('TEST-10');
  });
});
