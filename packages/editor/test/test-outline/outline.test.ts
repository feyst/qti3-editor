// Test outline (ADR 0046, kaart.md of design step 8 variant A). Spec: info§4.4 (assessment test),
// §5.159 (test part), §4.2 (section), §5.6 (item ref), §7.19 (item session control), §7.40 (time
// limits), §5.129/§5.98 (selection, ordering). Every written test is checked against the ASI 3.0.1 XSD.
import { getAttribute, validate } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const TEST_300 = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd"
  identifier="t" title="Year test" x-unknown="kept">
  <!-- made elsewhere -->
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-item-session-control max-attempts="2"/>
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml">
        <qti-item-session-control max-attempts="3"/>
      </qti-assessment-item-ref>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-selection select="1"/>
      <qti-ordering shuffle="true"/>
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
      <qti-assessment-item-ref identifier="q4" href="../items/q4.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const all = { show: 'all' as const, collapsed: new Set<string>() };

/** Every test written below; one XSD run at the end checks them all (xmllint is slow to start). */
const written: Record<string, string> = {};
function expectValid(doc: T.TestDocument): string {
  const xml = T.writeTestDocument(doc);
  written[
    `${expect.getState().currentTestName ?? 'test'} #${String(Object.keys(written).length)}`
  ] = xml;
  return xml;
}

const row = (doc: T.TestDocument, id: string) => {
  const found = T.outlineRows(doc, all).find((r) => r.identifier === id);
  if (!found) throw new Error(`no row ${id}`);
  return found;
};

describe('test document', () => {
  it('[info§5.159 | asi-3.0.1] a new test is one linear part with one empty section, valid against the XSD', () => {
    const doc = T.newTestDocument({
      identifier: 'my-test',
      title: 'My test',
      toolName: 'QTI 3 Editor',
    });
    const rows = T.outlineRows(doc, all);
    expect(rows.map((r) => [r.kind, r.level, r.title])).toEqual([
      ['test', 1, 'My test'],
      ['part', 2, 'part-1'],
      ['section', 3, 'Section A'],
    ]);
    expect(rows[1]?.part).toEqual({ navigation: 'linear', submission: 'individual' });
    const xml = expectValid(doc);
    expect(xml).toContain('imsqti_asiv3p0p1_v1p0.xsd');
  });

  it('reads 3.0.0, keeps what it does not know and writes 3.0.1', () => {
    const doc = T.readTestDocument(TEST_300);
    const xml = expectValid(doc);
    expect(xml).toContain('imsqti_asiv3p0p1_v1p0.xsd');
    expect(xml).toContain('x-unknown="kept"');
    expect(xml).toContain('<!-- made elsewhere -->');
  });

  it('refuses an item as a test', () => {
    expect(() =>
      T.readTestDocument(
        '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="i" time-dependent="false"/>',
      ),
    ).toThrow(T.TestDocumentError);
    expect(T.isTestXml(TEST_300)).toBe(true);
    expect(T.isTestXml('<x/>')).toBe(false);
  });

  it('makes hrefs relative to the test file and back', () => {
    expect(T.relativeHref('tests/t.xml', 'items/q1.xml')).toBe('../items/q1.xml');
    expect(T.relativeHref('t.xml', 'items/q1.xml')).toBe('items/q1.xml');
    expect(T.relativeHref('a/b/t.xml', 'a/q.xml')).toBe('../q.xml');
    expect(T.resolveHref('tests/t.xml', '../items/q1.xml')).toBe('items/q1.xml');
  });
});

