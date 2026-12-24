import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItem, QTI_ASI_NAMESPACE, rp, type ModelMessage } from '../src';
import { repoRoot } from './helpers/examples';

const NS = QTI_ASI_NAMESPACE;
const ADAPTIVE_EXAMPLE = readFileSync(
  join(repoRoot, 'docs/besluiten/voorbeelden/0029-adaptief-bereik-extern.xml'),
  'utf8',
);
const id = (s: string): rp.Value => rp.single('identifier', s);
const int = (n: number): rp.Value => rp.int(n);
const flt = (n: number): rp.Value => rp.float(n);
const yes = rp.bool(true);

const session = (xml: string, options: rp.ItemSessionOptions = {}): rp.ItemAttemptSession =>
  rp.createItemSession(parseItem(xml).root, options);

describe('item session over several attempts: the adaptive example (ADR 0029 §2a)', () => {
  it('[info§2.2.2.3 | info§2.5] a hint, then a submission: score right, feedback stays, item completes', () => {
    const s = session(ADAPTIVE_EXAMPLE);
    expect(s.adaptive).toBe(true);
    expect(s.state).toBe('initial');
    expect(s.numAttempts).toBe(0);
    expect(s.completionStatus).toBe('not_attempted');

    // Attempt 1: the slider is at 85 and the candidate presses "Show hint" (count-attempt false).
    const hint = s.submit({ RESPONSE_1: int(85), HINT_1: yes });
    // numAttempts goes up at the start of the attempt (ADR 0033 nr. 1) ...
    expect(hint.counted).toBe(false);
    expect(s.numAttempts).toBe(1);
    expect(s.completionStatus).toBe('unknown');
    expect(s.state).toBe('interacting');
    expect(hint.outcomes['SCORE']).toEqual(flt(1));
    expect(hint.outcomes['FEEDBACK']).toEqual(
      rp.container('multiple', 'identifier', ['HINT_HINT_1']),
    );
    expect(hint.closed).toBe(false);

    // Attempt 2: the candidate answers the choice question; the slider value is still there.
    // ... and the next attempt does not raise it again: the hint cost no attempt.
    const done = s.submit({ RESPONSE_2: id('GREEN') });
    expect(done.counted).toBe(true);
    expect(s.numAttempts).toBe(1);
    expect(done.outcomes['SCORE']).toEqual(flt(2));
    expect(done.outcomes['MAXSCORE']).toEqual(flt(2));
    // The feedback of the hint is kept (adaptive: outcomes are not reset).
    expect(done.outcomes['FEEDBACK']).toEqual(
      rp.container('multiple', 'identifier', ['HINT_HINT_1']),
    );
    expect(done.outcomes['completionStatus']).toEqual(id('completed'));
    expect(done.closed).toBe(true);
    expect(s.state).toBe('closed');
    expect(s.reportedOutcomes['SCORE']).toEqual(flt(2));
  });

  it('[info§2.5] SCORE is recomputed per attempt, so it does not add up', () => {
    const s = session(ADAPTIVE_EXAMPLE);
    expect(s.submit({ RESPONSE_1: int(85), HINT_1: yes }).outcomes['SCORE']).toEqual(flt(1));
    expect(s.submit({ HINT_1: yes }).outcomes['SCORE']).toEqual(flt(1));
    expect(s.submit({ HINT_1: yes }).outcomes['SCORE']).toEqual(flt(1));
    expect(s.numAttempts).toBe(1);
    expect(s.state).toBe('interacting');
  });

  it('[info§2.2.2.3] a wrong answer still completes; the slider range counts both bounds', () => {
    const s = session(ADAPTIVE_EXAMPLE);
    const r = s.submit({ RESPONSE_1: int(90), RESPONSE_2: id('RED') });
    expect(r.outcomes['SCORE']).toEqual(flt(1));
    expect(r.closed).toBe(true);
    const t = session(ADAPTIVE_EXAMPLE);
    expect(t.submit({ RESPONSE_1: int(95), RESPONSE_2: id('RED') }).outcomes['SCORE']).toEqual(
      flt(0),
    );
  });

  it('[info§2.2.2.3] a closed session processes nothing more', () => {
    const s = session(ADAPTIVE_EXAMPLE);
    s.submit({ RESPONSE_1: int(85), RESPONSE_2: id('GREEN') });
    const after = s.submit({ RESPONSE_1: int(0) });
    expect(after.messages.map((m) => m.code)).toEqual(['rp.session-closed']);
    expect(after.outcomes['SCORE']).toEqual(flt(2));
    expect(s.numAttempts).toBe(1);
    expect(s.attempts).toHaveLength(1);
  });
});

