import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { kindName, optionLetter, plainAnswers, responseName } from './plainNames';
import { questionsOf } from './scoring/model';
import { readDeclarations } from '@qti3-editor/editor';
import { createTestRuntime } from './testing';

// The i18n resources of the shell are loaded by the runtime.
createTestRuntime();

const ITEM = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-response-declaration identifier="RESPONSE_2" cardinality="single" base-type="string"/>
<qti-item-body>
<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
<qti-prompt>Capital?</qti-prompt>
<qti-simple-choice identifier="ChoiceA">Rotterdam</qti-simple-choice>
<qti-simple-choice identifier="ChoiceB">Amsterdam</qti-simple-choice>
</qti-choice-interaction>
<p>Name a river: <qti-text-entry-interaction response-identifier="RESPONSE_2"/></p>
</qti-item-body>
</qti-assessment-item>`);

describe('names for the teacher, not QTI names (user test #11)', () => {
  it('a question type in words; with Show QTI names the QTI name is added', () => {
    expect(kindName('choice')).toBe('Multiple choice');
    expect(kindName('text-entry')).toBe('Short answer');
    expect(kindName('text-entry', true)).toBe('Short answer (text-entry)');
    expect(kindName('something-new')).toBe('Other question');
  });

  it('an answer as the student saw it: question number, letter and text', () => {
    expect(plainAnswers(ITEM.root, { RESPONSE: ['ChoiceB'], RESPONSE_2: ['Rhine'] })).toEqual([
      { question: 'Question 1', answer: 'B. Amsterdam' },
      { question: 'Question 2', answer: 'Rhine' },
    ]);
    expect(plainAnswers(ITEM.root, { RESPONSE: ['ChoiceB'] }, true)).toEqual([
      { question: 'Question 1 (RESPONSE)', answer: 'B. Amsterdam (ChoiceB)' },
    ]);
    expect(plainAnswers(ITEM.root, { RESPONSE: [], OTHER: ['x'] })).toEqual([
      { question: 'OTHER', answer: 'x' },
    ]);
  });

  it('letters go on after Z', () => {
    expect([0, 1, 25, 26, 27].map(optionLetter)).toEqual(['A', 'B', 'Z', 'AA', 'AB']);
  });

  it('[info§5.45] a button is no question: its own numbers, its text as its name (walkthrough K1, K3)', () => {
    const item = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="true" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-response-declaration identifier="HINTREQUEST" cardinality="single" base-type="boolean"/>
<qti-response-declaration identifier="RESPONSE_2" cardinality="single" base-type="string"/>
<qti-item-body>
<p>Stuck? <qti-end-attempt-interaction response-identifier="HINTREQUEST" title="Hint 1" count-attempt="false"/></p>
<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>
<p><qti-text-entry-interaction response-identifier="RESPONSE_2"/></p>
</qti-item-body>
</qti-assessment-item>`);
    const qs = questionsOf(item.root, readDeclarations(item.root));
    expect(qs.map((q) => [q.id, q.n, q.button])).toEqual([
      ['HINTREQUEST', 1, 'Hint 1'],
      ['RESPONSE', 1, undefined],
      ['RESPONSE_2', 2, undefined],
    ]);
    expect(responseName(item.root, 'HINTREQUEST', false)).toEqual({
      name: 'Button “Hint 1”',
      button: true,
    });
    expect(responseName(item.root, 'RESPONSE_2', true)).toEqual({
      name: 'Question 2 (RESPONSE_2)',
      button: false,
    });
    expect(plainAnswers(item.root, { HINTREQUEST: ['true'] })).toEqual([
      { question: 'Button “Hint 1”', answer: 'pressed' },
    ]);
  });
});
