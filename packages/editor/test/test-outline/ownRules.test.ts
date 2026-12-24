// Edit rules myself, Rules › Variables and the style sheets of a test (ADR 0046 §6 and aanvulling
// 2026-12-05 §3, §5). Spec: info§2.9 and info§5.152 (outcome processing and its rules),
// info§4.5 / info§5.34 (outcome and context declarations at test level), info§7.36 (stylesheet),
// info§2.11.2 (group F only in outcome processing, EXPR-02). Every written test is checked against
// the ASI 3.0.1 XSD.
import { parseItem, rp, validate, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  checkCondition,
  envOf,
  parseFormula,
  printFormula,
  ruleProblems,
  testOutline as T,
  trEn,
  type ExprProblem,
} from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const TEST = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="t" title="Own rules">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="q2.xml"/>
    </qti-assessment-section>
    <qti-assessment-section identifier="B" title="Section B" visible="true">
      <qti-assessment-item-ref identifier="q3" href="q3.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const item = (id: string): XmlElement =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>a</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">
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
const ITEMS = Object.fromEntries(['q1', 'q2', 'q3'].map((q) => [`${q}.xml`, item(q)]));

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
const standard = (doc: T.TestDocument) =>
  T.setScore(doc, { kind: 'sum', weighted: false, categories: [], feedback: [] }).doc;
const f = (src: string) => parseFormula(src, false, trEn);
const run = (doc: T.TestDocument, answer: 'right' | 'wrong' = 'right') =>
  rp.runTest(doc.root, { items: ITEMS, answer: () => answer });

describe('Edit rules myself', () => {
  it('reads the standard rules as rules of the scoring editor and writes them back unchanged', () => {
    const doc = standard(open());
    const rules = T.readOwnRules(doc);
    expect(rules.map((r) => r.t)).toEqual(['set', 'set']);
    expect(T.hasOwnRules(doc)).toBe(false);
    const back = T.writeOwnRules(doc, rules);
    expect(T.readScore(back)).toMatchObject({ kind: 'sum', weighted: false });
    expectValid(back);
  });

  it('adds an If with a Set inside and an Otherwise; the test then has its own rules', () => {
    let doc = standard(open());
    doc = T.addVariable(doc, 'outcome', 'PASSED', 'boolean', 'single').doc;
    let rules = T.readOwnRules(doc);
    let edit = T.insertOwnRule(doc, rules, [1], T.newRule('if', '', f('SCORE >= 2')));
    expect(edit.pos).toEqual([2, 0]);
    rules = edit.rules;
    edit = T.insertOwnRule(doc, rules, [2, 0], T.newRule('set', 'PASSED', f('TRUE')));
    expect(edit.pos).toEqual([2, 0, 0]);
    rules = edit.rules;
    edit = T.addOwnBranch(doc, rules, [2, 0], 'else', null);
    rules = T.insertOwnRule(
      doc,
      edit.rules,
      edit.pos,
      T.newRule('set', 'PASSED', f('FALSE')),
    ).rules;
    doc = T.writeOwnRules(doc, rules);
    const xml = expectValid(doc);
    expect(xml).toContain('<qti-outcome-condition>');
    expect(xml).toContain('<qti-outcome-else>');
    expect(xml).toContain('<qti-set-outcome-value identifier="PASSED">');
    expect(T.hasOwnRules(doc)).toBe(true);
    expect(T.ownRows(doc, T.readOwnRules(doc)).map((r) => `${String(r.depth)}${r.kind}`)).toEqual([
      '0set',
      '0set',
      '0if',
      '1set',
      '0else',
      '1set',
    ]);
    expect(run(doc).outcomes['PASSED']?.value).toBe(true);
    expect(run(doc, 'wrong').outcomes['PASSED']?.value).toBe(false);
  });

  it('changes, moves and deletes rules; the If goes only when an Otherwise if can take its place', () => {
    let doc = standard(open());
    let rules = T.readOwnRules(doc);
    rules = T.changeOwnRule(doc, rules, [0], { x: f('2.5 * 2') }).rules;
    const first = rules[0];
    expect(first?.t === 'set' && first.x ? printFormula(first.x) : '').toBe('2.5 * 2');
    expect(T.moveOwnRule(doc, rules, [0], 'up').message).toBe('alreadyFirst');
    const moved = T.moveOwnRule(doc, rules, [0], 'down');
    expect(moved.pos).toEqual([1]);
    expect(moved.rules.map((r) => (r.t === 'set' ? r.id : r.t))).toEqual(['MAXSCORE', 'SCORE']);

    rules = T.insertOwnRule(doc, rules, null, T.newRule('if', '', f('SCORE > 1'))).rules;
    rules = T.addOwnBranch(doc, rules, [2, 0], 'else', null).rules;
    expect(T.deleteOwnRule(doc, rules, [2, 0]).message).toBe('keepIf');
    rules = T.addOwnBranch(doc, rules, [2], 'else-if', f('SCORE > 0')).rules;
    expect((rules[2] as { br: { t: string }[] }).br.map((b) => b.t)).toEqual([
      'if',
      'else-if',
      'else',
    ]);
    expect(T.addOwnBranch(doc, rules, [2], 'else', null).message).toBe('hasOtherwise');
    rules = T.deleteOwnRule(doc, rules, [2, 0]).rules;
    expect((rules[2] as { br: { t: string }[] }).br.map((b) => b.t)).toEqual(['if', 'else']);
    rules = T.deleteOwnRule(doc, rules, [2]).rules;
    expect(rules).toHaveLength(2);
    doc = T.writeOwnRules(doc, rules);
    expectValid(doc);
  });

  it('keeps the section score of a jump locked', () => {
    let doc = standard(open());
    doc = T.setRule(doc, at(doc, 'A'), 0, {
      kind: 'branch-rule',
      condition: { outcome: 'SCORE_A', op: 'lt', value: 1 },
      target: 'EXIT_TEST',
    }).doc;
    const rules = T.readOwnRules(doc);
    const locked = T.lockedRules(doc, rules);
    expect(locked.size).toBe(1);
    const i = [...locked][0] ?? -1;
    expect(T.deleteOwnRule(doc, rules, [i]).message).toBe('locked');
    expect(T.ownRows(doc, rules).filter((r) => r.locked).length).toBeGreaterThan(0);
    const back = T.writeOwnRules(doc, rules);
    expect(rp.findSectionScores(back.root).map((s) => s.outcome)).toEqual(['SCORE_A']);
    expectValid(back);
  });

  it('removes the outcome processing when the last rule goes', () => {
    let doc = standard(open());
    let rules = T.readOwnRules(doc);
    rules = T.deleteOwnRule(doc, rules, [0]).rules;
    rules = T.deleteOwnRule(doc, rules, [0]).rules;
    doc = T.writeOwnRules(doc, rules);
    expect(T.writeTestDocument(doc)).not.toContain('qti-outcome-processing');
    expectValid(doc);
  });

  it('checks a formula at test level: group F is allowed here, the type must fit', () => {
    const doc = standard(open());
    const env = { ...envOf(doc.root), testLevel: true };
    const rules = T.readOwnRules(doc);
    const score = rules[0];
    expect(score && ruleProblems(env, score, trEn)).toEqual([]);
    const bad = T.newRule('set', 'SCORE', f('"x"'));
    expect(ruleProblems(env, bad, trEn).map((p) => p.rule)).toContain('RP-02');
    const errs: ExprProblem[] = [];
    checkCondition(f('SCORE >= 1'), env, errs, trEn);
    expect(errs).toEqual([]);
  });
});

