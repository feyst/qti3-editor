import { describe, expect, it } from 'vitest';
import {
  parseXml,
  QTI_ASI_NAMESPACE,
  renameItemRef,
  renameItemVariable,
  renameItemVariableInPackage,
  renameSection,
  renameTestOutcome,
  RESERVED_VARIABLES,
  rp,
  serializeXml,
  typeChain,
  variableReferences,
  type XmlElement,
} from '../src';
import { ELEMENTS } from '../src/generated/schema';
import { REFERENCE_ATTRIBUTES, REFERENCE_ELEMENTS } from '../src/rename';
import { validateXsd } from './helpers/validate';

const NS = QTI_ASI_NAMESPACE;

async function expectValid(root: XmlElement, name = 'doc.xml'): Promise<void> {
  const xml = serializeXml({
    declaration: { version: '1.0', encoding: 'UTF-8' },
    prologue: [],
    root,
    epilogue: [],
  });
  const r = await validateXsd({ [name]: xml });
  expect(r[name]?.errors).toEqual([]);
}
const text = (e: XmlElement): string =>
  serializeXml({ declaration: null, prologue: [], root: e, epilogue: [] });

describe('which attributes refer to a variable: the tables against the XSD (info§2.2, info§5.64-5.77)', () => {
  const identifierAttributes = (el: string): string[] => {
    const out = new Set<string>();
    for (const t of (ELEMENTS as Record<string, { types: readonly string[] }>)[el]?.types ?? [])
      for (const c of typeChain(t))
        for (const [n, a] of Object.entries(c.attributes))
          if (a.kind === 'identifier' && a.integrity !== 'id') out.add(n);
    return [...out];
  };
  const declaring = new Set([
    'qti-response-declaration',
    'qti-outcome-declaration',
    'qti-template-declaration',
    'qti-context-declaration',
  ]);
  /** `identifier` attributes that name an object, not a variable: structure, choices, references to files. */
  const identity =
    /^(qti-assessment-|qti-test-part|qti-adaptive-|qti-metadata-ref|qti-usagedata-ref|qti-associable|qti-gap|qti-hotspot|qti-hottext|qti-inline-choice|qti-simple|qti-modal-feedback|qti-feedback-|qti-template-block|qti-template-inline|qti-test-feedback|qti-context-variable|qti-weight)/;
  /** Attributes that are not a reference to a variable (kind identifier): fields, groups, categories ... */
  const other = new Set([
    'class',
    'id',
    'data-catalog-idref',
    'field-identifier',
    'module',
    'section-identifier',
    'source-identifier',
    'target-identifier',
    'target',
    'variable-identifier',
    'weight-identifier',
  ]);

  it('every reference table entry exists in the schema', () => {
    const refs = variableReferences();
    for (const a of Object.keys(REFERENCE_ATTRIBUTES))
      expect(
        refs.some((r) => r.attribute === a),
        a,
      ).toBe(true);
    for (const e of Object.keys(REFERENCE_ELEMENTS))
      expect(
        refs.some((r) => r.element === e && r.attribute === 'identifier'),
        e,
      ).toBe(true);
  });

  it('every identifier attribute of the XSD is a reference, a declaration, an identity or known not to be a variable reference', () => {
    const unclassified: string[] = [];
    for (const el of Object.keys(ELEMENTS)) {
      for (const attr of identifierAttributes(el)) {
        if (attr === 'identifier') {
          if (REFERENCE_ELEMENTS[el] || declaring.has(el) || identity.test(el)) continue;
        } else if (REFERENCE_ATTRIBUTES[attr] || other.has(attr) || /^aria-/.test(attr)) continue;
        unclassified.push(`${el}@${attr}`);
      }
    }
    expect(unclassified).toEqual([]);
  });
});

