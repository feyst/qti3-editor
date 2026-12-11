import { parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { addGrade, gradeRefusal, gradeTable } from './grade';
import { readDeclarations, readRules, runScoring } from '.';
import { formOf } from '../view/scoring';
import { validateXsd } from '../../test/helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const TEMPLATE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';
const BODY = `<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
  <qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice>
</qti-choice-interaction></qti-item-body>`;
const DECL = `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>`;

/** One question, scored by the match_correct template (no MAXSCORE: the template has none). */
const templateItem = (): ItemDocument =>
  parseItem(`<qti-assessment-item ${NS} identifier="g" title="G" time-dependent="false">
  ${DECL}
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  ${BODY}
  <qti-response-processing template="${TEMPLATE}"/>
</qti-assessment-item>`);

/** One question in the standard form with 3 points, and a feedback rule at the end. */
const standardItem = (): ItemDocument =>
  parseItem(`<qti-assessment-item ${NS} identifier="g" title="G" time-dependent="false">
  ${DECL}
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="3"/>
  <qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>3</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>
  ${BODY}
  <qti-response-processing>
    <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>
    <qti-response-condition><qti-response-if><qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
      <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">3</qti-base-value></qti-sum></qti-set-outcome-value>
    </qti-response-if></qti-response-condition>
    <qti-response-condition><qti-response-if><qti-gte><qti-variable identifier="SCORE"/><qti-base-value base-type="float">3</qti-base-value></qti-gte>
      <qti-set-outcome-value identifier="FEEDBACK"><qti-multiple><qti-base-value base-type="identifier">GOOD</qti-base-value></qti-multiple></qti-set-outcome-value>
    </qti-response-if></qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`);

const ids = ['RESPONSE'];
const grade = (item: ItemDocument, answer: string) =>
  runScoring(item, { RESPONSE: answer }).outcomes['GRADE'];
const valid = async (item: ItemDocument) => {
  const result = await validateXsd({ item: serializeItem(item) });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
};

describe('gradeTable: 1 + 9 × score / max, high to low (info§5.78 interpolation table)', () => {
  it('one row per whole point, rounded to one decimal, default 1', () => {
    expect(gradeTable(3)).toEqual({
      kind: 'interpolation',
      defaultValue: '1',
      entries: [
        { source: '3', target: '10' },
        { source: '2', target: '7' },
        { source: '1', target: '4' },
        { source: '0', target: '1' },
      ],
    });
    // A maximum that is not whole: a first row for the maximum itself.
    expect(gradeTable(2.5).entries.slice(0, 2)).toEqual([
      { source: '2.5', target: '10' },
      { source: '2', target: '8.2' },
    ]);
  });
});

describe('Add a grade (scoring.md section 4, ADR 0029 section 2.3, info§5.87 lookup-outcome-value)', () => {
  it('a template becomes the standard form with the lookup as its tail, MAXSCORE written; XSD-valid', async () => {
    const item = templateItem();
    expect(addGrade(item.root, 1, 'Grade')).toBe('standard');
    const d = readDeclarations(item.root).find((x) => x.id === 'GRADE');
    expect(d).toMatchObject({
      baseType: 'float',
      cardinality: 'single',
      view: ['candidate'],
      normalMinimum: '1',
      normalMaximum: '10',
      interpretation: 'Grade',
    });
    const xml = serializeItem(item);
    expect(xml).not.toContain('match_correct');
    expect(xml).toMatch(
      /<qti-lookup-outcome-value identifier="GRADE">\s*<qti-variable identifier="SCORE"\/>/,
    );
    // The editor still recognises its own form: standard, not own rules (ADR 0029 section 4).
    expect(formOf(item.root.children, ids)).toBe('standard');
    expect(
      readDeclarations(item.root).find((x) => x.id === 'MAXSCORE')?.defaultValues?.[0]?.text,
    ).toBe('1');
    // The engine: right answer 10, wrong answer 1.
    expect(grade(item, 'B')).toMatchObject({ value: 10 });
    expect(grade(item, 'A')).toMatchObject({ value: 1 });
    await valid(item);
  });

  it('the standard form gets the lookup after the scoring rules and before the feedback', async () => {
    const item = standardItem();
    expect(addGrade(item.root, 3, 'Grade')).toBe('standard');
    const rp = serializeItem(item);
    const at = (s: string) => rp.indexOf(s);
    expect(at('<qti-lookup-outcome-value')).toBeGreaterThan(at('<qti-match>'));
    expect(at('<qti-lookup-outcome-value')).toBeLessThan(at('<qti-gte>'));
    expect(formOf(item.root.children, ids)).toBe('standard');
    expect(grade(item, 'B')).toMatchObject({ value: 10 });
    await valid(item);
  });

  it('own rules are left alone: the caller adds a Look up rule', () => {
    const item = standardItem();
    // A rule the editor does not write makes the scoring own rules.
    const rp = item.root.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-response-processing',
    );
    if (rp?.kind !== 'element') throw new Error('no rp');
    rp.children.reverse();
    const before = JSON.stringify(rp);
    expect(addGrade(item.root, 3, 'Grade')).toBe('custom');
    expect(JSON.stringify(rp)).toBe(before);
    expect(readRules(rp).some((r) => r.t === 'lookup')).toBe(false);
  });

  it('refused when there is a GRADE already or no highest score', () => {
    const item = templateItem();
    expect(gradeRefusal(item.root, null)).toBe('noMax');
    expect(gradeRefusal(item.root, 0)).toBe('noMax');
    expect(gradeRefusal(item.root, 1)).toBeNull();
    addGrade(item.root, 1, 'Grade');
    expect(gradeRefusal(item.root, 1)).toBe('exists');
  });
});
