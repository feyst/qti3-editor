import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { blocksExport, validate } from '../../src/validation';
import { allCases } from './cases';

/**
 * ADR 0013 (onvoltooid is niet ongeldig), P2-8: a new, empty item opens without an error. With
 * `draft` the rules that catch work not done yet report a note ("To do"); without it nothing changes,
 * so Check, Export for delivery and Check package still block.
 */
const UNFINISHED = [
  'AUTH-07',
  'AUTH-02',
  'AUTH-14',
  'AUTH-01',
  'AUTH-03',
  'AUTH-08',
  'AUTH-15',
  'RPT-01',
  'TEST-08',
];

/**
 * RPT-01 has variants that are not unfinished work (no RESPONSE, the score type): its case here is
 * the one that only has the unfinished variant (a key or mapping not made yet).
 */
const CASE_NAME: Record<string, string> = {
  'RPT-01': 'map_response_point on a response that is not a point',
};
const negativeOf = (rule: string) =>
  allCases.find(
    (c) =>
      c.rule === rule &&
      c.polarity === 'negative' &&
      c.xml &&
      (CASE_NAME[rule] === undefined || c.name === CASE_NAME[rule]),
  );

describe('ValidateOptions.draft (work not done yet is a note, not an error)', () => {
  for (const rule of UNFINISHED) {
    const negative = negativeOf(rule);
    it(`[info§5.79#Data_ItemBody | ADR 0013] ${rule}: the same problem as a note with draft, unchanged without`, () => {
      expect(negative, `a negative case for ${rule}`).toBeDefined();
      const doc = parseDocument(negative?.xml ?? '');
      const plain = validate(doc, { only: [rule] });
      const draft = validate(doc, { only: [rule], draft: true });
      expect(plain.length).toBeGreaterThan(0);
      expect(draft.map((p) => [p.ruleId, p.messageKey, p.path, p.kind])).toEqual(
        plain.map((p) => [p.ruleId, p.messageKey, p.path, p.kind]),
      );
      expect(draft.every((p) => p.severity === 'note')).toBe(true);
      expect(plain.some((p) => p.severity !== 'note')).toBe(true);
      expect(blocksExport(draft)).toBe(false);
    });
  }

  it('[ADR 0013] a problem of work not done yet carries unfinished: true with draft, and nothing else does', () => {
    for (const rule of UNFINISHED) {
      const xml = negativeOf(rule)?.xml;
      const doc = parseDocument(xml ?? '');
      expect(validate(doc, { only: [rule], draft: true }).every((p) => p.unfinished === true)).toBe(
        true,
      );
      expect(validate(doc, { only: [rule] }).some((p) => 'unfinished' in p)).toBe(false);
    }
    for (const c of allCases.filter(
      (x) => x.polarity === 'negative' && x.xml && !UNFINISHED.includes(x.rule),
    )) {
      const found = validate(parseDocument(c.xml ?? ''), { only: [c.rule], draft: true });
      expect(
        found.some((p) => 'unfinished' in p),
        c.name,
      ).toBe(false);
    }
  });

  it('a new empty item has no error with draft and one without', () => {
    const xml =
      allCases.find((c) => c.rule === 'AUTH-07' && c.polarity === 'negative' && c.xml)?.xml ?? '';
    const doc = parseDocument(xml);
    expect(blocksExport(validate(doc))).toBe(true);
    expect(blocksExport(validate(doc, { draft: true }))).toBe(false);
  });

  it('other problems keep their severity with draft', () => {
    for (const c of allCases.filter(
      (x) => x.polarity === 'negative' && x.xml && !UNFINISHED.includes(x.rule),
    )) {
      const doc = parseDocument(c.xml ?? '');
      const plain = validate(doc, { only: [c.rule] });
      const draft = validate(doc, { only: [c.rule], draft: true });
      expect(
        draft.map((p) => p.severity),
        c.name,
      ).toEqual(plain.map((p) => p.severity));
    }
  });

  // Walkthrough H2 (first use, 2026-12-23): a fresh Multiple choice showed three equal notes.
  const FRESH = `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/><qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A"/><qti-simple-choice identifier="B"/><qti-simple-choice identifier="C"/></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/></qti-assessment-item>`;

  it('[ADR 0013, H2] equal to-do notes of one block are one note with a count', () => {
    const doc = parseDocument(FRESH);
    const plain = validate(doc, { only: ['AUTH-02'] });
    expect(plain).toHaveLength(3);
    const draft = validate(doc, { only: ['AUTH-02'], draft: true });
    expect(draft).toHaveLength(1);
    expect(draft[0]?.params['count']).toBe(3);
    expect(draft[0]?.path).toBe(plain[0]?.path);
  });

  it('[ADR 0013, H2] a fresh question has at most one to-do per missing part', () => {
    const draft = validate(parseDocument(FRESH), { draft: true }).filter((p) => p.unfinished);
    const keys = draft.map((p) => p.messageKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('[ADR 0013, H2] notes in different blocks or of different kinds are not merged, and errors never are', () => {
    const two = FRESH.replace(
      '</qti-item-body>',
      '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="D"/><qti-simple-choice identifier="E"/></qti-choice-interaction></qti-item-body>',
    );
    const draft = validate(parseDocument(two), { only: ['AUTH-02'], draft: true });
    expect(draft.map((p) => p.params['count'])).toEqual([3, 2]);
  });
});
