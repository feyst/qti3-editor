import { describe, expect, it } from 'vitest';
import './editorTexts';
import { modelMessageText, plainParams, plainValue, withRuleCode } from './plainParams';

describe('message parameters in teacher words (walkthrough H4, woordenlijst rule 3)', () => {
  it('names a question type by its menu name, with the QTI name only on request', () => {
    expect(plainParams({ interaction: 'qti-hotspot-interaction' }, false)).toEqual({
      interaction: 'Click areas on a picture',
    });
    expect(plainParams({ interaction: 'qti-hotspot-interaction' }, true)).toEqual({
      interaction: 'Click areas on a picture (qti-hotspot-interaction)',
    });
  });

  it('names the variables the editor manages and keeps the names of the author', () => {
    expect(plainValue('identifier', 'SCORE')).toBe('Score');
    expect(plainValue('identifier', 'MAXSCORE')).toBe('Maximum');
    expect(plainValue('identifier', 'FEEDBACK')).toBe('Feedback');
    expect(plainValue('identifier', 'SCORE_section-1')).toBe('Score of section-1');
    expect(plainValue('identifier', 'RESPONSE')).toBe('the answer');
    expect(plainValue('name', 'RESPONSE_RIGHT')).toBe('Feedback when right');
    expect(plainValue('identifier', 'MY_TOTAL')).toBeUndefined();
  });

  it('names a section score by the title of its section when the caller knows it', () => {
    const names = { sectionTitle: (id: string) => (id === 'S1' ? 'Fractions' : undefined) };
    expect(plainValue('identifier', 'SCORE_S1', names)).toBe('Score of Fractions');
    expect(plainValue('identifier', 'SCORE_S2', names)).toBe('Score of S2');
    expect(plainParams({ outcome: 'SCORE_S1' }, true, names)).toEqual({
      outcome: 'Score of Fractions (SCORE_S1)',
    });
  });

  it('names a section by its title, not its identifier (walkthrough QTI 2.x corpus, K1)', () => {
    const names = {
      sectionTitle: (id: string) => (id === 'assessmentSection-2' ? 'Section 2' : id),
    };
    expect(plainValue('section', 'assessmentSection-2', names)).toBe('Section 2');
    expect(plainValue('section', 'unknown', names)).toBeUndefined();
    expect(
      modelMessageText(
        { code: 'rp.adaptive-selection-unsupported', params: { section: 'assessmentSection-2' } },
        false,
        names,
      ),
    ).toBe('Adaptive selection in section "Section 2" is not simulated; the section is left out.');
  });

  it('names a standard scoring, parts of an item and kinds of values', () => {
    expect(plainValue('template', 'match_correct')).toBe('right or wrong');
    expect(
      plainValue(
        'template',
        'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response.xml',
      ),
    ).toBe('points per answer');
    expect(plainValue('element', 'qti-simple-choice')).toBe('answer');
    expect(plainValue('found', 'multiple')).toBe('several values');
    expect(plainValue('expected', 'integer')).toBe('whole numbers');
    expect(plainValue('kind', 'outcome')).toBe('result');
    // A word in another parameter is not a QTI value.
    expect(plainValue('text', 'multiple')).toBeUndefined();
  });

  it('puts a kind of value and how many there are into words (qti2 corpus H3)', () => {
    expect(plainValue('expected', 'single float')).toBe('numbers (one value)');
    expect(plainValue('found', 'multiple identifier')).toBe('answer codes (several values)');
    expect(plainValue('expected', 'single any type')).toBe('one value');
    expect(plainValue('expected', 'multiple/ordered any type')).toBe(
      'several values or an ordered list',
    );
    expect(plainValue('expected', 'any cardinality integer/float')).toBe(
      'whole numbers or numbers',
    );
    expect(plainValue('found', '? integer')).toBe('whole numbers');
    // A value of the author that only looks like it is left alone.
    expect(plainValue('expected', 'single sign')).toBeUndefined();
    expect(plainValue('text', 'single float')).toBeUndefined();
  });

  it('adds the rule code and the message code only with Show QTI names', () => {
    expect(withRuleCode('Text.', 'TEST-04', false)).toBe('Text.');
    expect(withRuleCode('Text.', 'TEST-04', true)).toBe('Text. (TEST-04)');
    const plain = modelMessageText(
      { code: 'rp.entered-text-undeclared', params: { identifier: 'RESPONSE' } },
      false,
    );
    expect(plain).not.toMatch(/RESPONSE|rp\./);
    const qti = modelMessageText(
      { code: 'rp.entered-text-undeclared', params: { identifier: 'RESPONSE' } },
      true,
    );
    expect(qti).toContain('RESPONSE');
    expect(qti).toContain('rp.entered-text-undeclared');
  });
});
