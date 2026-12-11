import { initialDoc, writeItem } from '@qti3-editor/editor';
import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { whoSees } from './whoSees';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const block = (mark: string, text: string) =>
  `<qti-feedback-block outcome-identifier="FEEDBACK" identifier="${mark}" show-hide="show"><qti-content-body><p>${text}</p></qti-content-body></qti-feedback-block>`;
const item = (feedback: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">Venus</qti-simple-choice><qti-simple-choice identifier="B">Mars</qti-simple-choice></qti-choice-interaction>${feedback}</qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);
const written = (feedback: string) => {
  const i = item(feedback);
  return writeItem(i, initialDoc(i));
};

describe('Who sees what (ADR 0042, the item session decides)', () => {
  it('picks the example students and shows each feedback to the right ones', () => {
    const t = whoSees(
      written(block('RESPONSE_RIGHT', 'Well done') + block('RESPONSE_WRONG', 'Try Venus')),
    );
    expect(t.error).toBeNull();
    const names = t.students.map((s) => s.id);
    expect(names).toEqual(['all-right', 'nothing', 'wrong-1']);
    const right = t.rows.find((r) => r.text === 'Well done');
    const wrong = t.rows.find((r) => r.text === 'Try Venus');
    expect(right?.when).toEqual({ kind: 'right', question: 1 });
    expect(right?.shown).toEqual([true, false, false]);
    expect(wrong?.when).toEqual({ kind: 'wrong', question: 1 });
    expect(wrong?.shown).toEqual([false, true, true]);
  });

  it('a feedback no example student sees is a row of only false (FB-01)', () => {
    const t = whoSees(
      written(block('RESPONSE_RIGHT', 'Well done') + block('RESPONSE_EMPTY', 'Nothing there')),
    );
    const empty = t.rows.find((r) => r.text === 'Nothing there');
    expect(empty?.when).toEqual({ kind: 'empty', question: 1 });
    expect(empty?.shown.includes(true)).toBe(true); // "Nothing answered" sees it
    const never = whoSees(written(block('somethingelse', 'Never')));
    expect(never.rows[0]?.shown.every((x) => !x)).toBe(true);
  });

  it('reports the scores of the students', () => {
    const t = whoSees(written(block('RESPONSE_RIGHT', 'Well done')));
    expect(t.scores).toEqual([1, 0, 0]);
  });

  it('adds a student for every other answer of a single choice question', () => {
    const i = item(block('RESPONSE_WRONG', 'Try again'));
    const xml = i;
    const choice = xml.root.children
      .flatMap((c) => (c.kind === 'element' ? [c] : []))
      .find((c) => c.name === 'qti-item-body')
      ?.children.flatMap((c) => (c.kind === 'element' ? [c] : []))
      .find((c) => c.name === 'qti-choice-interaction');
    choice?.children.push({
      kind: 'element',
      name: 'qti-simple-choice',
      prefix: null,
      ns: 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0',
      namespaces: {},
      attributes: { identifier: 'C' },
      children: [{ kind: 'text', value: 'Jupiter' }],
    });
    const t = whoSees(writeItem(xml, initialDoc(xml)));
    expect(t.students.map((s) => s.id)).toEqual([
      'all-right',
      'nothing',
      'wrong-1',
      'chose-RESPONSE-C',
    ]);
    expect(t.students[3]?.answer).toBe('Jupiter');
  });
});
