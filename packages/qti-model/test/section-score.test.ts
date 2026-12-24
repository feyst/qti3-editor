import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseXml, serializeXml, QTI_ASI_NAMESPACE, rp } from '../src';

const NS = QTI_ASI_NAMESPACE;
const example = readFileSync(
  join(__dirname, '../../../docs/besluiten/voorbeelden/0037-sectiescore-sprong.xml'),
  'utf8',
);
const plain = (sections: string): string =>
  `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">${sections}</qti-test-part>
    <qti-test-part identifier="P2" navigation-mode="linear" submission-mode="individual">
      <qti-assessment-section identifier="S_X" title="x" visible="true"><qti-assessment-item-ref identifier="q9" href="q9.xml"/></qti-assessment-section>
    </qti-test-part>
    <qti-outcome-processing><qti-outcome-condition><qti-outcome-if><qti-not><qti-is-null><qti-test-variables variable-identifier="SCORE" weight-identifier="W"/></qti-is-null></qti-not><qti-set-outcome-value identifier="SCORE"><qti-sum><qti-test-variables variable-identifier="SCORE" weight-identifier="W"/></qti-sum></qti-set-outcome-value></qti-outcome-if></qti-outcome-condition></qti-outcome-processing>
  </qti-assessment-test>`;
const sec = (id: string, items: string[], inner = ''): string =>
  `<qti-assessment-section identifier="${id}" title="${id}" visible="true">${inner}${items
    .map((i) => `<qti-assessment-item-ref identifier="${i}" href="${i}.xml"/>`)
    .join('')}</qti-assessment-section>`;
const test = parseXml(
  plain(sec('S_A', ['q1', 'q2']) + sec('S_B', ['q3', 'q4', 'q5']) + sec('S_C', ['q6'])),
).root;

