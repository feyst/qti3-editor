import { parseItem, validation } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  contextVariables,
  defaultScenario,
  emptyScoreFix,
  enteredTextMessages,
  feedbackOff,
  playerContext,
  responseValues,
  startSitting,
  type Scenario,
} from './sitting';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s1" title="S" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
    <qti-default-value><qti-value>basic</qti-value></qti-default-value>
  </qti-context-declaration>
  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" min-choices="2" max-choices="2" data-min-selections-message="Pick two.">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
      <qti-simple-choice identifier="B">b</qti-simple-choice>
      <qti-simple-choice identifier="C">c</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-and>
          <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
          <qti-match><qti-variable identifier="LEVEL"/><qti-base-value base-type="identifier">basic</qti-base-value></qti-match>
        </qti-and>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">2</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
      <qti-response-else-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
      </qti-response-else-if>
    </qti-response-condition>
  </qti-response-processing>
</qti-assessment-item>`;

const FEEDBACK = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="f1" title="F" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>B</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">a</qti-simple-choice>
      <qti-simple-choice identifier="B">b</qti-simple-choice>
    </qti-choice-interaction>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrong" show-hide="show">
      <qti-content-body><p>Look again.</p></qti-content-body>
    </qti-feedback-block>
  </qti-item-body>
  <qti-response-processing>
    <qti-response-condition>
      <qti-response-if>
        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
        <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">right</qti-base-value></qti-set-outcome-value>
      </qti-response-if>
      <qti-response-else>
        <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">wrong</qti-base-value></qti-set-outcome-value>
      </qti-response-else>
    </qti-response-condition>
  </qti-response-processing>
  <qti-modal-feedback outcome-identifier="FEEDBACK" identifier="right" show-hide="show">
    <qti-content-body><p>Well done.</p></qti-content-body>
  </qti-modal-feedback>
</qti-assessment-item>`;

const item = parseItem(ITEM);
const scenario = (over: Partial<Scenario> = {}): Scenario => ({ ...defaultScenario(), ...over });