describe('Rules › Variables', () => {
  it('lists the declarations with the ones the editor writes, and adds, changes and removes', () => {
    let doc = standard(open());
    expect(T.testVariables(doc).map((v) => `${v.id}${v.byEditor ? '*' : ''}`)).toEqual([
      'SCORE*',
      'MAXSCORE*',
    ]);
    doc = T.addVariable(doc, 'outcome', 'GRADE', 'float', 'single').doc;
    expect(T.addVariable(doc, 'outcome', 'GRADE', 'float', 'single').message).toBe(
      'variableExists',
    );
    doc = T.addVariable(doc, 'context', 'LOCALE', 'string', 'single').doc;
    const grade = T.testVariables(doc).find((v) => v.id === 'GRADE');
    if (!grade) throw new Error('no GRADE');
    doc = T.saveVariable(doc, 'GRADE', {
      ...grade,
      interpretation: 'Grade from 1 to 10',
      longInterpretation: 'https://example.org/grades',
      normalMinimum: '1',
      normalMaximum: '10',
      masteryValue: '5.5',
      view: ['author', 'scorer'],
      externalScored: 'human',
      defaultValues: [{ text: '1', attributes: {} }],
      table: {
        kind: 'interpolation',
        defaultValue: '1',
        entries: [
          { source: '0', target: '1', includeBoundary: 'true' },
          { source: '10', target: '10', includeBoundary: 'true' },
        ],
      },
    }).doc;
    const xml = expectValid(doc);
    expect(xml).toContain('external-scored="human"');
    expect(xml).toContain('interpretation="Grade from 1 to 10"');
    expect(xml).toContain('<qti-interpolation-table');
    expect(xml).toMatch(/<qti-context-declaration [^>]*identifier="LOCALE"/);
    const score = T.testVariables(doc).find((v) => v.id === 'SCORE');
    if (!score) throw new Error('no SCORE');
    expect(T.saveVariable(doc, 'SCORE', { ...score, id: 'TOTAL' }).message).toBe(
      'variableByEditor',
    );
    expect(T.saveVariable(doc, 'SCORE', { ...score, interpretation: 'Total' }).changed).toBe(true);
    expect(T.deleteVariable(doc, 'outcome', 'SCORE').message).toBe('variableByEditor');
    doc = T.deleteVariable(doc, 'outcome', 'GRADE').doc;
    expect(T.testVariables(doc).map((v) => v.id)).not.toContain('GRADE');
    expectValid(doc);
  });

  it('does not remove a variable a rule still uses', () => {
    let doc = standard(open());
    doc = T.addVariable(doc, 'outcome', 'PASSED', 'boolean', 'single').doc;
    const rules = T.insertOwnRule(
      doc,
      T.readOwnRules(doc),
      null,
      T.newRule('set', 'PASSED', f('SCORE >= 2')),
    ).rules;
    doc = T.writeOwnRules(doc, rules);
    expect(T.variableInUse(doc, 'PASSED')).toBe(true);
    expect(T.deleteVariable(doc, 'outcome', 'PASSED').message).toBe('variableInUse');
  });
});

