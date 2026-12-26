import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { deliveryBlockers } from './exportDelivery';

/**
 * The gate of Export for delivery at package level (ADR 0013, ADR 0030, ADR 0051): errors of the
 * validation layer, ALT-01 among them, block; a clean package does not.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number, body: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body><p>Q</p>${body}<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`);

function data(second: string) {
  const p = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(p, item(1, '<p><img src="../i/a.png" alt="A tide table"/></p>'), {
    path: 'items/q1.xml',
  });
  cp.addItem(p, item(2, second), { path: 'items/q2.xml' });
  cp.addFile(p, 'i/a.png', new Uint8Array([1]));
  cp.addFile(p, 'i/b.png', new Uint8Array([2]));
  return cp.toPackageData(p).data;
}

describe('[impl§6.1] Export for delivery: the gate over the whole package', () => {
  it('a clean package passes', () => {
    expect(deliveryBlockers(data('<p><img src="../i/b.png" alt="A moon"/></p>'))).toEqual([]);
  });

  it('ALT-01 in any question of the package blocks, and says where', () => {
    const blockers = deliveryBlockers(
      data('<p><img src="../i/b.png" alt="" data-qte-needs-description="true"/></p>'),
    );
    expect(blockers.length).toBeGreaterThan(0);
    expect(blockers.map((b) => b.place).join(' ')).toContain('Question 2');
  });
});

/** A Short answer nobody has given the answer to: valid QTI (info§5.35), and not done. */
const open = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="s1" title="Rivers" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-item-body><p>Name it: <qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body>
</qti-assessment-item>`);

describe('[info§5.35] an open to-do stops the export, also of an item no test uses', () => {
  it('lists it as a to-do', () => {
    const p = cp.createPackage({ identifier: 'PKG' });
    cp.addItem(p, open, { path: 'items/s1.xml' });
    const blockers = deliveryBlockers(cp.toPackageData(p).data);
    expect(blockers.map((b) => [b.text, b.todo])).toEqual([['Give the correct answer.', true]]);
  });
});

const emptySection = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="test-1" title="Space quiz">
  <qti-test-part identifier="part-1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="section-B" title="Moons" visible="true"/>
  </qti-test-part>
</qti-assessment-test>`;

describe('[info§4.4] a to-do in a test says where in words, not in identifiers', () => {
  it('names the section by its title', () => {
    const p = cp.createPackage({ identifier: 'PKG' });
    cp.addTest(p, emptySection, { path: 'test.xml' });
    const places = deliveryBlockers(cp.toPackageData(p).data).map((b) => b.place);
    expect(places).toContain('Space quiz · In: section “Moons”');
    expect(places.join(' ')).not.toMatch(/section-B|test-1/);
  });
});