describe('item session: outcomes between attempts (info§2.2.2.3, info§2.5)', () => {
  const counter = (
    adaptive: boolean,
  ): string => `<qti-assessment-item xmlns="${NS}" identifier="c" title="c" adaptive="${String(adaptive)}" time-dependent="false">
    <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
    <qti-outcome-declaration identifier="N" cardinality="single" base-type="integer"><qti-default-value><qti-value>10</qti-value></qti-default-value></qti-outcome-declaration>
    <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body>
    <qti-response-processing>
      <qti-set-outcome-value identifier="N"><qti-sum><qti-variable identifier="N"/><qti-base-value base-type="integer">1</qti-base-value></qti-sum></qti-set-outcome-value>
    </qti-response-processing></qti-assessment-item>`;

  it('non-adaptive: reset to the default before each invocation; the first set is reported', () => {
    const s = session(counter(false), { maxAttempts: 0 });
    expect(s.outcomes['N']).toEqual(int(10));
    expect(s.submit({ RESPONSE: id('A') }).outcomes['N']).toEqual(int(11));
    expect(s.submit({ RESPONSE: id('A') }).outcomes['N']).toEqual(int(11));
    expect(s.outcomes['N']).toEqual(int(11));
    expect(s.reportedOutcomes['N']).toEqual(int(11));
    expect(s.state).toBe('interacting');
  });

  it('adaptive: the outcomes carry over; the last set is reported', () => {
    const s = session(counter(true));
    expect(s.submit().outcomes['N']).toEqual(int(11));
    expect(s.submit().outcomes['N']).toEqual(int(12));
    expect(s.submit().outcomes['N']).toEqual(int(13));
    expect(s.reportedOutcomes['N']).toEqual(int(13));
  });

  it('non-adaptive: the first set stays the reported one when later attempts differ', () => {
    const xml = counter(false).replace(
      '<qti-base-value base-type="integer">1</qti-base-value>',
      '<qti-variable identifier="numAttempts"/>',
    );
    const s = session(xml, { maxAttempts: 0 });
    expect(s.submit().outcomes['N']).toEqual(int(11));
    expect(s.submit().outcomes['N']).toEqual(int(12));
    expect(s.reportedOutcomes['N']).toEqual(int(11));
  });

  it('[info§2.5 | ADR 0033 nr. 3] with max-attempts above 1 the last set is reported', () => {
    const xml2 = counter(false).replace(
      '<qti-base-value base-type="integer">1</qti-base-value>',
      '<qti-variable identifier="numAttempts"/>',
    );
    const s = session(xml2, { maxAttempts: 3 });
    s.submit();
    s.submit();
    expect(s.state).toBe('interacting');
    s.submit();
    expect(s.state).toBe('closed');
    expect(s.reportedOutcomes['N']).toEqual(int(13));
  });

  it('[info§7.19.1#DerivedCharacteristic_ItemSessionControl.Attr_max-attempts | ADR 0033 nr. 4] max-attempts defaults to 1 for a non-adaptive item and is ignored for an adaptive one', () => {
    const n = session(counter(false));
    expect(n.submit().closed).toBe(true);
    const a = session(counter(true), { maxAttempts: 1 });
    expect(a.submit().closed).toBe(false);
    expect(a.submit().closed).toBe(false);
  });
});

