// Jumps and conditions in the test outline (ADR 0046 §5, ADR 0037 §2). Spec: info§7.4 (branch
// rule), info§7.31 (pre-condition), info§2.9 (outcome processing feeds path rules), info§7.5
// (a section ref is one target), info§5.3 (adaptive selection). Every written test is checked
// against the ASI 3.0.1 XSD.
import {
  getAttribute,
  parseDocument,
  parseItem,
  rp,
  validate,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Rules">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-assessment-item-ref identifier="q3" href="q3.xml"/>
      <qti-assessment-item-ref identifier="q4" href="q4.xml"/>
    </qti-assessment-section>
    <qti-assessment-section-ref identifier="R" href="extra.xml"/>
    <qti-assessment-section identifier="C" title="Section C" visible="true">
      <qti-assessment-item-ref identifier="q5" href="q5.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const item = (id: string): XmlElement =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>a</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="a">A</qti-simple-choice>
      <qti-simple-choice identifier="b">B</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`).root;

const ITEMS = Object.fromEntries(
  ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].map((q) => [`${q}.xml`, item(q)]),
);
const SECTION_R = parseDocument(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-section xmlns="${NS}" identifier="R" title="Extra" visible="true">
  <qti-assessment-item-ref identifier="q6" href="q6.xml"/>
</qti-assessment-section>`).root;

const all = { show: 'all' as const, collapsed: new Set<string>() };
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
const lessThan = (doc: T.TestDocument, section: string, value: number) => ({
  outcome: T.conditionSources(doc).find((s) => s.section?.identifier === section)?.outcome ?? '',
  op: 'lt' as const,
  value,
});

describe('what a rule can read', () => {
  // info§2.11.2 (qti-variable in a test reads `<item-ref identifier>.<outcome>`), ADR 0037 §2.
  it('offers the score of each question up to the place of the rule, read as <identifier>.SCORE', () => {
    const doc = open();
    const all = T.conditionSources(doc).filter((s) => s.item);
    expect(all.map((s) => s.outcome)).toEqual([
      'q1.SCORE',
      'q2.SCORE',
      'q3.SCORE',
      'q4.SCORE',
      'q5.SCORE',
    ]);
    const upToB = T.conditionSources(doc, { upTo: at(doc, 'B') }).filter((s) => s.item);
    expect(upToB.map((s) => s.item?.identifier)).toEqual(['q1', 'q2', 'q3', 'q4']);
    const titled = T.conditionSources(doc, { itemTitle: (href) => `Title of ${href}` }).find(
      (s) => s.item?.identifier === 'q1',
    );
    expect(titled?.item?.title).toBe('Title of q1.xml');
  });

  it('[info§5.23 | asi-3.0.1] a jump on the score of one question is written with its item identifier and is XSD-valid', async () => {
    const doc = open();
    const r = T.setRule(doc, at(doc, 'A'), 0, {
      kind: 'branch-rule',
      condition: { outcome: 'q1.SCORE', op: 'lt', value: 1 },
      target: 'C',
    });
    const xml = T.writeTestDocument(r.doc);
    expect(xml).toContain('identifier="q1.SCORE"');
    const result = (await validateXsd({ t: xml }))['t'];
    expect(result?.valid, result?.errors.join()).toBe(true);
  });
});