describe('section scores (ADR 0037 §2)', () => {
  it('[ADR 0037 §2] recognises the reference example, and nothing in a test without them', () => {
    expect(rp.findSectionScores(parseXml(example).root)).toEqual([
      { section: 'S_A', outcome: 'SCORE_S_A' },
    ]);
    expect(rp.findSectionScores(test)).toEqual([]);
  });

  it('[ADR 0037 §2] ensureSectionScore makes declaration and guard first, with the test weight; idempotent', () => {
    const { test: t, outcome } = rp.ensureSectionScore(test, 'S_A');
    expect(outcome).toBe('SCORE_S_A');
    expect(rp.findSectionScores(t)).toEqual([
      { section: 'S_A', outcome: 'SCORE_S_A', weightIdentifier: 'W' },
    ]);
    const xml = serializeXml({ declaration: null, prologue: [], root: t, epilogue: [] });
    expect(xml.indexOf('SCORE_S_A')).toBeLessThan(xml.indexOf('identifier="SCORE"'));
    expect(rp.ensureSectionScore(t, 'S_A').test).toBe(t);
    expect(rp.findSectionScores(test)).toEqual([]); // input untouched
    const two = rp.ensureSectionScore(t, 'S_B').test;
    expect(rp.findSectionScores(two).map((s) => s.section)).toEqual(['S_A', 'S_B']);
  });

  it('[ADR 0037 §2] a taken name gets _2; sectionOfScoreOutcome goes back', () => {
    const taken = parseXml(
      plain(sec('S_A', ['q1'])).replace(
        '<qti-test-part identifier="P1"',
        '<qti-outcome-declaration identifier="SCORE_S_A" cardinality="single" base-type="integer"/><qti-test-part identifier="P1"',
      ),
    ).root;
    expect(rp.sectionScoreOutcome(taken, 'S_A')).toBe('SCORE_S_A_2');
    expect(rp.sectionOfScoreOutcome(taken, 'SCORE_S_A_2')).toBe('S_A');
    expect(rp.sectionOfScoreOutcome(taken, 'SCORE_S_A')).toBeNull();
    expect(rp.sectionOfScoreOutcome(taken, 'SCORE_nope')).toBeNull();
  });

  it('[ADR 0037 §2] a deviating form is not recognised (own rules)', () => {
    const t = rp.ensureSectionScore(test, 'S_A').test;
    const xml = serializeXml({ declaration: null, prologue: [], root: t, epilogue: [] }).replace(
      '<qti-is-null>',
      '<qti-is-null><qti-product>',
    );
    expect(
      rp.findSectionScores(
        parseXml(xml.replace('</qti-is-null>', '</qti-product></qti-is-null>')).root,
      ),
    ).toEqual([]);
    const noView = serializeXml({ declaration: null, prologue: [], root: t, epilogue: [] }).replace(
      ' view="author"',
      '',
    );
    expect(rp.findSectionScores(parseXml(noView).root)).toEqual([]);
  });

  it('[ADR 0037 §2] setPathRule puts the rule before the children, makes the score, removal prunes', () => {
    const rule: rp.PathRule = {
      kind: 'branch-rule',
      outcome: 'SCORE_S_A',
      op: 'lt',
      value: 2,
      target: 'S_C',
    };
    const t = rp.setPathRule(test, 'S_A', 0, rule);
    expect(rp.findSectionScores(t).map((s) => s.outcome)).toEqual(['SCORE_S_A']);
    const owner = rp.setPathRule(t, 'S_A', 5, {
      kind: 'pre-condition',
      outcome: 'SCORE_S_A',
      op: 'gte',
      value: 1,
    });
    const names = (
      owner.children
        .flatMap((c) => (c.kind === 'element' ? [c] : []))
        .find((c) => c.name === 'qti-test-part')?.children ?? []
    )
      .flatMap((c) => (c.kind === 'element' ? [c] : []))[0]
      ?.children.flatMap((c) => (c.kind === 'element' ? [c.name] : []));
    expect(names).toEqual([
      'qti-pre-condition',
      'qti-branch-rule',
      'qti-assessment-item-ref',
      'qti-assessment-item-ref',
    ]);
    const half = rp.setPathRule(owner, 'S_A', 0, null);
    expect(rp.findSectionScores(half)).toHaveLength(1); // the branch rule still reads it
    const gone = rp.setPathRule(half, 'S_A', 0, null);
    expect(rp.findSectionScores(gone)).toEqual([]);
    expect(
      serializeXml({ declaration: null, prologue: [], root: gone, epilogue: [] }),
    ).not.toContain('SCORE_S_A');
  });

  it('[ADR 0037 §2] syncSectionScoreWeights follows the test score', () => {
    const t = rp.ensureSectionScore(test, 'S_A').test;
    const xml = serializeXml({ declaration: null, prologue: [], root: t, epilogue: [] }).replaceAll(
      ' weight-identifier="W"',
      '',
    );
    const off = parseXml(xml).root;
    expect(rp.findSectionScores(off)[0]?.weightIdentifier).toBeUndefined();
    const on = rp.syncSectionScoreWeights(
      parseXml(
        xml.replace(
          '<qti-test-variables variable-identifier="SCORE"/>',
          '<qti-test-variables variable-identifier="SCORE" weight-identifier="W"/>',
        ),
      ).root,
    );
    expect(rp.findSectionScores(on)[0]?.weightIdentifier).toBe('W');
  });
});

describe('setPathRule keeps the order (info§5.23)', () => {
  it('[info§5.23] replacing a branch rule keeps its place among several', () => {
    const r = (v: number, target: string): rp.PathRule => ({
      kind: 'branch-rule',
      outcome: 'SCORE_S_A',
      op: 'lt',
      value: v,
      target,
    });
    let t = rp.setPathRule(test, 'S_A', 0, r(1, 'S_B'));
    t = rp.setPathRule(t, 'S_A', 1, r(2, 'S_C'));
    t = rp.setPathRule(t, 'S_A', 0, r(3, 'q6'));
    const owner = rp.findSectionScores(t).length;
    expect(owner).toBe(1);
    const sec = JSON.stringify(t);
    expect(sec.indexOf('"3"')).toBeLessThan(sec.indexOf('"2"'));
    // replacing the only reader with a rule on another outcome prunes the unused score
    const gone = rp.setPathRule(rp.setPathRule(test, 'S_A', 0, r(1, 'S_B')), 'S_A', 0, {
      kind: 'branch-rule',
      outcome: 'SCORE',
      op: 'lt',
      value: 1,
      target: 'S_B',
    });
    expect(rp.findSectionScores(gone)).toEqual([]);
  });
});

describe('section-ref in jumps (info§7.5)', () => {
  it('[info§7.5] a skipped qti-assessment-section-ref is a section (a leaf), not an item', () => {
    const t = parseXml(
      plain(
        sec('S_A', ['q1']) +
          `<qti-assessment-section-ref identifier="R1" href="r1.xml"/>` +
          sec('S_C', ['q6']),
      ),
    ).root;
    expect(rp.jumpTargets(t, 'S_A')).toContain('R1');
    expect(rp.jumpSkips(t, 'S_A', 'S_C')).toEqual({ sections: ['R1'], items: [], parts: [] });
  });
});

