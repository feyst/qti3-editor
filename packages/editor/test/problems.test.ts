import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { itemToDoc } from '../src/page/mapping';
import { pageProblems } from '../src/page/problems';

const item = (body: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);

describe('page problems', () => {
  it('maps a validation problem to the position of the node it is about (ALT-01: image without description)', () => {
    const xml = item(
      '<p>Intro</p><p>See <img src="a.png" alt="" data-qte-needs-description="true"/></p>',
    );
    const doc = itemToDoc(xml);
    if (!doc) throw new Error('no body');
    const problems = pageProblems(xml, doc);
    const alt = problems.find((p) => p.problem.ruleId === 'ALT-01');
    expect(alt).toBeDefined();
    expect(alt?.pos).not.toBeNull();
    expect(doc.nodeAt(alt?.pos ?? -1)?.type.name).toBe('image');
  });

  it('an item without problems has none', () => {
    const xml = item('<p>Fine</p>');
    const doc = itemToDoc(xml);
    if (!doc) throw new Error('no body');
    expect(pageProblems(xml, doc).filter((p) => p.problem.severity === 'error')).toEqual([]);
  });
});