const item = (extra = '', rpXml?: string): XmlElement =>
  parseXml(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">
      <qti-response-declaration identifier="R1" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
      <qti-outcome-declaration identifier="S" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
      <qti-template-declaration identifier="T1" cardinality="single" base-type="integer"/>
      <qti-template-processing>
        <qti-set-template-value identifier="T1"><qti-random-integer min="1" max="5"/></qti-set-template-value>
        <qti-template-constraint><qti-gt><qti-variable identifier="T1"/><qti-base-value base-type="integer">1</qti-base-value></qti-gt></qti-template-constraint>
      </qti-template-processing>
      <qti-item-body>
        <p>Value <qti-printed-variable identifier="T1"/> and score <qti-printed-variable identifier="S"/> <qti-template-inline template-identifier="T1" show-hide="show" identifier="x"><span>shown</span></qti-template-inline></p>
        <qti-choice-interaction response-identifier="R1" max-choices="1"><qti-simple-choice identifier="A">A</qti-simple-choice><qti-simple-choice identifier="B">B</qti-simple-choice></qti-choice-interaction>
        <qti-feedback-block outcome-identifier="FB" identifier="ok" show-hide="show"><qti-content-body><p>Right</p></qti-content-body></qti-feedback-block>${extra}
      </qti-item-body>
      <qti-response-processing>${
        rpXml ??
        `<qti-response-condition>
          <qti-response-if><qti-match><qti-variable identifier="R1"/><qti-correct identifier="R1"/></qti-match>
            <qti-set-outcome-value identifier="S"><qti-map-response identifier="R1"/></qti-set-outcome-value>
            <qti-set-outcome-value identifier="FB"><qti-base-value base-type="identifier">ok</qti-base-value></qti-set-outcome-value></qti-response-if>
          <qti-response-else><qti-set-outcome-value identifier="S"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value></qti-response-else>
        </qti-response-condition>`
      }</qti-response-processing>
    </qti-assessment-item>`,
  ).root;

describe('renameItemVariable (info§2.2, info§2.11)', () => {
  it('[info§2.2] renames a response variable in declaration, interaction, response processing and map-response; XSD-valid; counts per kind', async () => {
    const base = item();
    const r = renameItemVariable(base, 'R1', 'ANSWER');
    expect(r.changed).toBe(true);
    expect(r.counts).toEqual({ declaration: 1, interaction: 1, expression: 3 });
    expect(r.total).toBe(5);
    const xml = text(r.element);
    expect(xml).not.toContain('"R1"');
    expect(xml.match(/"ANSWER"/g)).toHaveLength(5);
    expect(text(base)).toContain('"R1"'); // pure
    await expectValid(r.element);
  });

  it('[info§2.2] an outcome variable: feedback, printed variable, rules and expressions', async () => {
    const withMore = item(
      '<p><qti-feedback-inline outcome-identifier="S" identifier="x" show-hide="show">s</qti-feedback-inline></p>',
    );
    const r = renameItemVariable(withMore, 'S', 'POINTS');
    expect(r.counts).toEqual({
      declaration: 1,
      feedback: 1,
      'printed-variable': 1,
      rule: 2,
    });
    await expectValid(r.element);
    const fb = renameItemVariable(item(), 'FB', 'SHOW');
    expect(fb.counts).toEqual({ declaration: 1, feedback: 1, rule: 1 });
    await expectValid(fb.element);
  });

  it('[info§2.13] a template variable: template element, printed variable, template processing and constraint', async () => {
    const r = renameItemVariable(item(), 'T1', 'N');
    expect(r.counts).toEqual({
      declaration: 1,
      'template-element': 1,
      'printed-variable': 1,
      rule: 1,
      expression: 1,
    });
    await expectValid(r.element);
  });

  it('refuses (item unchanged, with the reason): unknown, invalid, taken, reserved, fixed by a standard template', () => {
    const base = item();
    const refusals: Array<[string, string, string]> = [
      ['NOPE', 'X', 'unknown-name'],
      ['R1', '1 bad', 'invalid-name'],
      ['R1', '', 'invalid-name'],
      ['R1', 'S', 'name-taken'],
      ['R1', 'T1', 'name-taken'],
      ['R1', 'numAttempts', 'reserved-name'],
      ['R1', 'completionStatus', 'reserved-name'],
      ['R1', 'duration', 'reserved-name'],
      ['R1', 'R1', 'unchanged'],
    ];
    for (const [from, to, why] of refusals) {
      const r = renameItemVariable(base, from, to);
      expect(r, `${from}->${to}`).toMatchObject({ changed: false, refused: why, total: 0 });
      expect(r.element).toBe(base);
    }
    expect([...RESERVED_VARIABLES]).toEqual(['completionStatus', 'numAttempts', 'duration']);
    const templated = parseXml(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
        <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
        <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
        <qti-outcome-declaration identifier="OWN" cardinality="single" base-type="float"/>
        <qti-item-body><p>x</p></qti-item-body>
        <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
      </qti-assessment-item>`,
    ).root;
    expect(renameItemVariable(templated, 'RESPONSE', 'ANSWER')).toMatchObject({
      refused: 'fixed-by-template',
    });
    expect(renameItemVariable(templated, 'SCORE', 'POINTS')).toMatchObject({
      refused: 'fixed-by-template',
    });
    expect(renameItemVariable(templated, 'OWN', 'MINE')).toMatchObject({
      changed: true,
      counts: { declaration: 1 },
    });
  });
});

