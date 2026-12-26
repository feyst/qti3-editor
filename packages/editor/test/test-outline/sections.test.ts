// Section files and adaptive selection in the test outline (ADR 0046 aanvulling 2026-12-05 §1, §2).
// Spec: info§7.5 (qti-assessment-section-ref, "treat referred sections as leaf nodes"), info§5.11
// (section content model), info§5.3 / info§7.3 (qti-adaptive-selection, engine ref required), TEST-04
// (identifiers unique in the test) and TEST-07 (an href resolves). Every written test is checked
// against the ASI 3.0.1 XSD.
import { parseItem, rp, validate, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Sections">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-item-session-control max-attempts="2"/>
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-selection select="1"/>
      <qti-ordering shuffle="true"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
      <qti-assessment-item-ref identifier="q3" href="../items/q3.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
const SECTION = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="${NS}" identifier="extra" title="Extra questions" visible="true">
  <qti-item-session-control show-feedback="true"/>
  <qti-assessment-item-ref identifier="q1" href="../items/q4.xml"/>
  <qti-assessment-item-ref identifier="q5" href="../items/q5.xml"/>
</qti-assessment-section>`;

const item = (id: string): XmlElement =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>a</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1"/>
  <qti-item-body><p>${id}</p></qti-item-body>
</qti-assessment-item>`).root;

const written: Record<string, string> = {};
function expectValid(doc: T.TestDocument): string {
  const xml = T.writeTestDocument(doc);
  written[
    `${expect.getState().currentTestName ?? 'test'} #${String(Object.keys(written).length)}`
  ] = xml;
  expect(validate(doc).filter((p) => p.severity === 'error')).toEqual([]);
  return xml;
}
const open = () => T.readTestDocument(TEST);
const at = (doc: T.TestDocument, id: string) => {
  const p = T.pathOfIdentifier(doc, id);
  if (!p) throw new Error(`no ${id}`);
  return p;
};
const section = T.readSectionFile(SECTION);
if (!section) throw new Error('no section');
/** The section file lives in `sections/`, the test in `tests/`: hrefs stay `../items/…`. */
const rebased = T.rebaseSection(section, 'sections/extra.xml', 'tests/exam.xml');
const sectionFile = (href: string) => (href === '../sections/extra.xml' ? rebased : undefined);

