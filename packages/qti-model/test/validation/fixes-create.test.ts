import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, fixesFor, formatFix, validate } from '../../src/validation';
import { allCases } from './cases';

/**
 * Group 3 of the fixes (what the document is missing and that follows from what is there): on the
 * negative case of each variant the fix is offered, its button says what it does, the document
 * has the edit, the problem of that variant is gone and the input stays untouched.
 * (`fixes-conformance.test.ts` checks every fix on every case for XSD validity and new problems.)
 */
interface Row {
  readonly rule: string;
  readonly variant: string;
  readonly fix: string;
  /** The button text. */
  readonly label: RegExp;
  /** What the document contains after the fix, when the edit adds something. */
  readonly after?: RegExp;
  readonly input?: string;
}

const ROWS: readonly Row[] = [
  {
    rule: 'BIND-01',
    variant: 'undeclared',
    fix: 'declare-response',
    label: /^Set up where the answer to "\w+" is kept$/,
    after: /<qti-response-declaration[^>]* identifier="/,
  },
  {
    rule: 'BIND-02',
    variant: 'wrong-base-type',
    fix: 'make-type-identifier',
    label: /^Make the type of "\w+" identifier$/,
    after: /base-type="identifier"/,
  },
  {
    rule: 'BIND-02',
    variant: 'wrong-cardinality',
    fix: 'make-cardinality-ordered',
    label: /^Make "\w+" ordered$/,
    after: /cardinality="ordered"/,
  },
  {
    rule: 'ADAPT-01',
    variant: 'no-completed',
    fix: 'complete-after-first-answer',
    label: /^Complete the item after the first answer$/,
    after: /identifier="completionStatus"/,
  },
  {
    rule: 'AUTH-06',
    variant: 'never-set',
    fix: 'start-at-zero',
    label: /^Let "\w+" start at 0$/,
    after: /<qti-default-value><qti-value>0<\/qti-value><\/qti-default-value>/,
  },
];

describe('fixes of group 3 (declarations and values that are missing): one edit, said in the button', () => {
  it.each(ROWS.map((r) => [`${r.rule} ${r.variant} > ${r.fix}`, r] as const))(
    '%s',
    (_name, row) => {
      const key = `validation.${row.rule}.${row.variant}`;
      const found = allCases
        .filter((c) => c.rule === row.rule && c.polarity !== 'positive' && c.xml !== undefined)
        .flatMap((c) => {
          const doc = parseDocument(c.xml ?? '');
          const problem = validate(doc, { only: [row.rule] }).find((p) => p.messageKey === key);
          if (!problem) return [];
          const offered = fixesFor(doc, problem).find((f) => f.id === row.fix);
          return offered && !offered.blocked ? [{ doc, problem }] : [];
        })[0];
      expect(found, `a case of ${row.rule} with ${row.variant}`).toBeDefined();
      if (!found) return;
      const before = serializeXml(found.doc);
      const offered = fixesFor(found.doc, found.problem);
      const fix = offered.find((f) => f.id === row.fix);
      expect(
        offered.map((f) => f.id),
        'offered',
      ).toContain(row.fix);
      expect(formatFix(fix ?? { labelKey: '', params: {} })).toMatch(row.label);
      const result = applyFix(found.doc, found.problem, row.fix, row.input);
      expect(result.error).toBeUndefined();
      expect(serializeXml(found.doc), 'the input is not changed').toBe(before);
      const after = serializeXml(result.document);
      expect(after).not.toBe(before);
      if (row.after) expect(after).toMatch(row.after);
      const left = validate(result.document, { only: [row.rule] }).filter(
        (p) => p.messageKey === key,
      );
      expect(left.length).toBeLessThan(
        validate(found.doc, { only: [row.rule] }).filter((p) => p.messageKey === key).length,
      );
    },
  );
});

describe('ADAPT-01: not offered where it would make a second problem', () => {
  it('an adaptive item with a response processing template has no such fix', () => {
    const xml = (
      allCases.find((x) => x.rule === 'ADAPT-01' && x.polarity === 'negative')?.xml ?? ''
    ).replace('<qti-response-processing', '<qti-response-processing template="match_correct"');
    const doc = parseDocument(xml);
    const problem = validate(doc, { only: ['ADAPT-01'] })[0];
    expect(problem).toBeDefined();
    if (problem) expect(fixesFor(doc, problem)).toEqual([]);
  });
});