describe('outline and inheritance (info§7.19)', () => {
  const doc = T.readTestDocument(TEST_300);

  it('lists parts, sections and items in order, with levels', () => {
    expect(T.outlineRows(doc, all).map((r) => `${String(r.level)}:${r.identifier}`)).toEqual([
      '1:t',
      '2:p1',
      '3:A',
      '4:q1',
      '4:q2',
      '3:B',
      '4:q3',
      '4:q4',
    ]);
  });

  it('shows where an inherited value comes from, and the QTI default otherwise', () => {
    const q1 = row(doc, 'q1').attempts;
    expect(q1).toMatchObject({ value: '2', own: false, source: { kind: 'part', title: 'p1' } });
    expect(row(doc, 'q2').attempts).toMatchObject({ value: '3', own: true });
    expect(row(doc, 'p1').attempts).toMatchObject({ value: '2', own: true });
    const review = T.effectiveSetting(doc, row(doc, 'q1').path, 'allow-review');
    expect(review).toEqual({ attr: 'allow-review', value: 'true', own: false, source: null });
  });

  it('summarises selection and order of a section', () => {
    expect(row(doc, 'B').section).toEqual({
      children: 2,
      select: 1,
      withReplacement: false,
      shuffle: true,
      visible: true,
      adaptive: false,
    });
  });

  it('only headings (Alt+Shift+1) and collapsed rows hide the rows below', () => {
    const headings = T.outlineRows(doc, { show: 'headings', collapsed: new Set() });
    expect(headings.map((r) => r.identifier)).toEqual(['t', 'p1', 'A', 'B']);
    const keyA = row(doc, 'A').key;
    const collapsed = T.outlineRows(doc, { show: 'all', collapsed: new Set([keyA]) });
    expect(collapsed.map((r) => r.identifier)).toEqual(['t', 'p1', 'A', 'B', 'q3', 'q4']);
    expect(collapsed.find((r) => r.identifier === 'A')?.expanded).toBe(false);
  });

  it('adds up points, not for a section that chooses from its children', () => {
    const points = { ...all, itemPoints: () => 2, itemTitle: (href: string) => `Item ${href}` };
    const rows = T.outlineRows(doc, points);
    expect(rows.find((r) => r.identifier === 'A')?.points).toBe(4);
    expect(rows.find((r) => r.identifier === 'B')?.points).toBeNull();
    expect(rows.find((r) => r.identifier === 'q1')?.title).toBe('Item ../items/q1.xml');
  });

  it('[info§2.11.2.7] adds up the items that have points and counts those without', () => {
    const rows = T.outlineRows(doc, {
      ...all,
      itemPoints: (href: string) => (href.endsWith('q1.xml') ? undefined : 2),
    });
    const a = rows.find((r) => r.identifier === 'A');
    expect(a?.points).toBe(2);
    expect(a?.unscored).toBe(1);
    expect(rows.find((r) => r.identifier === 'q1')?.points).toBeNull();
    // Section B chooses from its children: neither its total nor the test's is known.
    expect(rows.find((r) => r.identifier === 'B')?.points).toBeNull();
    expect(rows.find((r) => r.identifier === 'B')?.unscored).toBe(0);
  });
});

