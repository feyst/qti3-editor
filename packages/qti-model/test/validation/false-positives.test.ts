import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { validate } from '../../src/validation';

/**
 * Reports that Check gave on documents that are valid and follow the specification, found by
 * running all rules over the official QTI 3.0.1 examples.
 */
const item = (inner: string, adaptive = false) =>
  parseDocument(
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="q1" title="T" adaptive="${String(adaptive)}" time-dependent="false" xml:lang="en">${inner}</qti-assessment-item>`,
  );
const keys = (rule: string, doc: ReturnType<typeof item>) =>
  validate(doc, { only: [rule] }).map((p) => p.messageKey);

describe('[info§5.35#Data_CorrectResponse | info§4.6#Root_ResponseProcessing] AUTH-01: the processing itself holds the key', () => {
  const choice = (processing: string, adaptive = false) =>
    item(
      `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
      <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
      <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
      <qti-response-processing>${processing}</qti-response-processing>`,
      adaptive,
    );
  const variable = '<qti-variable identifier="RESPONSE"/>';
  const A = '<qti-base-value base-type="identifier">A</qti-base-value>';
  const set = (id: string) =>
    `<qti-set-outcome-value identifier="${id}"><qti-base-value base-type="${id === 'SCORE' ? 'float">1' : 'identifier">x'}</qti-base-value></qti-set-outcome-value>`;
  const when = (test: string, then: string) =>
    `<qti-response-condition><qti-response-if>${test}${then}</qti-response-if></qti-response-condition>`;
  const match = `<qti-match>${variable}${A}</qti-match>`;
  const warned = ['validation.AUTH-01.no-correct-response'];

  it('a score set after comparing the response with a value: no report', () => {
    expect(keys('AUTH-01', choice(when(match, set('SCORE'))))).toEqual([]);
    expect(
      keys('AUTH-01', choice(when(`<qti-member>${A}${variable}</qti-member>`, set('SCORE')))),
    ).toEqual([]);
  });

  it('a numeric outcome with another name counts as the score (converted QTI 1.2 items)', () => {
    const counter =
      '<qti-outcome-declaration identifier="FIBSCORE" cardinality="single" base-type="integer"/>';
    const doc = item(
      `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
      ${counter}<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body>
      <qti-response-processing>${when(match, '<qti-set-outcome-value identifier="FIBSCORE"><qti-base-value base-type="integer">1</qti-base-value></qti-set-outcome-value>')}</qti-response-processing>`,
    );
    expect(keys('AUTH-01', doc)).toEqual([]);
  });

  it('an adaptive item that branches on the response: no report', () => {
    expect(keys('AUTH-01', choice(when(match, set('FEEDBACK')), true))).toEqual([]);
  });

  it('only feedback, only an empty check, or only the missing correct response: still reported', () => {
    expect(keys('AUTH-01', choice(when(match, set('FEEDBACK'))))).toEqual(warned);
    expect(
      keys('AUTH-01', choice(when(`<qti-is-null>${variable}</qti-is-null>`, set('SCORE')))),
    ).toEqual(warned);
    expect(
      keys(
        'AUTH-01',
        choice(
          when(
            `<qti-match>${variable}<qti-correct identifier="RESPONSE"/></qti-match>`,
            set('SCORE'),
          ),
        ),
      ),
    ).toEqual(warned);
  });
});

describe('[info§2.7#Main2p7 | info§5.35#Data_CorrectResponse] AUTH-17: a fixed key that names a computed choice', () => {
  const calc = (keyed: string, other: string, filledIn = true) =>
    item(
      `<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>K</qti-value></qti-correct-response></qti-response-declaration>
      <qti-template-declaration identifier="A" cardinality="single" base-type="integer" math-variable="true"/>
      <qti-template-declaration identifier="SUM" cardinality="single" base-type="integer" math-variable="${String(filledIn)}"/>
      <qti-template-processing>
        <qti-set-template-value identifier="A"><qti-random-integer min="1" max="9"/></qti-set-template-value>
        <qti-set-template-value identifier="SUM"><qti-sum><qti-variable identifier="A"/><qti-base-value base-type="integer">1</qti-base-value></qti-sum></qti-set-template-value>
      </qti-template-processing>
      <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="K">${keyed}</qti-simple-choice><qti-simple-choice identifier="L">${other}</qti-simple-choice></qti-choice-interaction></qti-item-body>`,
    );
  const math = (name: string) =>
    `<math xmlns="http://www.w3.org/1998/Math/MathML"><mi> ${name}</mi></math>`;
  const printed = (name: string) => `<qti-printed-variable identifier="${name}"/>`;

  it('the keyed choice shows a value computed from the drawn ones: no report', () => {
    expect(keys('AUTH-17', calc(math('SUM'), math('A')))).toEqual([]);
    expect(keys('AUTH-17', calc(printed('SUM'), '0'))).toEqual([]);
  });

  it('[info§2.3.3] math naming a variable that is no math variable stays as written: still reported', () => {
    expect(keys('AUTH-17', calc(math('SUM'), math('A'), false))).toEqual([
      'validation.AUTH-17.fixed-key',
    ]);
  });

  it('the keyed choice shows only a drawn value or nothing that varies: still reported', () => {
    const warned = ['validation.AUTH-17.fixed-key'];
    expect(keys('AUTH-17', calc(math('A'), math('SUM')))).toEqual(warned);
    expect(keys('AUTH-17', calc('yes', math('SUM')))).toEqual(warned);
  });
});

describe('[md§2.7.1.1] PKG-04: one of the identifiers of the label matches', () => {
  const found = (...entries: string[]) =>
    validate(item('<qti-item-body><p>x</p></qti-item-body>'), {
      only: ['PKG-04'],
      documentPath: 'q1.xml',
      package: {
        manifest: parseDocument(
          `<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" xmlns:lom="http://ltsc.ieee.org/xsd/LOM" identifier="M"><organizations/><resources><resource identifier="I1" type="imsqti_item_xmlv3p0" href="q1.xml"><metadata><lom:lom><lom:general>${entries.map((e) => `<lom:identifier><lom:entry>${e}</lom:entry></lom:identifier>`).join('')}</lom:general></lom:lom></metadata><file href="q1.xml"/></resource></resources></manifest>`,
        ),
        entries: [],
      },
    }).map((p) => p.messageKey);

  it('accepts a match in a later identifier and reports when none matches', () => {
    expect(found('urn:bank:123', 'q1')).toEqual([]);
    expect(found('urn:bank:123', 'other')).toEqual(['validation.PKG-04.identifier-mismatch']);
  });
});