const test = (): XmlElement =>
  parseXml(
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="PASSED" cardinality="single" base-type="identifier"/>
      <qti-outcome-declaration identifier="BONUS" cardinality="single" base-type="float"/>
      <qti-rubric-block view="candidate"><qti-content-body><p>Bonus <qti-printed-variable identifier="BONUS"/></p></qti-content-body></qti-rubric-block>
      <qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">
        <qti-assessment-section identifier="S1" title="s" visible="true">
          <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
          <qti-assessment-item-ref identifier="q2" href="q2.xml">
            <qti-branch-rule target="q3"><qti-gt><qti-variable identifier="q1.SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-gt></qti-branch-rule>
          </qti-assessment-item-ref>
          <qti-assessment-item-ref identifier="q3" category="q1" href="q3.xml"/>
        </qti-assessment-section>
      </qti-test-part>
      <qti-outcome-processing>
        <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-test-variables variable-identifier="SCORE" include-category="q1"/><qti-variable identifier="q1.SCORE"/><qti-variable identifier="BONUS"/></qti-sum></qti-set-outcome-value>
        <qti-set-outcome-value identifier="PASSED"><qti-base-value base-type="identifier">yes</qti-base-value></qti-set-outcome-value>
      </qti-outcome-processing>
      <qti-test-feedback access="atEnd" outcome-identifier="PASSED" show-hide="show" identifier="yes"><qti-content-body><p>Passed with <qti-printed-variable identifier="BONUS"/></p></qti-content-body></qti-test-feedback>
    </qti-assessment-test>`,
  ).root;

describe('renameTestOutcome (info§5.157, info§2.11)', () => {
  it('[info§5.157] renames in outcome processing, rubric and feedback printed variables and test feedback; XSD-valid', async () => {
    const base = test();
    const r = renameTestOutcome(base, 'BONUS', 'EXTRA');
    expect(r.counts).toEqual({ declaration: 1, expression: 1, 'printed-variable': 2 });
    await expectValid(r.element);
    const p = renameTestOutcome(base, 'PASSED', 'PASS');
    expect(p.counts).toEqual({ declaration: 1, rule: 1, feedback: 1 });
    const xml = text(p.element);
    expect(xml).toContain('outcome-identifier="PASS"');
    expect(xml).toContain('>yes<'); // the feedback value is not touched
    await expectValid(p.element);
  });

  it('does not touch item variables (test-variables, q1.SCORE) and keeps the feedback rule intact', () => {
    const r = renameTestOutcome(test(), 'BONUS', 'EXTRA');
    const xml = text(r.element);
    expect(xml).toContain('variable-identifier="SCORE"');
    expect(xml).toContain('identifier="q1.SCORE"');
  });

  it('follows the rules written by writeTestScore and refuses the managed outcomes', () => {
    const scored = rp.writeTestScore(test(), {
      kind: 'sum',
      weighted: false,
      categories: [],
      feedback: [{ threshold: 1, identifier: 'F1', title: '' }],
    });
    for (const name of ['SCORE', 'MAXSCORE', 'FEEDBACK'])
      expect(renameTestOutcome(scored, name, 'ELSE')).toMatchObject({
        changed: false,
        refused: 'managed-by-score',
      });
    expect(renameTestOutcome(scored, 'BONUS', 'SCORE_X')).toMatchObject({
      refused: 'managed-by-score',
    });
    expect(renameTestOutcome(scored, 'BONUS', 'EXTRA').changed).toBe(true);
    expect(rp.readTestScore(renameTestOutcome(scored, 'BONUS', 'EXTRA').element)).not.toBeNull();
  });

  it('refuses unknown, invalid and taken names', () => {
    const base = test();
    expect(renameTestOutcome(base, 'NOPE', 'X')).toMatchObject({ refused: 'unknown-name' });
    expect(renameTestOutcome(base, 'BONUS', '1x')).toMatchObject({ refused: 'invalid-name' });
    expect(renameTestOutcome(base, 'BONUS', 'PASSED')).toMatchObject({ refused: 'name-taken' });
    expect(renameTestOutcome(base, 'BONUS', 'BONUS')).toMatchObject({ refused: 'unchanged' });
  });
});

describe('renameItemRef (TEST-04, info§2.11)', () => {
  it('[TEST-04] renames the ref, itemId.VAR in expressions and branch targets; categories stay; XSD-valid', async () => {
    const base = test();
    const r = renameItemRef(base, 'q1', 'first');
    expect(r.counts).toEqual({ 'item-ref': 1, expression: 2 });
    const xml = text(r.element);
    expect(xml).toContain('identifier="first.SCORE"');
    expect(xml).toContain('category="q1"');
    expect(xml).toContain('include-category="q1"');
    expect(xml).not.toContain('identifier="q1"');
    await expectValid(r.element);
    const t = renameItemRef(base, 'q3', 'third');
    expect(t.counts).toEqual({ 'item-ref': 1, branch: 1 });
    expect(text(t.element)).toContain('target="third"');
    await expectValid(t.element);
  });

  it('refuses a name taken anywhere in the test (part, section, item ref), a dot, an invalid or unknown name', () => {
    const base = test();
    expect(renameItemRef(base, 'q1', 'q2')).toMatchObject({ refused: 'name-taken' });
    expect(renameItemRef(base, 'q1', 'P1')).toMatchObject({ refused: 'name-taken' });
    expect(renameItemRef(base, 'q1', 'S1')).toMatchObject({ refused: 'name-taken' });
    expect(renameItemRef(base, 'q1', 'a.b')).toMatchObject({ refused: 'invalid-name' });
    expect(renameItemRef(base, 'q1', '9')).toMatchObject({ refused: 'invalid-name' });
    expect(renameItemRef(base, 'nope', 'x')).toMatchObject({ refused: 'unknown-name' });
    expect(renameItemRef(base, 'S1', 'x')).toMatchObject({ refused: 'unknown-name' });
    expect(renameItemRef(base, 'q1', 'q1').element).toBe(base);
  });
});

const parts = (): XmlElement =>
  parseXml(
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
      <qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">
        <qti-branch-rule target="P2"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
        <qti-assessment-section identifier="S_A" title="a" visible="true">
          <qti-branch-rule target="S_B"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>
          <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
        </qti-assessment-section>
        <qti-assessment-section identifier="S_B" title="b" visible="true"><qti-assessment-item-ref identifier="q2" href="q2.xml"/></qti-assessment-section>
        <qti-assessment-section-ref identifier="S_R" href="r.xml"/>
      </qti-test-part>
      <qti-test-part identifier="P2" navigation-mode="linear" submission-mode="individual">
        <qti-assessment-section identifier="S_C" title="c" visible="true"><qti-assessment-item-ref identifier="q3" href="q3.xml"/></qti-assessment-section>
      </qti-test-part>
    </qti-assessment-test>`,
  ).root;