describe('jumps and conditions', () => {
  it('a jump on the score of a section makes the section score in the standard form', () => {
    let doc = open();
    const r = T.setRule(doc, at(doc, 'A'), 0, {
      kind: 'branch-rule',
      condition: lessThan(doc, 'A', 2),
      target: 'C',
    });
    expect(r.message).toBe('ruleSaved');
    doc = r.doc;
    const xml = expectValid(doc);
    expect(rp.findSectionScores(doc.root)).toEqual([{ section: 'A', outcome: 'SCORE_A' }]);
    expect(xml).toContain('<qti-branch-rule target="C">');
    // The selection goes to the new rule; its owner moved down by the declaration.
    expect(T.ruleAt(doc, r.selected)?.target).toBe('C');
    // The rule row sits below the whole section, at the section's level.
    const rows = T.outlineRows(doc, all);
    const keys = rows.map((x) =>
      x.kind === 'rule' ? `rule:${x.rule?.ownerId ?? ''}` : x.identifier,
    );
    expect(keys.slice(keys.indexOf('A'), keys.indexOf('B'))).toEqual(['A', 'q1', 'q2', 'rule:A']);
    expect(rows.find((x) => x.kind === 'rule')?.level).toBe(
      rows.find((x) => x.identifier === 'A')?.level,
    );
  });

  it('a condition stands above its element; removing the last rule cleans up the section score', () => {
    let doc = open();
    doc = T.setRule(doc, at(doc, 'C'), 0, {
      kind: 'pre-condition',
      condition: { ...lessThan(doc, 'B', 1), op: 'gte' },
    }).doc;
    const rows = T.outlineRows(doc, all);
    const c = rows.findIndex((x) => x.identifier === 'C');
    expect(rows[c - 1]?.rule?.kind).toBe('pre-condition');
    expectValid(doc);
    const removed = T.setRule(doc, at(doc, 'C'), 0, null);
    expect(removed.message).toBe('ruleRemoved');
    expect(rp.findSectionScores(removed.doc.root)).toEqual([]);
    expect(T.writeTestDocument(removed.doc)).not.toContain('SCORE_B');
  });

  it('editing a jump keeps its place among the jumps of the owner (first true wins)', () => {
    let doc = open();
    const a = () => at(doc, 'A');
    doc = T.setRule(doc, a(), 0, {
      kind: 'branch-rule',
      condition: lessThan(doc, 'A', 1),
      target: 'C',
    }).doc;
    doc = T.setRule(doc, a(), 1, {
      kind: 'branch-rule',
      condition: lessThan(doc, 'A', 2),
      target: 'R',
    }).doc;
    doc = T.setRule(doc, a(), 0, {
      kind: 'branch-rule',
      condition: lessThan(doc, 'A', 1),
      target: 'EXIT_TESTPART',
    }).doc;
    expect(T.rulesOf(doc, a()).map((r) => r.target)).toEqual(['EXIT_TESTPART', 'R']);
    expectValid(doc);
  });

  // Walkthrough 2026-12-19, H9 (AUTH-22): the jump dialog says that a rule can never be true.
  it('knows that a section score cannot reach a value at its place', () => {
    const doc = open();
    const never = (value: number) =>
      T.ruleNeverTrue(
        doc,
        at(doc, 'A'),
        'branch-rule',
        { ...lessThan(doc, 'A', value), op: 'gte' },
        () => 1,
      );
    expect(never(99)?.max).toBe(2);
    expect(never(1)).toBeNull();
  });

  it('an own formula is kept as written', () => {
    let doc = open();
    const expr = rp.buildPathRule('pre-condition', { outcome: 'SCORE_A', op: 'gt', value: 0 })
      .children[0] as XmlElement;
    const and: XmlElement = { ...expr, name: 'qti-and', attributes: {}, children: [expr, expr] };
    doc = T.setRule(doc, at(doc, 'B'), 0, { kind: 'pre-condition', condition: { expr: and } }).doc;
    const rule = T.rulesOf(doc, at(doc, 'B'))[0];
    expect(rule?.simple).toBeNull();
    expect(rule?.expr?.name).toBe('qti-and');
    // It reads SCORE_A, so the section score is there.
    expect(rp.findSectionScores(doc.root).map((s) => s.outcome)).toEqual(['SCORE_A']);
    expectValid(doc);
  });

  it('targets: later elements of the part, a section ref is one target (info§7.5)', () => {
    const doc = open();
    const targets = T.ruleTargets(doc, at(doc, 'A')).map((t) => t.identifier);
    expect(targets).toEqual(['B', 'q3', 'q4', 'R', 'C', 'q5', 'EXIT_TESTPART', 'EXIT_TEST']);
    expect(T.ruleTargets(doc, at(doc, 'A')).find((t) => t.identifier === 'R')?.kind).toBe(
      'sectionRef',
    );
    const skips = T.ruleSkips(doc, at(doc, 'A'), 'C');
    expect(skips.sections.map((s) => s.identifier)).toEqual(['B', 'R']);
    expect(skips.items).toBe(2);
    // Per section, as the outline shows it: B with its two items, the section file as one.
    expect(skips.groups.map((g) => [g.node.identifier, g.node.kind, g.items])).toEqual([
      ['B', 'section', 2],
      ['R', 'sectionRef', null],
    ]);
  });

  it('a try run reports each decision by owner and index', () => {
    let doc = open();
    doc = T.setRule(doc, at(doc, 'A'), 0, {
      kind: 'branch-rule',
      condition: lessThan(doc, 'A', 2),
      target: 'C',
    }).doc;
    const run = rp.runTest(doc.root, {
      items: ITEMS,
      sections: { 'extra.xml': SECTION_R },
      answer: (id) => (id === 'q1' ? 'right' : 'wrong'),
    });
    const jump = run.decisions.find((d) => d.owner === 'A');
    expect(jump).toMatchObject({ kind: 'branch-rule', index: 0, result: true, target: 'C' });
    expect(jump?.skipped.map((s) => s.identifier)).toEqual(['q3', 'q4', 'q6']);
  });

  it('nonlinear and simultaneous parts are told', () => {
    let doc = open();
    expect(T.inNonlinearPart(doc, at(doc, 'A'))).toBe(false);
    doc = T.setNodeAttribute(doc, at(doc, 'p1'), 'navigation-mode', 'nonlinear').doc;
    doc = T.setNodeAttribute(doc, at(doc, 'p1'), 'submission-mode', 'simultaneous').doc;
    expect(T.inNonlinearPart(doc, at(doc, 'A'))).toBe(true);
    expect(T.inSimultaneousPart(doc, at(doc, 'q1'))).toBe(true);
  });
});

describe('adaptive selection (info§5.3)', () => {
  it('an adaptive section has no maximum and says so', () => {
    const doc = T.readTestDocument(
      TEST.replace(
        '<qti-assessment-section identifier="C" title="Section C" visible="true">',
        `<qti-assessment-section identifier="C" title="Section C" visible="true">
      <qti-adaptive-selection><qti-adaptive-engine-ref identifier="cat" href="engine.xml"/></qti-adaptive-selection>`,
      ),
    );
    const c = T.outlineRows(doc, { ...all, itemPoints: () => 1 }).find((r) => r.identifier === 'C');
    expect(c?.section?.adaptive).toBe(true);
    expect(c?.points).toBeNull();
    expect(getAttribute(doc.root, 'identifier')).toBe('t');
  });
});

describe('XSD (asi-3.0.1, libxml2)', () => {
  it('every test written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(3);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
