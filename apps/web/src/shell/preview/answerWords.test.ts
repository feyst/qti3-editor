import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { answerWords, feedbackWords } from './answerWords';

// What a student answered, said in the words of the question (Try it, What happened).
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="a1" title="Answers" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-response-declaration identifier="WORD" cardinality="single" base-type="string"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">Xanthophyll</qti-simple-choice>
      <qti-simple-choice identifier="B">Chlorophyll <em>a</em></qti-simple-choice>
    </qti-choice-interaction>
    <qti-text-entry-interaction response-identifier="WORD"/>
  </qti-item-body>
</qti-assessment-item>`);

describe('answerWords', () => {
  it('says the text of the chosen answer, not its identifier', () => {
    expect(answerWords(item, 'RESPONSE', ['B'], false)).toEqual(['Chlorophyll a']);
  });
  it('adds the identifier in brackets with Show QTI names', () => {
    expect(answerWords(item, 'RESPONSE', ['A'], true)).toEqual(['Xanthophyll (A)']);
  });
  it('leaves typed text and unknown values as they are', () => {
    expect(answerWords(item, 'WORD', ['leaf'], false)).toEqual(['leaf']);
    expect(answerWords(item, 'RESPONSE', ['Z'], false)).toEqual(['Z']);
  });
  it('says each of a pair', () => {
    expect(answerWords(item, 'RESPONSE', ['A B'], false)).toEqual(['Xanthophyll – Chlorophyll a']);
  });
  it('says the words of an order question, in the order given', () => {
    const order = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="a4" title="Order" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier"/>
  <qti-item-body>
    <qti-order-interaction response-identifier="RESPONSE">
      <qti-simple-choice identifier="A">Seed</qti-simple-choice>
      <qti-simple-choice identifier="B">Plant</qti-simple-choice>
    </qti-order-interaction>
  </qti-item-body>
</qti-assessment-item>`);
    expect(answerWords(order, 'RESPONSE', ['B', 'A'], false)).toEqual(['Plant', 'Seed']);
  });
  it('has nothing to say without an item', () => {
    expect(answerWords(null, 'RESPONSE', ['B'], false)).toEqual(['B']);
  });
  it('does not read the feedback inside a choice as part of the answer', () => {
    const withFeedback = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="a2" title="Feedback" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">Parijs<qti-feedback-inline outcome-identifier="FB" identifier="A" show-hide="show"> Goed zo!</qti-feedback-inline></qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`);
    expect(answerWords(withFeedback, 'RESPONSE', ['A'], false)).toEqual(['Parijs']);
  });
  it('cuts a long answer without a space at the longest length, not at one character', () => {
    const long = 'x'.repeat(80);
    const one = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="a3" title="Long" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
      <qti-simple-choice identifier="A">${long}</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>`);
    expect(answerWords(one, 'RESPONSE', ['A'], false)).toEqual([`${'x'.repeat(48)}…`]);
  });

  it('names a feedback by its first words when the editor has no word for it (walkthrough K3)', () => {
    const fb = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="f" title="F" adaptive="true" time-dependent="false" xml:lang="en">
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>
  <qti-item-body>
    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT_H" show-hide="show">
      <qti-content-body><p>Think of what   you <em>breathe</em> out.</p></qti-content-body>
    </qti-feedback-block>
  </qti-item-body>
</qti-assessment-item>`);
    expect(feedbackWords(fb, 0)).toBe('Think of what you breathe out.');
    expect(feedbackWords(fb, 1)).toBe('');
    expect(feedbackWords(null, 0)).toBe('');
  });
});