describe('editing', () => {
  it('[asi-3.0.1] builds a test with the keyboard operations and stays XSD-valid', () => {
    let doc = T.newTestDocument({ identifier: 'ex', title: 'Example' });
    const section = row(doc, 'section-1').path;
    let r = T.addItems(doc, section, [
      { identifier: 'q1', href: 'items/q1.xml' },
      { identifier: 'q2', href: 'items/q2.xml' },
    ]);
    expect(r.message).toBe('itemsAdded');
    doc = r.doc;
    // Same item again: its own identifier is taken, so the ref gets a numbered one (ADR 0015).
    r = T.addItems(doc, row(doc, 'q2').path, [{ identifier: 'q1', href: 'items/q1.xml' }]);
    expect(r.message).toBe('itemAddedAgain');
    doc = r.doc;
    expect(T.outlineRows(doc, all).map((x) => x.identifier)).toEqual([
      'ex',
      'part-1',
      'section-1',
      'q1',
      'q2',
      'q1-2',
    ]);
    r = T.addSection(doc, row(doc, 'q2').path);
    expect(r.message).toBe('sectionAdded');
    doc = r.doc;
    expect(row(doc, 'section-B').title).toBe('Section B');
    r = T.addPart(doc);
    doc = r.doc;
    expect(T.outlineRows(doc, all).filter((x) => x.kind === 'part')).toHaveLength(2);
    expectValid(doc);
  });

  it('titles a new section in the language the app sets ("Sectie A"), English until then (walkthrough 2026-12-25)', () => {
    T.setSectionTitle((letter) => `Sectie ${letter}`);
    try {
      let doc = T.newTestDocument({ identifier: 't', title: 'Toets' });
      expect(row(doc, 'section-1').title).toBe('Sectie A');
      doc = T.addSection(doc, row(doc, 'section-1').path).doc;
      expect(row(doc, 'section-B').title).toBe('Sectie B');
    } finally {
      T.setSectionTitle((letter) => `Section ${letter}`);
    }
    expect(row(T.newTestDocument({ identifier: 't', title: 'Test' }), 'section-1').title).toBe(
      'Section A',
    );
  });

  it('moves up and down, into the section above and out again', () => {
    let doc = T.readTestDocument(TEST_300);
    let r = T.move(doc, row(doc, 'q2').path, 'up');
    expect(r.message).toBe('movedUp');
    doc = r.doc;
    expect(
      T.outlineRows(doc, all)
        .map((x) => x.identifier)
        .slice(3, 5),
    ).toEqual(['q2', 'q1']);
    expect(T.move(doc, row(doc, 'q2').path, 'up').message).toBe('alreadyFirst');
    // Section B into section A, then out again.
    r = T.move(doc, row(doc, 'B').path, 'in');
    expect(r.message).toBe('movedIn');
    doc = r.doc;
    expect(row(doc, 'B').level).toBe(4);
    expect(T.elementAt(doc, r.selected)?.attributes['identifier']).toBe('B');
    expectValid(doc);
    r = T.move(doc, row(doc, 'B').path, 'out');
    expect(r.message).toBe('movedOut');
    doc = r.doc;
    expect(row(doc, 'B').level).toBe(3);
    // An item cannot leave its section for the part.
    expect(T.move(doc, row(doc, 'q1').path, 'out').message).toBe('itemMustStayInSection');
    expect(T.move(doc, row(doc, 'q1').path, 'in').message).toBe('noSectionAbove');
    expectValid(doc);
  });

  it('removes, but keeps one part and one section in a part', () => {
    let doc = T.newTestDocument({ identifier: 'ex', title: 'Example' });
    expect(T.remove(doc, row(doc, 'section-1').path).message).toBe('lastSection');
    expect(T.remove(doc, row(doc, 'part-1').path).message).toBe('lastPart');
    expect(T.remove(doc, []).message).toBe('cannotRemoveTest');
    doc = T.addItems(doc, row(doc, 'section-1').path, [{ identifier: 'q1', href: 'q1.xml' }]).doc;
    const before = doc;
    const r = T.remove(doc, row(doc, 'q1').path);
    expect(r.message).toBe('removed');
    expect(T.outlineRows(r.doc, all).some((x) => x.identifier === 'q1')).toBe(false);
    // The old tree is untouched: it is the undo step.
    expect(T.outlineRows(before, all).some((x) => x.identifier === 'q1')).toBe(true);
    expectValid(r.doc);
  });

  it('[asi-3.0.1] writes settings in XSD order and removes empty settings elements', () => {
    let doc = T.readTestDocument(TEST_300);
    const a = row(doc, 'A').path;
    doc = T.setTimeLimit(doc, a, 'max-time', '1800').doc;
    doc = T.setSessionSetting(doc, a, 'show-feedback', 'true').doc;
    doc = T.setSelection(doc, a, 1, true).doc;
    doc = T.setShuffle(doc, a, true).doc;
    doc = T.setNodeAttribute(doc, row(doc, 'q1').path, 'category', 'algebra').doc;
    doc = T.setNodeAttribute(doc, a, 'visible', 'false').doc;
    doc = T.setNodeAttribute(doc, a, 'keep-together', 'true').doc;
    const xml = expectValid(doc);
    expect(xml).toMatch(
      /<qti-item-session-control show-feedback="true"\/>\s*<qti-time-limits max-time="1800"\/>\s*<qti-selection select="1" with-replacement="true"\/>\s*<qti-ordering shuffle="true"\/>/,
    );
    expect(row(doc, 'q1').settings.find((s) => s.attr === 'show-feedback')?.source?.title).toBe(
      'Section A',
    );
    doc = T.setSessionSetting(doc, a, 'show-feedback', undefined).doc;
    doc = T.setTimeLimit(doc, a, 'max-time', undefined).doc;
    doc = T.setSelection(doc, a, null).doc;
    doc = T.setShuffle(doc, a, false).doc;
    const back = expectValid(doc);
    const sectionA =
      /<qti-assessment-section identifier="A"[^>]*>([\s\S]*?)<qti-assessment-item-ref/.exec(
        back,
      )?.[1];
    expect(sectionA?.trim()).toBe('');
    expect(getAttribute(doc.root, 'identifier')).toBe('t');
  });

  it('the validation layer finds no errors in a test built here', () => {
    let doc = T.newTestDocument({ identifier: 'ex', title: 'Example' });
    doc = T.addItems(doc, row(doc, 'section-1').path, [{ identifier: 'q1', href: 'q1.xml' }]).doc;
    const errors = validate(doc).filter((p) => p.severity === 'error');
    expect(errors).toEqual([]);
  });
});

describe('XSD (asi-3.0.1, libxml2)', () => {
  it('every test written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(6);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