describe('section files', () => {
  it('reads only a section as a section file', () => {
    expect(T.readSectionFile(TEST)).toBeNull();
    expect(T.readSectionFile('not xml')).toBeNull();
    expect(getId(section)).toBe('extra');
  });

  it('inserts a ref after the selected section, named after the file', () => {
    const doc = open();
    const result = T.addSectionRef(doc, at(doc, 'A'), '../sections/extra.xml', 'Extra questions');
    expect(result.message).toBe('sectionRefAdded');
    const ref = T.elementAt(result.doc, result.selected);
    expect(ref?.name).toBe('qti-assessment-section-ref');
    expect(ref?.attributes['identifier']).toBe('extra');
    const a = at(doc, 'A');
    expect(result.selected).toEqual([...a.slice(0, -1), (a.at(-1) ?? 0) + 1]);
    // A second ref to the same file gets its own identifier (TEST-04).
    const again = T.addSectionRef(result.doc, result.selected, '../sections/extra.xml', 'Extra');
    expect(T.elementAt(again.doc, again.selected)?.attributes['identifier']).toBe('extra-2');
    expectValid(again.doc);
  });

  it('[asi-3.0.1:qti-assessment-section-ref/@identifier] a typed identifier is used; empty is made from the file name', () => {
    const doc = open();
    const typed = T.addSectionRef(doc, at(doc, 'A'), '../sections/extra.xml', 'Extra', ' S_extra ');
    expect(T.elementAt(typed.doc, typed.selected)?.attributes['identifier']).toBe('S_extra');
    const auto = T.addSectionRef(doc, at(doc, 'A'), '../sections/extra.xml', 'Extra', '');
    expect(T.elementAt(auto.doc, auto.selected)?.attributes['identifier']).toBe('extra');
  });

  it('shows the content of the file read-only, with settings from the file or above the ref', () => {
    const doc = T.addSectionRef(open(), at(open(), 'B'), '../sections/extra.xml', '').doc;
    const rows = T.outlineRows(doc, {
      show: 'all',
      collapsed: new Set(),
      sectionFile,
      itemPoints: () => 1,
    });
    const ref = rows.find((r) => r.kind === 'sectionRef');
    expect(ref?.title).toBe('Extra questions');
    expect(ref?.points).toBe(2);
    const inside = rows.filter((r) => r.inFile !== null);
    expect(inside.map((r) => r.identifier)).toEqual(['q1', 'q5']);
    expect(inside.every((r) => r.path.join() === ref?.path.join())).toBe(true);
    expect(inside[0]?.key.startsWith(`${ref?.key ?? ''}:`)).toBe(true);
    // max-attempts from the part (above the ref), show-feedback from the file's section.
    expect(inside[0]?.attempts).toMatchObject({ value: '2', own: false });
    expect(inside[0]?.attempts?.source?.kind).toBe('part');
    const feedback = inside[0]?.settings.find((s) => s.attr === 'show-feedback');
    expect(feedback).toMatchObject({ value: 'true', own: false });
    expect(feedback?.source?.title).toBe('Extra questions');
    // Collapsed: no rows of the file.
    const shut = T.outlineRows(doc, {
      show: 'all',
      collapsed: new Set([ref?.key ?? '']),
      sectionFile,
    });
    expect(shut.some((r) => r.inFile)).toBe(false);
  });

  it('copies the file into the test: the ref keeps its identifier, clashes are renamed', () => {
    let doc = T.addSectionRef(open(), at(open(), 'B'), '../sections/extra.xml', '').doc;
    const refAt = at(doc, 'extra');
    const result = T.copySectionIntoTest(doc, refAt, rebased);
    expect(result.message).toBe('sectionCopiedRenamed');
    expect(result.params?.['names']).toBe('q1 → q1_2');
    doc = result.doc;
    const copy = T.elementAt(doc, refAt);
    expect(copy?.name).toBe('qti-assessment-section');
    expect(copy?.attributes['identifier']).toBe('extra');
    expect(T.identifiersIn(doc).has('q1_2')).toBe(true);
    const xml = expectValid(doc);
    expect(xml).toContain('href="../items/q4.xml"');
    expect(xml).not.toContain('qti-assessment-section-ref');
    expect(T.copySectionIntoTest(doc, at(doc, 'A'), rebased).changed).toBe(false);
  });

  // Right to left, the app writes its own pair of old and new identifier ("←").
  it('[info§2.11#Main2p11 | asi-3.0.1:qti-assessment-section-ref | WCAG 1.3.2] the renamed pairs are written by the caller', () => {
    const doc = T.addSectionRef(open(), at(open(), 'B'), '../sections/extra.xml', '').doc;
    const result = T.copySectionIntoTest(
      doc,
      at(doc, 'extra'),
      rebased,
      (from, to) => `${to} <= ${from}`,
    );
    expect(result.params?.['names']).toBe('q1_2 <= q1');
  });

  it('runs with the section of the file in it', () => {
    const doc = T.addSectionRef(open(), at(open(), 'B'), '../sections/extra.xml', '').doc;
    const run = rp.runTest(doc.root, {
      items: Object.fromEntries(
        ['q1', 'q2', 'q3', 'q4', 'q5'].map((q) => [`../items/${q}.xml`, item(q)]),
      ),
      sections: { '../sections/extra.xml': rebased },
      answer: () => 'right',
    });
    expect(run.items.map((i) => i.identifier)).toContain('q5');
  });

  // Doorloop samenhang 2026-12-12: an item in a section file did not count in the Test score sheet
  // (its list and its maximum). The weights of the file are read, not written (info§7.5).
  it('the items of a section file are in the weights, read-only, with the ref as their path', () => {
    const doc = T.addSectionRef(open(), at(open(), 'B'), '../sections/extra.xml', '').doc;
    const own = T.itemWeights(doc);
    expect(own.map((w) => w.identifier)).toEqual(['q1', 'q2', 'q3']);
    const all = T.itemWeights(doc, sectionFile);
    expect(all.map((w) => [w.identifier, w.href, w.inFile])).toEqual([
      ['q1', '../items/q1.xml', null],
      ['q2', '../items/q2.xml', null],
      ['q3', '../items/q3.xml', null],
      ['q1', '../items/q4.xml', '../sections/extra.xml'],
      ['q5', '../items/q5.xml', '../sections/extra.xml'],
    ]);
    expect(all[3]?.path).toEqual(at(doc, 'extra'));
  });
});

describe('adaptive selection', () => {
  it('the engine switches the section to adaptive and drops Choose n and Shuffle', () => {
    let doc = open();
    const b = at(doc, 'B');
    expect(T.selectionMode(T.elementAt(doc, b) as XmlElement)).toBe('choose');
    expect(T.setAdaptiveRef(doc, b, 'settings', { identifier: 's', href: 's.xml' }).changed).toBe(
      false,
    );
    doc = T.setAdaptiveRef(doc, b, 'engine', {
      identifier: T.adaptiveRefIdentifier('../cat/engine.xml', 'engine'),
      href: '../cat/engine.xml',
    }).doc;
    expect(T.selectionMode(T.elementAt(doc, b) as XmlElement)).toBe('adaptive');
    doc = T.setAdaptiveRef(doc, b, 'usageData', {
      identifier: 'usage',
      href: '../cat/usage.xml',
    }).doc;
    expect(T.adaptiveOf(doc, b)).toEqual({
      engine: { identifier: 'engine', href: '../cat/engine.xml' },
      usageData: { identifier: 'usage', href: '../cat/usage.xml' },
    });
    const xml = expectValid(doc);
    expect(xml).not.toContain('<qti-selection');
    expect(xml).not.toContain('<qti-ordering');
    // An optional ref goes; the engine going takes the adaptive selection with it.
    doc = T.setAdaptiveRef(doc, b, 'usageData', null).doc;
    expect(T.adaptiveOf(doc, b)?.usageData).toBeUndefined();
    doc = T.setAdaptiveRef(doc, b, 'engine', { identifier: 'engine', href: '' }).doc;
    expect(T.selectionMode(T.elementAt(doc, b) as XmlElement)).toBe('all');
    expectValid(doc);
  });

  it('proposes an identifier from the file name', () => {
    expect(T.adaptiveRefIdentifier('cat/My engine.xml', 'engine')).toBe('My-engine');
    expect(T.adaptiveRefIdentifier('cat/1.xml', 'metadata')).toBe('metadata');
  });
});

function getId(el: XmlElement): string | undefined {
  return el.attributes['identifier'];
}

describe('XSD (asi-3.0.1, libxml2)', () => {
  it('every test written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(2);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