describe('path rules and jumps (info§2.8.3.2)', () => {
  it('[info§2.8.3.2] build and read a rule; a formula of your own is null', () => {
    const el = rp.buildPathRule('branch-rule', { outcome: 'SCORE_S_A', op: 'lt', value: 3 }, 'S_C');
    expect(rp.readPathRule(el)).toEqual({
      kind: 'branch-rule',
      outcome: 'SCORE_S_A',
      op: 'lt',
      value: 3,
      target: 'S_C',
    });
    const pre = rp.buildPathRule('pre-condition', { outcome: 'X', op: 'equal', value: 1.5 });
    expect(rp.readPathRule(pre)).toEqual({
      kind: 'pre-condition',
      outcome: 'X',
      op: 'equal',
      value: 1.5,
    });
    const own = parseXml(
      `<qti-branch-rule xmlns="${NS}" target="S_C"><qti-and><qti-variable identifier="A"/><qti-variable identifier="B"/></qti-and></qti-branch-rule>`,
    ).root;
    expect(rp.readPathRule(own)).toBeNull();
  });

  it('[info§2.8.3.2, TEST-02] targets are later elements of the same part plus EXIT_*', () => {
    expect(rp.jumpTargets(test, 'S_A')).toEqual([
      'S_B',
      'q3',
      'q4',
      'q5',
      'S_C',
      'q6',
      'EXIT_TESTPART',
      'EXIT_TEST',
    ]);
    expect(rp.jumpTargets(test, 'q4')).toEqual([
      'q5',
      'S_C',
      'q6',
      'EXIT_SECTION',
      'EXIT_TESTPART',
      'EXIT_TEST',
    ]);
    expect(rp.jumpTargets(test, 'P1')).toEqual(['P2', 'EXIT_TESTPART', 'EXIT_TEST']);
  });

  it('[info§2.8.3.2] a jump skips the sections and items in between', () => {
    expect(rp.jumpSkips(test, 'S_A', 'S_C')).toEqual({
      sections: ['S_B'],
      items: ['q3', 'q4', 'q5'],
      parts: [],
    });
    expect(rp.jumpSkips(test, 'q3', 'q5')).toEqual({ sections: [], items: ['q4'], parts: [] });
    expect(rp.jumpSkips(test, 'q3', 'EXIT_SECTION')).toEqual({
      sections: [],
      items: ['q4', 'q5'],
      parts: [],
    });
    expect(rp.jumpSkips(test, 'S_A', 'EXIT_TEST')).toEqual({
      sections: ['S_B', 'S_C', 'S_X'],
      items: ['q3', 'q4', 'q5', 'q6', 'q9'],
      parts: ['P2'],
    });
    expect(rp.jumpSkips(test, 'S_A', 'EXIT_TESTPART').items).toEqual(['q3', 'q4', 'q5', 'q6']);
  });

  it('[info§2.8.3.2] what a jump skips, per section: an item counts with its own section only', () => {
    // From an item of S_A to the item of S_C: the rest of S_A on its own, S_B as a whole.
    expect(rp.jumpSkipGroups(test, 'q1', 'q6')).toEqual([
      { id: 'q2', kind: 'item', items: null },
      { id: 'S_B', kind: 'section', items: 3 },
    ]);
    // Into the middle of S_B: S_B is not skipped, two of its items are (walkthrough branch rules, K5).
    expect(rp.jumpSkipGroups(test, 'S_A', 'q5')).toEqual([
      { id: 'q3', kind: 'item', items: null },
      { id: 'q4', kind: 'item', items: null },
    ]);
    expect(rp.jumpSkipGroups(test, 'S_A', 'S_C')).toEqual([
      { id: 'S_B', kind: 'section', items: 3 },
    ]);
    // A part skipped as a whole is one group; its sections are not named again.
    expect(rp.jumpSkipGroups(test, 'S_B', 'EXIT_TEST')).toEqual([
      { id: 'S_C', kind: 'section', items: 1 },
      { id: 'P2', kind: 'part', items: 1 },
    ]);
    expect(rp.jumpSkipGroups(test, 'S_A', 'nowhere')).toEqual([]);
  });
});