describe('a sitting of Try it runs on the item session of the model', () => {
  it('scores with the default of a value from outside, and with the value the author gives', () => {
    const usual = startSitting(item, scenario());
    expect(usual.submit({ RESPONSE: ['A', 'B'] }).score).toBe(2);
    const other = startSitting(item, scenario({ context: { LEVEL: 'advanced' } }));
    expect(other.submit({ RESPONSE: ['A', 'B'] }).score).toBe(1);
    expect(contextVariables(item)).toEqual([
      { identifier: 'LEVEL', baseType: 'identifier', cardinality: 'single', defaultValue: 'basic' },
    ]);
    expect(playerContext(item, scenario({ context: { LEVEL: 'advanced' } }))).toEqual({
      LEVEL: 'advanced',
    });
    expect(playerContext(item, scenario({ context: { LEVEL: '' } }))).toEqual({ LEVEL: null });
  });

  it('a numeric score without a rule is 0 (its default), and the rules that ran are listed', () => {
    const sitting = startSitting(item, scenario());
    const entry = sitting.submit({ RESPONSE: ['C'] });
    expect(entry.score).toBe(0);
    expect(entry.trace.some((l) => l.kind === 'branch' && l.taken === null)).toBe(true);
    const right = startSitting(item, scenario()).submit({ RESPONSE: ['A', 'B'] });
    expect(right.trace).toContainEqual(
      expect.objectContaining({ kind: 'rule', variable: 'SCORE', value: '2' }),
    );
  });

  it('leaves out a response that was not handed in, so its default stays (info§2.2.2.2)', () => {
    expect(responseValues(item, {})).toEqual({});
    expect(Object.keys(responseValues(item, { RESPONSE: [] }))).toEqual(['RESPONSE']);
  });

  it('closes after max-attempts; 0 is as many as wanted', () => {
    const two = startSitting(item, scenario({ maxAttempts: 2 }));
    expect(two.attemptsLeft).toBe(2);
    expect(two.submit({ RESPONSE: ['C'] }).closed).toBe(false);
    expect(two.attemptsLeft).toBe(1);
    expect(two.submit({ RESPONSE: ['A', 'B'] }).closed).toBe(true);
    expect(two.closed).toBe(true);
    const any = startSitting(item, scenario({ maxAttempts: 0 }));
    for (let i = 0; i < 4; i += 1) expect(any.submit({ RESPONSE: ['C'] }).closed).toBe(false);
    expect(any.attemptsLeft).toBeNull();
  });

  it('a hint with count-attempt="false" does not use up an attempt (info§5.45.3)', () => {
    const hint = parseItem(
      ITEM.replace(
        '<qti-outcome-declaration',
        '<qti-response-declaration identifier="HINT" cardinality="single" base-type="boolean"/>\n  <qti-outcome-declaration',
      ).replace(
        '</qti-item-body>',
        '<qti-end-attempt-interaction response-identifier="HINT" title="Hint" count-attempt="false"/></qti-item-body>',
      ),
    );
    const two = startSitting(hint, scenario({ maxAttempts: 2 }));
    const asked = two.submit({ HINT: ['true'] });
    expect(asked.counted).toBe(false);
    expect(two.attemptsLeft).toBe(2);
    two.submit({ RESPONSE: ['C'] });
    expect(two.attemptsLeft).toBe(1);
    expect(two.submit({ RESPONSE: ['A', 'B'] }).closed).toBe(true);
    expect(two.attemptsLeft).toBe(0);
  });

  it('offers the fix of the model for an empty score, and none where the template scores', () => {
    const mapped = parseItem(
      ITEM.replace(
        /<qti-response-processing>[\s\S]*<\/qti-response-processing>/,
        '<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-map-response identifier="RESPONSE"/></qti-set-outcome-value></qti-response-processing>',
      ).replace(
        '</qti-correct-response>',
        '</qti-correct-response><qti-mapping default-value="0"><qti-map-entry map-key="A" mapped-value="1"/></qti-mapping>',
      ),
    );
    expect(startSitting(mapped, scenario()).submit({}).score).toBeNull();
    const found = emptyScoreFix(mapped, {});
    if (!found) throw new Error('no fix');
    expect(found.problem.ruleId).toBe('PREV-02');
    expect(found.fix.id).toBe('zero-when-null');
    const fixed = validation.applyFix(mapped, found.problem, found.fix.id);
    expect(fixed.error).toBeUndefined();
    expect(startSitting(fixed.document as typeof mapped, scenario()).submit({}).score).toBe(0);
    expect(validation.checkSerializable(fixed.document)).toEqual([]);
    // With an answer there is no empty score, so nothing to offer.
    expect(emptyScoreFix(mapped, { RESPONSE: ['A'] })).toBeNull();
  });

  it('after the last attempt: review and solution follow the sitting (info§7.19.3, §7.19.4)', () => {
    const open = startSitting(item, scenario({ maxAttempts: 2 }));
    open.submit({ RESPONSE: ['C'] });
    expect(open.views.review.questionVisible).toBe(true);
    expect(open.views.solution.available).toBe(false);
    open.submit({ RESPONSE: ['C'] });
    expect(open.views.solution.available).toBe(true);
    expect(open.solution).toEqual([
      { identifier: 'RESPONSE', hasSolution: true, text: 'A B', values: ['A', 'B'] },
    ]);

    const strict = startSitting(item, scenario({ allowReview: false, showSolution: false }));
    strict.submit({ RESPONSE: ['C'] });
    expect(strict.views.review.questionVisible).toBe(false);
    expect(strict.views.solution.available).toBe(false);
  });

  it('adds the time of each attempt to duration before the rules run (info§2.2.2.2)', () => {
    const timed = parseItem(
      ITEM.replace('time-dependent="false"', 'time-dependent="true"').replace(
        /<qti-response-processing>[\s\S]*<\/qti-response-processing>/,
        '<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-variable identifier="duration"/></qti-set-outcome-value></qti-response-processing>',
      ),
    );
    const sitting = startSitting(timed, scenario({ maxAttempts: 0 }));
    const first = sitting.submit({ RESPONSE: ['C'] }, 4);
    expect(first.seconds).toBe(4);
    expect(first.duration).toBe(4);
    expect(first.score).toBe(4);
    const second = sitting.submit({ RESPONSE: ['C'] }, 6.5);
    expect(second.duration).toBe(10.5);
    expect(second.score).toBe(10.5);
  });

  it('an adaptive question that no rule completes is ended by the student (info§2.2.2.3)', () => {
    const adaptive = parseItem(ITEM.replace('adaptive="false"', 'adaptive="true"'));
    const sitting = startSitting(adaptive, scenario());
    expect(sitting.submit({ RESPONSE: ['C'] }).closed).toBe(false);
    expect(sitting.submit({ RESPONSE: ['C'] }).closed).toBe(false);
    expect(sitting.closed).toBe(false);
    expect(sitting.views.solution.available).toBe(false);
    sitting.end();
    expect(sitting.closed).toBe(true);
    expect(sitting.views.solution.available).toBe(true);
    expect(() => sitting.submit({ RESPONSE: ['C'] })).toThrow('The sitting is over.');
  });

  it('refuses an answer that is not valid only with validate-responses, with the author’s message', () => {
    expect(startSitting(item, scenario()).invalid({ RESPONSE: ['A'] })).toEqual([]);
    const strict = startSitting(item, scenario({ validateResponses: true }));
    expect(strict.invalid({ RESPONSE: ['A'] })).toEqual([
      expect.objectContaining({
        response: 'RESPONSE',
        kind: 'min-choices',
        code: 'response.min-choices',
        custom: 'Pick two.',
      }),
    ]);
    expect(strict.invalid({ RESPONSE: ['A', 'B'] })).toEqual([]);
  });

  it('says per feedback what the student sees and why, and when feedback is off (ADR 0033)', () => {
    const fb = parseItem(FEEDBACK);
    const wrong = startSitting(fb, scenario()).submit({ RESPONSE: ['A'] });
    expect(feedbackOff(wrong)).toBe(false);
    expect(wrong.feedback).toEqual([
      expect.objectContaining({
        identifier: 'wrong',
        kind: 'block',
        visible: true,
        value: 'wrong',
      }),
      expect.objectContaining({
        identifier: 'right',
        kind: 'modal',
        visible: false,
        reason: 'identifier-not-in-value',
      }),
    ]);
    // One attempt without show-feedback: after it the student sees no feedback of the attempt.
    const off = startSitting(fb, scenario({ showFeedback: false })).submit({ RESPONSE: ['B'] });
    expect(feedbackOff(off)).toBe(true);
    expect(off.feedback.every((f) => !f.visible)).toBe(true);
    expect(off.feedback[1]).toMatchObject({ identifier: 'right', reason: 'modal-feedback-off' });
    // With two attempts the first one still shows its feedback.
    const first = startSitting(fb, scenario({ showFeedback: false, maxAttempts: 2 }));
    expect(feedbackOff(first.submit({ RESPONSE: ['A'] }))).toBe(false);
  });
});

