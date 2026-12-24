import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { scoreItem } from '../../src/view/scoreItem';
import { scoreLine } from '../../src/view/interactions/tryScore';

const MATCH = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';
const MAP = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response.xml';

function item(opts: {
  cardinality: string;
  baseType: string;
  correct?: string[];
  mapping?: string;
  template?: string | null;
  body?: string;
  extraOutcomes?: string;
}) {
  const values = (opts.correct ?? []).map((v) => `<qti-value>${v}</qti-value>`).join('');
  const rpEl =
    opts.template === null ? '' : `<qti-response-processing template="${opts.template ?? MATCH}"/>`;
  return parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="${opts.cardinality}" base-type="${opts.baseType}">
${values ? `<qti-correct-response>${values}</qti-correct-response>` : ''}${opts.mapping ?? ''}
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
${opts.extraOutcomes ?? ''}
<qti-item-body>${opts.body ?? '<p>x</p>'}</qti-item-body>
${rpEl}
</qti-assessment-item>`);
}

const given = (...v: string[]) => ({ RESPONSE: v });
/** The maximum the editor computes needs the interaction in the body. */
const CHOICE = `<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction>`;
const TEXT = `<p><qti-text-entry-interaction response-identifier="RESPONSE"/></p>`;

describe('scoreItem (the RP engine)', () => {
  it('choice single and multiple', () => {
    const single = item({
      cardinality: 'single',
      baseType: 'identifier',
      correct: ['B'],
      body: CHOICE,
    });
    expect(scoreItem(single, given('B'))).toMatchObject({ score: 1, max: 1 });
    expect(scoreItem(single, given('A')).score).toBe(0);
    expect(scoreItem(single, given()).score).toBe(0);
    const multiple = item({ cardinality: 'multiple', baseType: 'identifier', correct: ['A', 'C'] });
    expect(scoreItem(multiple, given('C', 'A')).score).toBe(1);
    expect(scoreItem(multiple, given('A')).score).toBe(0);
  });

  it('order is by position', () => {
    const order = item({
      cardinality: 'ordered',
      baseType: 'identifier',
      correct: ['A', 'B', 'C'],
    });
    expect(scoreItem(order, given('A', 'B', 'C')).score).toBe(1);
    expect(scoreItem(order, given('B', 'A', 'C')).score).toBe(0);
  });

  it('match (directedPair) and associate (pair, no direction)', () => {
    const match = item({
      cardinality: 'multiple',
      baseType: 'directedPair',
      correct: ['L1 R1', 'L2 R2'],
    });
    expect(scoreItem(match, given('L2 R2', 'L1 R1')).score).toBe(1);
    expect(scoreItem(match, given('R1 L1', 'L2 R2')).score).toBe(0);
    const pairs = item({ cardinality: 'multiple', baseType: 'pair', correct: ['A B'] });
    expect(scoreItem(pairs, given('B A')).score).toBe(1);
  });

  it('gap match and hottext and inline choice use the same templates', () => {
    const gap = item({ cardinality: 'multiple', baseType: 'directedPair', correct: ['W1 G1'] });
    expect(scoreItem(gap, given('W1 G1')).score).toBe(1);
    const hot = item({ cardinality: 'multiple', baseType: 'identifier', correct: ['H1', 'H3'] });
    expect(scoreItem(hot, given('H3', 'H1')).score).toBe(1);
    const inline = item({ cardinality: 'single', baseType: 'identifier', correct: ['O2'] });
    expect(scoreItem(inline, given('O2')).score).toBe(1);
    expect(scoreItem(inline, given('O1')).score).toBe(0);
  });

  it('text entry with a mapping: several answers, Ignore capitals, imported values and bound', () => {
    const mapping = `<qti-mapping default-value="0"><qti-map-entry map-key="Paris" mapped-value="1" case-sensitive="false"/><qti-map-entry map-key="Lutetia" mapped-value="1" case-sensitive="false"/></qti-mapping>`;
    const text = item({
      cardinality: 'single',
      baseType: 'string',
      correct: ['Paris'],
      mapping,
      template: MAP,
      body: TEXT,
    });
    // Two accepted answers are two ways to get the same point: the maximum is 1, not 2.
    expect(scoreItem(text, given('lutetia'))).toMatchObject({ score: 1, max: 1 });
    expect(scoreItem(text, given('Paris'))).toMatchObject({ score: 1, max: 1 });
    expect(scoreItem(text, given('Rome')).score).toBe(0);

    const imported = `<qti-mapping default-value="0" upper-bound="2"><qti-map-entry map-key="Paris" mapped-value="2"/><qti-map-entry map-key="Lutetia" mapped-value="1"/></qti-mapping>`;
    const own = item({
      cardinality: 'single',
      baseType: 'string',
      correct: ['Paris'],
      mapping: imported,
      template: MAP,
      body: TEXT,
    });
    expect(scoreItem(own, given('Paris'))).toMatchObject({ score: 2, max: 2 });
    expect(scoreItem(own, given('Lutetia'))).toMatchObject({ score: 1, max: 2 });
  });

  it('an integer answer is a number; letters count as nothing', () => {
    const integer = item({ cardinality: 'single', baseType: 'integer', correct: ['3'] });
    expect(scoreItem(integer, given('3')).score).toBe(1);
    expect(scoreItem(integer, given('4')).score).toBe(0);
    const letters = scoreItem(integer, given('abc'));
    expect(letters.score).toBe(0);
    expect(letters.messages).toContain('invalid-answer');
  });

  it('extended text has no correct response: no automatic score', () => {
    const long = item({ cardinality: 'single', baseType: 'string' });
    expect(scoreItem(long, given('an essay')).score).toBe(0);
  });

  it('an item without response processing says so', () => {
    const none = item({
      cardinality: 'single',
      baseType: 'identifier',
      correct: ['B'],
      template: null,
    });
    const result = scoreItem(none, given('B'));
    expect(result.score).toBe(0);
    expect(result.messages).toContain('no-response-processing');
  });

  it('has no maximum when neither MAXSCORE nor the editor can say it (one source: computedMaxScore)', () => {
    const bare = item({ cardinality: 'single', baseType: 'identifier', correct: ['B'] });
    expect(scoreItem(bare, given('B'))).toMatchObject({ score: 1, max: null });
  });

  it('the declared MAXSCORE is the maximum; match_correct itself gives 1 point', () => {
    const declared = item({
      cardinality: 'single',
      baseType: 'identifier',
      correct: ['B'],
      extraOutcomes: `<qti-outcome-declaration identifier="MAXSCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>4</qti-value></qti-default-value></qti-outcome-declaration>`,
    });
    expect(scoreItem(declared, given('B'))).toMatchObject({ score: 1, max: 4 });
  });
});

describe('the line Try it says for a score', () => {
  const t = ((key: string, o?: Record<string, unknown>) =>
    `${key.split('.').pop() ?? ''} ${String(o?.['s'])}/${String(o?.['max'])}`) as never;
  it('says partly correct for a score between nothing and the maximum, and shows the real score', () => {
    expect(scoreLine(t, { score: 2, max: 2 })).toBe('correct 2/2');
    expect(scoreLine(t, { score: 1, max: 2 })).toBe('partly 1/2');
    expect(scoreLine(t, { score: 0, max: 2 })).toBe('wrong 0/2');
    expect(scoreLine(t, { score: -1, max: 2 })).toBe('wrong -1/2');
  });
  it('says only the score when the maximum cannot be known', () => {
    expect(scoreLine(t, { score: 3, max: null })).toBe('scoreOnly 3/undefined');
  });
});
