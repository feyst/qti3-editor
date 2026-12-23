// A new test is a draft until its first save (walkthrough toets 19): its empty section is a to-do note,
// "Errors stop Export…" is not said while only to-do notes stand, and the first save makes it an error.
import { cp, parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { attentionOf, resetCheckup } from './attention';
import { indexPackage } from './lines';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t1" title="New test">
  <qti-test-part identifier="part-1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="section-1" title="Section 1" visible="true"/>
  </qti-test-part>
</qti-assessment-test>`;

function pkg(): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-draft' });
  cp.addItem(
    p,
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Q1" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body><p>Q</p></qti-item-body>
</qti-assessment-item>`),
    { path: 'items/q1.xml' },
  );
  cp.addTest(p, TEST, { path: 'tests/new.xml', identifier: 't1' });
  cp.finalizePackage(p);
  return p;
}

const empty = (list: ReturnType<typeof attentionOf>) =>
  list.flat.filter((a) => a.rule === 'TEST-08');

describe('a new test in a package (walkthrough toets 19)', () => {
  it('is an error once saved, and a to-do note while it is a draft', () => {
    const p = pkg();
    resetCheckup();
    const saved = attentionOf(p, indexPackage(p));
    expect(empty(saved).map((a) => a.severity)).toEqual(['error']);
    expect(saved.blocksExport).toBe(true);

    resetCheckup();
    const draft = attentionOf(p, indexPackage(p), false, new Set(['tests/new.xml']));
    expect(empty(draft).map((a) => [a.severity, a.todo])).toEqual([['note', true]]);
    expect(draft.todo).toBe(1);
    expect(draft.errors).toBe(0);
    expect(draft.blocksExport).toBe(false);
  });
});