describe('item session: built-in variables (info§2.2.2)', () => {
  const xml = `<qti-assessment-item xmlns="${NS}" identifier="b" title="b" adaptive="true" time-dependent="true">
    <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
    <qti-response-declaration identifier="HINT" cardinality="single" base-type="boolean"/>
    <qti-outcome-declaration identifier="ATTEMPTS" cardinality="single" base-type="integer"/>
    <qti-outcome-declaration identifier="TIME" cardinality="single" base-type="float"/>
    <qti-item-body>
      <qti-end-attempt-interaction response-identifier="HINT" title="Hint"/>
      <qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>
    </qti-item-body>
    <qti-response-processing>
      <qti-set-outcome-value identifier="ATTEMPTS"><qti-variable identifier="numAttempts"/></qti-set-outcome-value>
      <qti-set-outcome-value identifier="TIME"><qti-variable identifier="duration"/></qti-set-outcome-value>
    </qti-response-processing></qti-assessment-item>`;

  it('numAttempts goes up by one at the start of each attempt, duration accumulates', () => {
    const s = session(xml);
    const a = s.submit({ RESPONSE: id('A') }, { duration: 2.5 });
    expect(a.outcomes['ATTEMPTS']).toEqual(int(1));
    expect(a.outcomes['TIME']).toEqual(flt(2.5));
    const b = s.submit({}, { duration: 1 });
    expect(b.outcomes['ATTEMPTS']).toEqual(int(2));
    expect(b.outcomes['TIME']).toEqual(flt(3.5));
    expect(s.numAttempts).toBe(2);
    expect(s.duration).toBe(3.5);
    // completionStatus stays "unknown" unless response processing sets it.
    expect(s.completionStatus).toBe('unknown');
    expect(b.outcomes['completionStatus']).toEqual(id('unknown'));
  });

  it('[info§5.45.3#DataCharacteristic_EndAttemptInteraction.Attr_count-attempt] an end-attempt without count-attempt="false" counts as an attempt', () => {
    const s = session(xml);
    expect(s.submit({ HINT: yes }).counted).toBe(true);
    expect(s.numAttempts).toBe(1);
  });

  it('[info§5.45.3#DataCharacteristic_EndAttemptInteraction.Attr_count-attempt] count-attempt="false" does not use up an attempt (ADR 0033 nr. 1)', () => {
    const s = session(xml.replace('title="Hint"', 'title="Hint" count-attempt="false"'));
    const a = s.submit({ HINT: yes, RESPONSE: id('A') });
    expect(a.counted).toBe(false);
    // Raised at the start of the hint attempt, not again in the next one (ADR 0033 nr. 1).
    expect(a.outcomes['ATTEMPTS']).toEqual(int(1));
    expect(s.responses['RESPONSE']).toEqual(id('A'));
    const b = s.submit({});
    expect(b.counted).toBe(true);
    expect(b.outcomes['ATTEMPTS']).toEqual(int(1));
    // A submission that does not press the button counts, whatever the attribute says.
    const c = s.submit({ HINT: rp.bool(false) });
    expect(c.counted).toBe(true);
    expect(c.outcomes['ATTEMPTS']).toEqual(int(2));
    expect(s.numAttempts).toBe(2);
  });

  it.each([
    ['0', false],
    ['false', false],
    [' 0 ', false],
    ['1', true],
    ['true', true],
  ])(
    '[info§5.45.3#DataCharacteristic_EndAttemptInteraction.Attr_count-attempt] count-attempt="%s" is read as xs:boolean',
    (value, counted) => {
      const s = session(xml.replace('title="Hint"', `title="Hint" count-attempt="${value}"`));
      expect(s.submit({ HINT: yes }).counted).toBe(counted);
      // The next submission starts a new attempt only when this one counted.
      s.submit({});
      expect(s.numAttempts).toBe(counted ? 2 : 1);
    },
  );

  it('[info§5.45#Data_EndAttemptInteraction | ADR 0033 nr. 2] an end-attempt response is absent before the first attempt, then true or false', () => {
    const s = session(xml);
    expect(s.responses['HINT']).toBeUndefined();
    s.submit({ RESPONSE: id('A') });
    expect(s.responses['HINT']).toEqual(rp.bool(false));
    s.submit({ HINT: yes });
    expect(s.responses['HINT']).toEqual(yes);
    s.submit({});
    expect(s.responses['HINT']).toEqual(rp.bool(false));
    expect(s.responses['RESPONSE']).toEqual(id('A'));
  });

  it('[info§2.5] maxAttempts closes a non-adaptive session after that many counted attempts', () => {
    const s = session(xml.replace('adaptive="true"', 'adaptive="false"'), { maxAttempts: 2 });
    // A hint that does not count is not an attempt.
    expect(
      session(
        xml
          .replace('adaptive="true"', 'adaptive="false"')
          .replace('title="Hint"', 'title="Hint" count-attempt="false"'),
        { maxAttempts: 1 },
      ).submit({ HINT: yes }).closed,
    ).toBe(false);
    expect(s.submit({}).closed).toBe(false);
    expect(s.submit({}).closed).toBe(true);
    expect(s.state).toBe('closed');
    expect(s.submit({}).messages[0]?.code).toBe('rp.session-closed');
  });
});

