import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, fixesFor, formatFix, validate } from '../../src/validation';

/**
 * Walkthrough H2 (first use, 2026-12-23): equal to-do notes of one block are one note (`draft`).
 * Its fixes then hold for every place it stands for, so one click solves the note and the label
 * says how many places it changes. The notes of a rule whose places are not alike (TEST-08, one
 * per section) are never merged.
 */
const item = (choices: string, extra = ''): string =>
  `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/><qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1">${choices}</qti-choice-interaction>${extra}</qti-item-body></qti-assessment-item>`;

describe('[ADR 0013, H2] the fix of a merged note holds for every place', () => {
  const doc = parseDocument(
    item(
      '<qti-simple-choice identifier="A"/><qti-simple-choice identifier="B">Two</qti-simple-choice><qti-simple-choice identifier="C"/><qti-simple-choice identifier="D"/>',
    ),
  );
  const [note] = validate(doc, { only: ['AUTH-02'], draft: true });

  it('one note stands for three empty answers and its fix says so', () => {
    expect(note?.params['count']).toBe(3);
    const remove = note && fixesFor(doc, note).find((f) => f.id === 'remove');
    expect(remove?.all).toBe(true);
    expect(remove && formatFix(remove)).toBe('Delete the 3 empty answers');
  });

  it('a single empty answer keeps the plain label', () => {
    const one = parseDocument(
      item(
        '<qti-simple-choice identifier="A"/><qti-simple-choice identifier="B">x</qti-simple-choice>',
      ),
    );
    const [n] = validate(one, { only: ['AUTH-02'], draft: true });
    const f = n && fixesFor(one, n).find((x) => x.id === 'remove');
    expect(f && formatFix(f)).toBe('Delete the empty answer');
  });

  it('applying it deletes all three and leaves the answer that has text', () => {
    if (!note) throw new Error('no note');
    const result = applyFix(doc, note, 'remove');
    expect(result.error).toBeUndefined();
    const xml = serializeXml(result.document);
    expect(xml.match(/<qti-simple-choice/g)).toHaveLength(1);
    expect(xml).toContain('Two');
    expect(validate(result.document, { only: ['AUTH-02'], draft: true })).toEqual([]);
  });

  it('notes of a rule whose places differ are not merged (TEST-08: one per section)', () => {
    const section = (id: string): string =>
      `<qti-assessment-section identifier="${id}" title="S" visible="true"/>`;
    const test = parseDocument(
      `<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T"><qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual">${section('a')}${section('b')}</qti-test-part></qti-assessment-test>`,
    );
    const found = validate(test, { only: ['TEST-08'], draft: true });
    expect(found.length).toBeGreaterThan(1);
    expect(found.every((p) => p.params['count'] === undefined)).toBe(true);
  });
});
