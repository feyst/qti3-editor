// @vitest-environment jsdom
// Points per answer (scoring.md section 3, kaart.md section 2; ADR 0034): a qti-mapping with one
// qti-map-entry per answer (info§5.88, info§7.21), scored with map_response or the standard form
// (ADR 0029 section 2). Every written item is checked against the ASI 3.0.1 XSD.
import {
  parseItem,
  rp,
  serializeItem,
  type ItemDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../test/helpers';
import { initialDoc, rescoreItem } from '../view/itemBridge';
import { computedMaxScore } from '../view/scoring';
import {
  answerOptionsOf,
  answerPoints,
  setAnswerPoint,
  startAnswerPoints,
  stopAnswerPoints,
} from './answerPoints';

const item = (maxChoices: number) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="Primes" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="${maxChoices === 1 ? 'single' : 'multiple'}" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value>${maxChoices === 1 ? '' : '<qti-value>C</qti-value>'}</qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="${String(maxChoices)}">
      <qti-simple-choice identifier="A">2</qti-simple-choice>
      <qti-simple-choice identifier="B">4</qti-simple-choice>
      <qti-simple-choice identifier="C"><span>7</span></qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`);

/** As the scoring view does it: change a copy, then write the scoring again against the item before. */
const change = (doc: ItemDocument, edit: (root: XmlElement) => unknown): ItemDocument => {
  const next = structuredClone(doc);
  edit(next.root);
  return rescoreItem(next, doc, initialDoc(doc));
};

const choiceOf = (root: XmlElement): XmlElement => {
  let found: XmlElement | undefined;
  const walk = (el: XmlElement) => {
    if (el.name === 'qti-choice-interaction') found = el;
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(root);
  if (!found) throw new Error('no choice');
  return found;
};

const score = (root: XmlElement, ...answers: string[]): unknown => {
  const session = rp.createItemSession(root);
  const value =
    answers.length === 1
      ? rp.single('identifier', answers[0] ?? '')
      : rp.container('multiple', 'identifier', answers);
  return rp.scalars(session.submit({ RESPONSE: value }).outcomes['SCORE'] ?? null)[0];
};

describe('points per answer (info§5.88 qti-mapping, info§7.21 qti-map-entry)', () => {
  it('[asi-3.0.1:qti-map-entry | asi-3.0.1:qti-map-entry/@map-key | asi-3.0.1:qti-map-entry/@mapped-value] lists the answers of a multiple choice question; pairs are not offered', () => {
    const doc = item(0);
    expect(answerOptionsOf(choiceOf(doc.root))).toEqual([
      { key: 'A', text: '2' },
      { key: 'B', text: '4' },
      { key: 'C', text: '7' },
    ]);
    expect(answerOptionsOf({ ...choiceOf(doc.root), name: 'qti-match-interaction' })).toBeNull();
  });

  it('[asi-3.0.1:qti-mapping | asi-3.0.1:qti-mapping/@default-value] starts from the key: its answers get the points, the others 0, and the score stays', async () => {
    const doc = item(0);
    const options = answerOptionsOf(choiceOf(doc.root)) ?? [];
    const written = change(doc, (root) => {
      expect(startAnswerPoints(root, 'RESPONSE', options, 1)).toBe(true);
    });
    expect([...(answerPoints(written.root, 'RESPONSE') ?? [])]).toEqual([
      ['A', '1'],
      ['B', '0'],
      ['C', '1'],
    ]);
    const xml = serializeItem(written);
    expect(xml).toContain('<qti-map-entry map-key="B" mapped-value="0"/>');
    // One question with a mapping: the template map_response (ADR 0029 section 2).
    expect(xml).toContain('rptemplates/map_response.xml');
    expect(score(written.root, 'A', 'C')).toBe(2);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('[asi-3.0.1:qti-map-entry/@mapped-value] partial points: 2 and 7 give 1 each, 4 takes one off; empty takes the entry away', async () => {
    const doc = item(0);
    const options = answerOptionsOf(choiceOf(doc.root)) ?? [];
    let written = change(doc, (root) => startAnswerPoints(root, 'RESPONSE', options, 1));
    written = change(written, (root) => {
      expect(setAnswerPoint(root, 'RESPONSE', 'B', '-1')).toBe(true);
      expect(setAnswerPoint(root, 'RESPONSE', 'B', 'x')).toBe(false);
    });
    expect(score(written.root, 'A')).toBe(1);
    expect(score(written.root, 'A', 'B', 'C')).toBe(1);
    expect(score(written.root, 'A', 'C')).toBe(2);
    // The maximum: the sum of the positive points (ADR 0029 section 3).
    expect(computedMaxScore(written.root)).toBe(2);
    written = change(written, (root) => setAnswerPoint(root, 'RESPONSE', 'B', ''));
    expect(answerPoints(written.root, 'RESPONSE')?.has('B')).toBe(false);
    const result = await validateXsd({ item: serializeItem(written) });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('the last entry stays, with 0 (qti-mapping needs one); back to right or wrong removes the mapping and writes match_correct', async () => {
    const doc = item(1);
    let written = change(doc, (root) =>
      startAnswerPoints(root, 'RESPONSE', [{ key: 'A', text: '2' }], 2),
    );
    written = change(written, (root) => setAnswerPoint(root, 'RESPONSE', 'A', ''));
    expect([...(answerPoints(written.root, 'RESPONSE') ?? [])]).toEqual([['A', '0']]);
    written = change(written, (root) => {
      expect(stopAnswerPoints(root, 'RESPONSE')).toBe(true);
    });
    expect(answerPoints(written.root, 'RESPONSE')).toBeNull();
    expect(stopAnswerPoints(structuredClone(written.root), 'RESPONSE')).toBe(false);
    const xml = serializeItem(written);
    expect(xml).toContain('<qti-correct-response>');
    expect(xml).not.toContain('qti-mapping');
    expect(xml).toContain('rptemplates/match_correct.xml');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });
});