describe('renameSection (parts, sections and section refs; TEST-04, ADR 0037 §2)', () => {
  it('[TEST-04] renames a section with branch targets and its section score; the score settings still read it', async () => {
    const withScore = rp.ensureSectionScore(parts(), 'S_B').test;
    expect(rp.findSectionScores(withScore)).toMatchObject([
      { section: 'S_B', outcome: 'SCORE_S_B' },
    ]);
    const r = renameSection(withScore, 'S_B', 'second');
    expect(r.counts).toEqual({
      section: 1,
      branch: 1,
      'section-score': 2,
      declaration: 1,
      rule: 1,
    });
    expect(rp.findSectionScores(r.element)).toMatchObject([
      { section: 'second', outcome: 'SCORE_second' },
    ]);
    expect(text(r.element)).not.toContain('S_B');
    await expectValid(r.element);
  });

  it('[TEST-04] a part: its identifier and the branch rules that jump to it', async () => {
    const r = renameSection(parts(), 'P2', 'second-part');
    expect(r.counts).toEqual({ part: 1, branch: 1 });
    expect(text(r.element)).toContain('target="second-part"');
    await expectValid(r.element);
  });

  it('[info§7.5] a section ref is renamed like a section', async () => {
    const r = renameSection(parts(), 'S_R', 'shared');
    expect(r.counts).toEqual({ section: 1 });
    await expectValid(r.element);
  });

  it('keeps the name of a section score when the new score name is taken', () => {
    const base = rp.ensureSectionScore(parts(), 'S_B').test;
    const taken = rp.setTestOutcome(base, {
      identifier: 'SCORE_second',
      cardinality: 'single',
      baseType: 'float',
    });
    const r = renameSection(taken, 'S_B', 'second');
    expect(r.changed).toBe(true);
    expect(rp.findSectionScores(r.element)).toMatchObject([
      { section: 'second', outcome: 'SCORE_S_B' },
    ]);
  });

  it('refuses a name taken by any part, section, section ref or item ref, a dot, an invalid or unknown name, an item ref', () => {
    const base = parts();
    for (const to of ['P1', 'S_A', 'S_R', 'q1'])
      expect(renameSection(base, 'S_B', to), to).toMatchObject({ refused: 'name-taken' });
    expect(renameSection(base, 'S_B', 'a.b')).toMatchObject({ refused: 'invalid-name' });
    expect(renameSection(base, 'S_B', '1')).toMatchObject({ refused: 'invalid-name' });
    expect(renameSection(base, 'nope', 'x')).toMatchObject({ refused: 'unknown-name' });
    expect(renameSection(base, 'q1', 'x')).toMatchObject({ refused: 'unknown-name' });
    expect(renameSection(base, 'S_B', 'S_B').element).toBe(base);
  });
});