const HEX = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="hex1" title="Hex" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer">
    <qti-correct-response><qti-value>255</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-response-declaration identifier="TYPED" cardinality="single" base-type="string"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p>255 in hexadecimal is <qti-text-entry-interaction response-identifier="RESPONSE" base="16" string-identifier="TYPED"/>.</p>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;

describe('typed answers are read by the model (info§5.48.1 base, info§5.48.2 string-identifier)', () => {
  const hex = parseItem(HEX);

  it('info§5.48.1: an integer is read in the base of the interaction, so "ff" in base 16 is 255', () => {
    expect(responseValues(hex, { RESPONSE: ['ff'] })['RESPONSE']).toEqual({
      cardinality: 'single',
      baseType: 'integer',
      value: 255,
    });
    expect(startSitting(hex, scenario()).submit({ RESPONSE: ['ff'] }).score).toBe(1);
    // Read in base 10 the same digits would be another number.
    expect(startSitting(hex, scenario()).submit({ RESPONSE: ['255'] }).score).toBe(0);
  });

  it('info§5.48.2: the variable of string-identifier gets the text as typed', () => {
    const entry = startSitting(hex, scenario()).submit({ RESPONSE: ['FF'] });
    expect(responseValues(hex, { RESPONSE: ['FF'] })['TYPED']).toEqual({
      cardinality: 'single',
      baseType: 'string',
      value: 'FF',
    });
    expect(entry.score).toBe(1);
  });

  it('text that is not a number in that base is no value, and the attempt says so', () => {
    expect(responseValues(hex, { RESPONSE: ['xyz'] })['RESPONSE']).toBeNull();
    expect(enteredTextMessages(hex, { RESPONSE: ['xyz'] })).toEqual([
      'rp.entered-text-not-a-number',
    ]);
    expect(startSitting(hex, scenario()).submit({ RESPONSE: ['xyz'] }).messages).toContain(
      'rp.entered-text-not-a-number',
    );
    // The view gets the text as typed and the base, to say it in words.
    expect(startSitting(hex, scenario()).submit({ RESPONSE: [' xyz '] }).typed).toEqual([
      { code: 'rp.entered-text-not-a-number', text: 'xyz', base: '16' },
    ]);
    expect(startSitting(hex, scenario()).submit({ RESPONSE: ['ff'] }).typed).toEqual([]);
    expect(responseValues(hex, {})).toEqual({});
  });
});
