import { describe, expect, it } from 'vitest';
import {
  addItemRef,
  addSection,
  addTestPart,
  asiVersionOf,
  canonicalForm,
  childElements,
  createItemRef,
  createSection,
  createSectionDocument,
  createSectionRef,
  createTest,
  createTestPart,
  listItemRefs,
  parseSection,
  parseTest,
  parseXml,
  QtiParseError,
  removeStructureNode,
  sectionStructure,
  serializeSection,
  serializeTest,
  serializeXml,
  testStructure,
} from '../src';
import { loadExamples } from './helpers/examples';
import { validateXsd } from './helpers/validate';

const examples = loadExamples();
const tests = examples.filter((e) => e.root === 'qti-assessment-test');
const sections = examples.filter((e) => e.root === 'qti-assessment-section');

describe('round-trip of the official example tests and sections (info§3.4, §3.2)', () => {
  it('has example tests to work on', () => {
    expect(tests.length).toBeGreaterThan(10);
  });
  it('[info§3.4] parseTest/serializeTest is canonical-lossless on every example test', () => {
    for (const ex of tests) {
      const once = serializeTest(parseTest(ex.xml), { asiVersion: 'preserve' });
      const twice = serializeTest(parseTest(once), { asiVersion: 'preserve' });
      expect(twice, ex.name).toBe(once);
      expect(canonicalForm(parseTest(once)), ex.name).toBe(canonicalForm(parseTest(ex.xml)));
    }
  });
  it('[info§3.2] parseSection/serializeSection is canonical-lossless on every example section', () => {
    for (const ex of sections) {
      const once = serializeSection(parseSection(ex.xml), { asiVersion: 'preserve' });
      expect(canonicalForm(parseSection(once)), ex.name).toBe(canonicalForm(parseSection(ex.xml)));
    }
  });
  it('writes 3.0.1 by default and the 3.0.1 output stays XSD-valid', async () => {
    const out: Record<string, string> = {};
    for (const ex of tests) out[ex.name] = serializeTest(parseTest(ex.xml));
    for (const ex of sections) out[ex.name] = serializeSection(parseSection(ex.xml));
    const results = await validateXsd(out, 'asi-3.0.1');
    for (const [name, r] of Object.entries(results)) expect(r.errors, name).toEqual([]);
    for (const xml of Object.values(out)) expect(asiVersionOf(parseXml(xml))).not.toBe('3.0.0');
  });
  it('rejects another root element', () => {
    const item =
      '<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false"/>';
    expect(() => parseTest(item)).toThrow(QtiParseError);
    expect(() => parseSection(item)).toThrow(QtiParseError);
  });
});

function build(): ReturnType<typeof createTest> {
  const doc = createTest({ identifier: 'T1', title: 'Toets', toolName: 'qti3-editor' });
  let t = doc.root;
  t = addTestPart(t, createTestPart({ identifier: 'P1' }));
  t = addSection(t, 'P1', createSection({ identifier: 'S1', title: 'Deel A' }));
  t = addSection(t, 'S1', createSection({ identifier: 'S1a', title: 'Sub', visible: false }));
  t = addItemRef(t, 'S1', createItemRef({ identifier: 'q1', href: 'q1.xml' }));
  t = addItemRef(t, 'S1a', createItemRef({ identifier: 'q2', href: 'q2.xml' }));
  t = addSection(t, 'P1', createSectionRef({ identifier: 'SR', href: 'sections/r.xml' }));
  t = addTestPart(
    t,
    createTestPart({
      identifier: 'P2',
      navigationMode: 'nonlinear',
      submissionMode: 'simultaneous',
    }),
  );
  return { ...doc, root: t };
}