describe('renameItemVariableInPackage (tests that use the item; variable-mapping, template-default)', () => {
  const small = (id: string, extra = ''): string =>
    `<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false">
      <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
      <qti-outcome-declaration identifier="S" cardinality="single" base-type="float"/>
      <qti-template-declaration identifier="T1" cardinality="single" base-type="integer"/>${extra}
      <qti-item-body><p>x</p></qti-item-body>
      <qti-response-processing><qti-set-outcome-value identifier="S"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-processing>
    </qti-assessment-item>`;
  const testXml = (
    id: string,
    refs: string,
    op = '<qti-sum><qti-test-variables variable-identifier="S"/></qti-sum>',
  ): string =>
    `<qti-assessment-test xmlns="${NS}" identifier="${id}" title="${id}">
      <qti-outcome-declaration identifier="TOTAL" cardinality="single" base-type="float"/>
      <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="Sec" title="s" visible="true">${refs}</qti-assessment-section></qti-test-part>
      <qti-outcome-processing><qti-set-outcome-value identifier="TOTAL">${op}</qti-set-outcome-value></qti-outcome-processing>
    </qti-assessment-test>`;
  const refA =
    '<qti-assessment-item-ref identifier="a" href="../items/q1.xml"><qti-variable-mapping source-identifier="S" target-identifier="TOTAL"/><qti-template-default template-identifier="T1"><qti-base-value base-type="integer">3</qti-base-value></qti-template-default></qti-assessment-item-ref>';
  const refB = '<qti-assessment-item-ref identifier="b" href="../items/q2.xml"/>';
  const docs = (): Map<string, ReturnType<typeof parseXml>> =>
    new Map([
      ['items/q1.xml', parseXml(small('q1'))],
      ['items/q2.xml', parseXml(small('q2'))],
      [
        'tests/t1.xml',
        parseXml(
          testXml(
            't1',
            refA + refB,
            '<qti-sum><qti-variable identifier="a.S"/><qti-variable identifier="b.S"/><qti-test-variables variable-identifier="S"/></qti-sum>',
          ),
        ),
      ],
      [
        'tests/t2.xml',
        parseXml(testXml('t2', refA.replace('identifier="a"', 'identifier="solo"'))),
      ],
      ['tests/other.xml', parseXml(testXml('other', refB))],
      [
        'sections/s.xml',
        parseXml(
          `<qti-assessment-section xmlns="${NS}" identifier="shared" title="s" visible="true"><qti-assessment-item-ref identifier="sx" href="../items/q1.xml"/></qti-assessment-section>`,
        ),
      ],
      [
        'tests/t3.xml',
        parseXml(
          `<qti-assessment-test xmlns="${NS}" identifier="t3" title="t3">
            <qti-outcome-declaration identifier="TOTAL" cardinality="single" base-type="float"/>
            <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section-ref identifier="ref" href="../sections/s.xml"/></qti-test-part>
            <qti-outcome-processing><qti-set-outcome-value identifier="TOTAL"><qti-variable identifier="sx.S"/></qti-set-outcome-value></qti-outcome-processing>
          </qti-assessment-test>`,
        ),
      ],
    ]);

  it('[asi-3.0.1] renames in the item, in the mappings and expressions of the tests that use it, XSD-valid', async () => {
    const all = docs();
    const r = renameItemVariableInPackage(all, 'items/q1.xml', 'S', 'POINTS');
    expect(r.changed).toBe(true);
    expect([...r.documents.keys()].sort()).toEqual([
      'items/q1.xml',
      'tests/t1.xml',
      'tests/t2.xml',
      'tests/t3.xml',
    ]);
    expect(r.perDocument.get('tests/t1.xml')?.counts).toEqual({ expression: 1, mapping: 1 });
    expect(r.perDocument.get('tests/t3.xml')?.counts).toEqual({ expression: 1 });
    const t1 = text(r.documents.get('tests/t1.xml')?.root as XmlElement);
    expect(t1).toContain('identifier="a.POINTS"');
    expect(t1).toContain('identifier="b.S"'); // another item, same name: untouched
    expect(t1).toContain('source-identifier="POINTS"');
    expect(t1).toContain('target-identifier="TOTAL"');
    expect(t1).toContain('template-identifier="T1"');
    expect(text(r.documents.get('tests/t3.xml')?.root as XmlElement)).toContain(
      'identifier="sx.POINTS"',
    );
    expect(r.total).toBe([...r.perDocument.values()].reduce((n, d) => n + d.total, 0));
    for (const [path, doc] of r.documents) await expectValid(doc.root, path);
    // pure: the input is untouched
    expect(text(all.get('tests/t1.xml')?.root as XmlElement)).toContain('a.S');
  });

  it('test-variables names the variable for all items: renamed only when no other item of the test has it', () => {
    const r = renameItemVariableInPackage(docs(), 'items/q1.xml', 'S', 'POINTS');
    // t1 has q2 with S too: left alone and listed; t2 has only q1: renamed
    expect(r.ambiguous).toEqual([
      {
        documentPath: 'tests/t1.xml',
        path: '/qti-assessment-test[1]/qti-outcome-processing[1]/qti-set-outcome-value[1]/qti-sum[1]/qti-test-variables[1]',
      },
    ]);
    expect(text(r.documents.get('tests/t1.xml')?.root as XmlElement)).toContain(
      'variable-identifier="S"',
    );
    expect(text(r.documents.get('tests/t2.xml')?.root as XmlElement)).toContain(
      'variable-identifier="POINTS"',
    );
  });

  it('the template-default of the item ref follows the template variable', () => {
    const r = renameItemVariableInPackage(docs(), 'items/q1.xml', 'T1', 'N');
    expect(r.perDocument.get('tests/t1.xml')?.counts).toEqual({ mapping: 1 });
    expect(text(r.documents.get('tests/t1.xml')?.root as XmlElement)).toContain(
      'template-identifier="N"',
    );
    expect(r.documents.has('tests/other.xml')).toBe(false);
  });

  it('refuses like renameItemVariable, and for an item that is not there; nothing is returned', () => {
    const all = docs();
    for (const [from, to, why] of [
      ['S', 'T1', 'name-taken'],
      ['S', 'duration', 'reserved-name'],
      ['S', '1x', 'invalid-name'],
      ['NOPE', 'X', 'unknown-name'],
    ] as const) {
      const r = renameItemVariableInPackage(all, 'items/q1.xml', from, to);
      expect(r).toMatchObject({ changed: false, refused: why, total: 0 });
      expect(r.documents.size).toBe(0);
    }
    expect(renameItemVariableInPackage(all, 'items/none.xml', 'S', 'X')).toMatchObject({
      refused: 'unknown-name',
    });
  });
});