describe('item session: template values stay (info§2.7.3)', () => {
  const xml = `<qti-assessment-item xmlns="${NS}" identifier="t" title="t" adaptive="true" time-dependent="false">
    <qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
    <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-outcome-declaration identifier="SEEN" cardinality="single" base-type="integer"/>
    <qti-template-processing>
      <qti-set-template-value identifier="A"><qti-random-integer min="1" max="1000000"/></qti-set-template-value>
      <qti-set-correct-response identifier="RESPONSE"><qti-variable identifier="A"/></qti-set-correct-response>
    </qti-template-processing>
    <qti-item-body><qti-text-entry-interaction response-identifier="RESPONSE"/></qti-item-body>
    <qti-response-processing>
      <qti-set-outcome-value identifier="SEEN"><qti-variable identifier="A"/></qti-set-outcome-value>
      <qti-response-condition>
        <qti-response-if>
          <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
          <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
        </qti-response-if>
      </qti-response-condition>
    </qti-response-processing></qti-assessment-item>`;

  it('runs template processing once; every attempt sees the same values and correct response', () => {
    const s = session(xml, { random: rp.seededRandom(7) });
    const a = (s.templateValues['A'] as rp.SingleValue).value as number;
    expect(a).toBeGreaterThan(0);
    expect(s.correctResponses['RESPONSE']).toEqual(int(a));
    expect(s.submit({ RESPONSE: int(a + 1) }).outcomes).toMatchObject({
      SEEN: int(a),
      SCORE: flt(0),
    });
    expect(s.submit({ RESPONSE: int(a) }).outcomes).toMatchObject({ SEEN: int(a), SCORE: flt(1) });
  });

  it('the same seed gives the same item; templateValues from outside are used as given', () => {
    const a = session(xml, { random: rp.seededRandom(7) });
    const b = session(xml, { random: rp.seededRandom(7) });
    expect(b.templateValues).toEqual(a.templateValues);
    const c = session(xml, {
      templateValues: { A: int(42) },
      correctResponses: { RESPONSE: int(42) },
    });
    expect(c.submit({ RESPONSE: int(42) }).outcomes).toMatchObject({
      SEEN: int(42),
      SCORE: flt(1),
    });
  });
});

describe('sessionEngine (adapter for the conformance harness)', () => {
  it('runs the attempts of the adaptive example and encodes the result as JSON', () => {
    const r = rp.sessionEngine.runItemSession({
      itemXml: ADAPTIVE_EXAMPLE,
      attempts: [
        { responses: { RESPONSE_1: rp.encodeValue(int(85)), HINT_1: rp.encodeValue(yes) } },
        { responses: { RESPONSE_2: rp.encodeValue(id('GREEN')) }, duration: 4 },
      ],
    });
    expect(r.attempts.map((a) => [a.numAttempts, a.counted, a.state, a.completionStatus])).toEqual([
      [1, false, 'interacting', 'unknown'],
      [1, true, 'closed', 'completed'],
    ]);
    expect(r.attempts[1]?.duration).toBe(4);
    expect(r.attempts[1]?.outcomes['SCORE']).toEqual({
      cardinality: 'single',
      baseType: 'float',
      value: 2,
    });
    expect(r.reportedOutcomes['FEEDBACK']).toEqual({
      cardinality: 'multiple',
      baseType: 'identifier',
      value: ['HINT_HINT_1'],
    });
  });
});

