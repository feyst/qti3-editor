import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  contextVariables,
  defaultScenario,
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
