// A section file is edited in the outline as a test of one section (ontwerpvraag 12.2, "Open the file"):
// the wrapper is marked, hides nothing in the file and is written back as the section (info§7.5, impl§6.2.8).
import { parseDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const FILE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="${NS}" identifier="practice" title="Practice" visible="true">
  <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
</qti-assessment-section>
`;

describe('a section file as a document of the outline (info§7.5, impl§6.2.8)', () => {
  it('[info§7.5 | impl§6.2.8] is recognised, wrapped in a marked test and written back as the section', () => {
    expect(T.isSectionFileXml(FILE)).toBe(true);
    const doc = T.readSectionFileDocument(FILE, (t) => `${t} - section file`);
    expect(T.isSectionFileDocument(doc)).toBe(true);
    expect(doc.root.attributes['title']).toBe('Practice - section file');
    const out = T.sectionFileXml(doc);
    const back = parseDocument(out);
    expect(back.root.name).toBe('qti-assessment-section');
    expect(back.root.attributes['identifier']).toBe('practice');
    expect(out).not.toContain('qti-assessment-test');
    expect(out).not.toContain('data-qte-section-file');
    expect(out).toContain('href="../items/q1.xml"');
    expect(out.startsWith('<?xml')).toBe(true);
  });

  it('does not take a test for a section file', () => {
    expect(
      T.isSectionFileXml(`<qti-assessment-test xmlns="${NS}" identifier="t" title="T"/>`),
    ).toBe(false);
  });
});