describe('create and edit (info§4.4, §5.159, §6.46)', () => {
  it('[info§3.4] createTest gives the 3.0.1 namespace and schema location', () => {
    const doc = createTest({ identifier: 'T', title: 't' });
    expect(asiVersionOf(doc)).toBe('3.0.1');
    expect(doc.root.attributes['identifier']).toBe('T');
  });
  it('[info§5.159] a part always has both modes, defaulting to linear / individual', () => {
    const p = createTestPart({ identifier: 'P' });
    expect(p.attributes['navigation-mode']).toBe('linear');
    expect(p.attributes['submission-mode']).toBe('individual');
  });
  it('[info§3.2] a section always has visible', () => {
    expect(createSection({ identifier: 'S', title: 's' }).attributes['visible']).toBe('true');
    expect(
      createSection({ identifier: 'S', title: 's', visible: false }).attributes['visible'],
    ).toBe('false');
  });
  it('builds a test that is XSD-valid and reads back as a structure', async () => {
    const doc = build();
    const xml = serializeTest(doc, { pretty: true });
    const r = await validateXsd({ 'built.xml': xml }, 'asi-3.0.1');
    // P2 has no sections yet, which the XSD requires: that is the only complaint
    expect(r['built.xml']?.errors.join('\n')).toMatch(/qti-assessment-section/);
    const withP2 = addSection(doc.root, 'P2', createSection({ identifier: 'S2', title: 'B' }));
    const filled = addItemRef(withP2, 'S2', createItemRef({ identifier: 'q3', href: 'q3.xml' }));
    const ok = await validateXsd(
      { 'ok.xml': serializeTest({ ...doc, root: filled }, { pretty: true }) },
      'asi-3.0.1',
    );
    expect(ok['ok.xml']?.errors).toEqual([]);
    const s = testStructure(filled);
    expect(s.parts.map((p) => p.id)).toEqual(['P1', 'P2']);
    expect(s.parts[0]?.children.map((n) => `${n.kind}:${n.id}`)).toEqual([
      'section:S1',
      'section-ref:SR',
    ]);
    expect(
      listItemRefs(filled).map((e) => [e.ref.attributes['identifier'], e.partId, e.sectionPath]),
    ).toEqual([
      ['q2', 'P1', ['S1', 'S1a']],
      ['q1', 'P1', ['S1']],
      ['q3', 'P2', ['S2']],
    ]);
  });
  it('[XSD sequence] a new part goes in front of outcome processing and test feedback', () => {
    const t = parseTest(
      '<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="t"><qti-test-part identifier="A" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s" title="s" visible="true"/></qti-test-part><qti-outcome-processing/></qti-assessment-test>',
    ).root;
    const next = addTestPart(t, createTestPart({ identifier: 'B' }));
    expect(childElements(next).map((e) => e.attributes['identifier'] ?? e.name)).toEqual([
      'A',
      'B',
      'qti-outcome-processing',
    ]);
  });
  it('[TEST-04] edits are pure; a duplicate identifier or unknown parent changes nothing', () => {
    const t = build().root;
    const before = serializeXml({ declaration: null, prologue: [], root: t, epilogue: [] });
    expect(addSection(t, 'P1', createSection({ identifier: 'q1', title: 'dup' }))).toBe(t);
    expect(addSection(t, 'nope', createSection({ identifier: 'new', title: 'x' }))).toBe(t);
    expect(addItemRef(t, 'P1', createItemRef({ identifier: 'new', href: 'x.xml' }))).toBe(t);
    expect(serializeXml({ declaration: null, prologue: [], root: t, epilogue: [] })).toBe(before);
  });
  it('removes a part, section or item ref with its content', () => {
    const t = build().root;
    expect(
      listItemRefs(removeStructureNode(t, 'S1a')).map((e) => e.ref.attributes['identifier']),
    ).toEqual(['q1']);
    expect(testStructure(removeStructureNode(t, 'P2')).parts.map((p) => p.id)).toEqual(['P1']);
    expect(removeStructureNode(t, 'missing')).toBe(t);
  });
  it('[info§3.2] a stand-alone section document is XSD-valid and readable', async () => {
    const doc = createSectionDocument({ identifier: 'SX', title: 'Los' });
    const xml = serializeSection(doc, { pretty: true });
    expect((await validateXsd({ 's.xml': xml }, 'asi-3.0.1'))['s.xml']?.errors).toEqual([]);
    expect(sectionStructure(parseSection(xml).root)).toEqual([]);
  });
});