describe('item session: correctResponses (info§2.5, info§7.10 qti-correct)', () => {
  const decl = (
    extra = '',
  ): string => `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
    <qti-response-declaration identifier="R1" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>B</qti-value></qti-correct-response></qti-response-declaration>
    <qti-response-declaration identifier="R2" cardinality="multiple" base-type="identifier"><qti-correct-response><qti-value>X</qti-value><qti-value>Y</qti-value></qti-correct-response></qti-response-declaration>
    <qti-response-declaration identifier="R3" cardinality="single" base-type="string"/>
    ${extra}
    <qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;

  it('[info§7.10] holds the qti-correct-response of every declaration; none for a declaration without', () => {
    const s = session(decl());
    expect(s.correctResponses['R1']).toEqual(id('B'));
    expect(s.correctResponses['R2']).toEqual(rp.container('multiple', 'identifier', ['X', 'Y']));
    expect(s.correctResponses['R3']).toBeUndefined();
  });

  it('[info§7.10 | info§6.50.5] qti-set-correct-response in template processing overrides the declared one', () => {
    const s = session(
      decl(`<qti-template-declaration identifier="T" cardinality="single" base-type="identifier"/>
      <qti-template-processing><qti-set-correct-response identifier="R1"><qti-base-value base-type="identifier">A</qti-base-value></qti-set-correct-response></qti-template-processing>`),
    );
    expect(s.correctResponses['R1']).toEqual(id('A'));
    expect(s.correctResponses['R2']).toEqual(rp.container('multiple', 'identifier', ['X', 'Y']));
  });

  // Doorloop samenhang 2026-12-12: a key that does not fit its base type ("a+b" in an integer
  // answer, still being typed) made the whole response undeclared: score 0 and "no solution" in
  // the preview, while a player used the key from template processing. The bad value is reported;
  // the variable stays, without that value.
  it('[info§6.50.5 | info§5.130] a declared key that does not fit its type is reported, the response stays', () => {
    const xml = `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
    <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"><qti-correct-response><qti-value>a+b</qti-value></qti-correct-response></qti-response-declaration>
    <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
    <qti-template-declaration identifier="A" cardinality="single" base-type="integer"><qti-default-value><qti-value>3</qti-value></qti-default-value></qti-template-declaration>
    <qti-template-processing><qti-set-correct-response identifier="RESPONSE"><qti-sum><qti-variable identifier="A"/><qti-base-value base-type="integer">4</qti-base-value></qti-sum></qti-set-correct-response></qti-template-processing>
    <qti-item-body><p>x</p></qti-item-body>
    <qti-response-processing><qti-response-condition><qti-response-if><qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-if></qti-response-condition></qti-response-processing>
    </qti-assessment-item>`;
    const messages: ModelMessage[] = [];
    const decls = rp.readDeclarations(parseItem(xml).root, messages);
    expect(decls.get('RESPONSE')?.correctResponse).toBeNull();
    expect(messages.map((m) => m.code)).toEqual(['rp.declaration-invalid-value']);
    const s = session(xml);
    expect(s.correctResponses['RESPONSE']).toEqual(int(7));
    expect(s.submit({ RESPONSE: int(7) }).outcomes['SCORE']).toEqual(flt(1));
  });
});

describe('highest score of an item (info§4.5.7 normal-maximum, info§2.11.2.7)', () => {
  const itemWith = (decl: string): string =>
    `<qti-assessment-item xmlns="${NS}" identifier="m" title="m" adaptive="false" time-dependent="false">${decl}<qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;

  it('[info§4.5.7] is the normal-maximum of SCORE', () => {
    const s = session(
      itemWith(
        `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="3"/>`,
      ),
    );
    expect(s.maximum).toBe(3);
  });

  it('[info§4.5.7] is null when SCORE declares no maximum (normal-maximum is [0..1]); qti-outcome-maximum then gives NULL, info§2.11.2.7', () => {
    const s = session(
      itemWith(
        `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>`,
      ),
    );
    expect(s.maximum).toBeNull();
  });

  it('[info§2.11.2.7] ignores an outcome that is not single (only single cardinality counts)', () => {
    const s = session(
      itemWith(
        `<qti-outcome-declaration identifier="SCORE" cardinality="multiple" base-type="float" normal-maximum="3"/>`,
      ),
    );
    expect(s.maximum).toBeNull();
  });
});