describe('style sheets of the test', () => {
  it('writes them after the declarations and before the parts, in order', () => {
    let doc = standard(open());
    const result = T.setStylesheets(doc, [
      { href: 'styles/test.css', type: 'text/css', media: 'screen', title: 'Main' },
      { href: 'styles/print.css', type: '', media: 'print', title: '' },
      { href: '', type: 'text/css', media: '', title: 'left out' },
    ]);
    expect(result.params?.['count']).toBe('2');
    doc = result.doc;
    expect(T.testStylesheets(doc).map((s) => s.href)).toEqual([
      'styles/test.css',
      'styles/print.css',
    ]);
    expect(T.testStylesheets(doc)[1]?.type).toBe('text/css');
    const xml = expectValid(doc);
    expect(xml.indexOf('qti-stylesheet')).toBeGreaterThan(xml.indexOf('qti-outcome-declaration'));
    expect(xml.indexOf('qti-stylesheet')).toBeLessThan(xml.indexOf('qti-test-part'));
    expect(T.setStylesheets(doc, T.testStylesheets(doc)).changed).toBe(false);
    doc = T.setStylesheets(doc, []).doc;
    expect(T.testStylesheets(doc)).toEqual([]);
  });
});

describe('groups of rules (ADR 0054 section 3 and aanvulling; info§5.103, info§5.103.1)', () => {
  it('Group, rename, Alt+Shift+Right and Left, Ungroup: an outcome-processing-fragment with its name, same result', () => {
    let doc = standard(open());
    doc = T.addVariable(doc, 'outcome', 'BONUS', 'float', 'single').doc;
    let rules = T.readOwnRules(doc);
    rules = T.insertOwnRule(doc, rules, [1], T.newRule('set', 'BONUS', f('1.0'))).rules;
    const before = run(T.writeOwnRules(doc, rules)).outcomes;
    // Group the Set of MAXSCORE (row 1).
    let edit = T.groupOwnRule(doc, rules, [1], 'Group 1');
    expect(edit.message).toBe('grouped');
    rules = edit.rules;
    let xml = expectValid(T.writeOwnRules(doc, rules));
    expect(xml).toMatch(
      /<qti-outcome-processing-fragment>\s*<!--qte-label: Group 1 -->\s*<qti-set-outcome-value identifier="MAXSCORE">/,
    );
    // The rules of a group run in order (info§5.103.1): the same outcomes.
    expect(run(T.writeOwnRules(doc, rules)).outcomes).toEqual(before);
    rules = T.renameOwnGroup(rules, [1], 'Maximum').rules;
    // Alt+Shift+Right: the Set of BONUS (row 2) goes into the group above.
    edit = T.moveIntoGroup(doc, rules, [2]);
    expect(edit.pos).toEqual([1, 1]);
    rules = edit.rules;
    expect(T.ownRows(doc, rules).map((r) => [r.kind, r.depth])).toEqual([
      ['set', 0],
      ['fragment', 0],
      ['set', 1],
      ['set', 1],
    ]);
    xml = expectValid(T.writeOwnRules(doc, rules));
    expect(xml).toContain('<!--qte-label: Maximum -->');
    expect(T.moveIntoGroup(doc, rules, [0]).message).toBe('noGroupAbove');
    // Alt+Shift+Left: out again, right after the group.
    edit = T.moveOutOfGroup(doc, rules, [1, 1]);
    expect(edit.pos).toEqual([2]);
    rules = edit.rules;
    expect(T.moveOutOfGroup(doc, rules, [2]).message).toBe('notInGroup');
    // Ungroup: the rules stay in place.
    rules = T.ungroupOwnRule(doc, rules, [1]).rules;
    expect(rules.map((r) => r.t)).toEqual(['set', 'set', 'set']);
    expect(run(T.writeOwnRules(doc, rules)).outcomes).toEqual(before);
  });

  it('Ungroup on a rule that is no group says so', () => {
    const doc = standard(open());
    const rules = T.readOwnRules(doc);
    expect(T.ungroupOwnRule(doc, rules, [0]).message).toBe('notAGroup');
  });
});

describe('XSD (asi-3.0.1, libxml2)', () => {
  it('every test written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(5);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
