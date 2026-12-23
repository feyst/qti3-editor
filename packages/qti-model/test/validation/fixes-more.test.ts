import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, fixesFor, formatFix, validate } from '../../src/validation';
import { allCases } from './cases';

/**
 * Group 1 of the fixes (numbers that contradict each other, attributes to set or take off): on the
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
    rule: 'MINMAX-02',
    variant: 'max-below-min',
    fix: 'lower-max',
    label: /^Make the maximum \d+$/,
    after: /max-associations="(\d+)"/,
  },
  {
    rule: 'MINMAX-02',
    variant: 'max-below-min',
    fix: 'raise-min',
    label: /^Make the minimum \d+$/,
    after: /min-associations="\d+"/,
  },
  {
    rule: 'MINMAX-03',
    variant: 'max-below-min',
    fix: 'lower-max',
    label: /^Make the maximum \d+$/,
    after: /match-max="\d+"/,
  },
  {
    rule: 'MINMAX-03',
    variant: 'max-below-min',
    fix: 'raise-min',
    label: /^Make the minimum \d+$/,
    after: /match-min="\d+"/,
  },
  {
    rule: 'MINMAX-04',
    variant: 'max-below-min',
    fix: 'lower-max',
    label: /^Make the maximum \d+$/,
    after: /max-plays="\d+"/,
  },
  {
    rule: 'MINMAX-04',
    variant: 'max-below-min',
    fix: 'raise-min',
    label: /^Make the minimum \d+$/,
    after: /min-plays="\d+"/,
  },
  {
    rule: 'MINMAX-05',
    variant: 'upper-below-lower',
    fix: 'upper-to-lower',
    label: /^Make the upper bound -?\d+$/,
    after: /upper-bound="-?\d+"/,
  },
  {
    rule: 'MINMAX-05',
    variant: 'upper-below-lower',
    fix: 'lower-to-upper',
    label: /^Make the lower bound -?\d+$/,
    after: /lower-bound="-?\d+"/,
  },
  {
    rule: 'ARIA-03',
    variant: 'max-below-min',
    fix: 'max-to-min',
    label: /^Make aria-valuemax /,
    after: /aria-valuemax=/,
  },
  {
    rule: 'ARIA-03',
    variant: 'max-below-min',
    fix: 'min-to-max',
    label: /^Make aria-valuemin /,
    after: /aria-valuemin=/,
  },
  {
    rule: 'STR-01',
    variant: 'min-above-max',
    fix: 'lower-max',
    label: /^Make the maximum \d+$/,
    after: /max-strings="\d+"/,
  },
  {
    rule: 'STR-01',
    variant: 'min-above-max',
    fix: 'raise-min',
    label: /^Make the minimum \d+$/,
    after: /min-strings="\d+"/,
  },
  {
    rule: 'ORDER-01',
    variant: 'min-out-of-range',
    fix: 'fit-min',
    label: /^Make the minimum \d+$/,
    after: /min-choices="3"/,
  },
  { rule: 'ORDER-01', variant: 'max-ignored', fix: 'remove-max', label: /^Take the maximum off$/ },
  {
    rule: 'POS-01',
    variant: 'min-below-one',
    fix: 'min-one',
    label: /^Make the minimum 1$/,
    after: /min-choices="1"/,
  },
  {
    rule: 'INLINE-01',
    variant: 'min-above-one',
    fix: 'min-one',
    label: /^Make the minimum 1$/,
    after: /min-choices="1"/,
  },
  {
    rule: 'INLINE-01',
    variant: 'required-min-mismatch',
    fix: 'follow-min',
    label: /^Set required to (true|false)$/,
    after: /required="false"/,
  },
  {
    rule: 'INLINE-01',
    variant: 'required-min-mismatch',
    fix: 'follow-required',
    label: /^Make the minimum [01]$/,
    after: /min-choices="1"/,
  },
  {
    rule: 'TEST-03',
    variant: 'required-exceeds-select',
    fix: 'select-required',
    label: /^Select \d+$/,
  },
  { rule: 'TEST-03', variant: 'select-exceeds-children', fix: 'select-all', label: /^Select \d+$/ },
  {
    rule: 'TEST-03',
    variant: 'select-exceeds-children',
    fix: 'with-replacement',
    label: /^Allow the same one/,
    after: /with-replacement="true"/,
  },
  { rule: 'ARIA-01', variant: 'role-on-source', fix: 'remove-role', label: /^Take the role off$/ },
  {
    rule: 'ARIA-04',
    variant: 'mixed-unsupported',
    fix: 'make-false',
    label: /^Set aria-checked to false$/,
    after: /aria-checked="false"/,
  },
  { rule: 'LANG-01', variant: 'conflict', fix: 'use-lang', label: /^Make both "/ },
  { rule: 'LANG-01', variant: 'conflict', fix: 'use-xml-lang', label: /^Make both "/ },
  {
    rule: 'TEST-06',
    variant: 'individual-only',
    fix: 'remove-attribute',
    label: /^Take (allow-skipping|validate-responses) off$/,
  },
  {
    rule: 'TEST-06',
    variant: 'linear-only',
    fix: 'remove-min-time',
    label: /^Take the minimum time off$/,
  },
  {
    rule: 'AUTH-11',
    variant: 'unknown-or-reversed',
    fix: 'swap-pair',
    label: /^Swap the two parts: "W1 G1"$/,
    after: /<qti-value>W1 G1<\/qti-value>/,
  },
  {
    rule: 'MAP-01',
    variant: 'duplicate-map-key',
    fix: 'tell-capitals-apart',
    label: /^Tell capital letters apart$/,
    after: /case-sensitive="true"/,
  },
  {
    rule: 'TABLE-01',
    variant: 'span-not-positive',
    fix: 'span-one',
    label: /^Make the span 1$/,
    after: /span="1"/,
  },
  {
    rule: 'TABLE-01',
    variant: 'cell-span-not-positive',
    fix: 'span-one',
    label: /^Make the span 1$/,
    after: /(colspan|rowspan)="1"/,
  },
  {
    rule: 'TABLE-01',
    variant: 'span-with-cols',
    fix: 'remove-span',
    label: /^Take the span off the colgroup$/,
  },
  {
    rule: 'BDO-01',
    variant: 'missing-dir',
    fix: 'left-to-right',
    label: /^Make it left-to-right$/,
    after: /dir="ltr"/,
  },
  {
    rule: 'BDO-01',
    variant: 'auto-dir',
    fix: 'right-to-left',
    label: /^Make it right-to-left$/,
    after: /dir="rtl"/,
  },
  {
    rule: 'AUTH-19',
    variant: 'media-loops',
    fix: 'loop-question',
    label: /^Let the question loop the file$/,
    after: /<qti-media-interaction[^>]* loop="true"/,
  },
  {
    rule: 'AUTH-19',
    variant: 'media-loops',
    fix: 'remove-loop',
    label: /^Take the loop off the file$/,
  },
  {
    rule: 'LABEL-01',
    variant: 'missing-tool-name',
    fix: 'set-tool-name',
    label: /^Set the tool name$/,
    after: /tool-name="My tool"/,
    input: 'My tool',
  },
  {
    rule: 'LABEL-01',
    variant: 'missing-tool-version',
    fix: 'set-tool-version',
    label: /^Set the tool version$/,
    after: /tool-version="My tool"/,
    input: 'My tool',
  },
  {
    rule: 'TIME-01',
    variant: 'duration-needs-time-dependent',
    fix: 'make-time-dependent',
    label: /^Make the item time-dependent$/,
    after: /time-dependent="true"/,
  },
  {
    rule: 'TEST-01',
    variant: 'nonlinear-ignored',
    fix: 'remove-rule',
    label: /^Delete this (jump|condition)$/,
  },
  {
    rule: 'TEST-01',
    variant: 'nonlinear-ignored',
    fix: 'make-linear',
    label: /^Make the test part linear$/,
    after: /navigation-mode="linear"/,
  },
  {
    rule: 'RPT-02',
    variant: 'template-and-rules',
    fix: 'remove-template',
    label: /^Take the standard scoring off and keep the rules$/,
  },
  {
    rule: 'OUT-01',
    variant: 'score-not-float',
    fix: 'make-float',
    label: /^Make it a decimal number/,
  },
  {
    rule: 'OUT-01',
    variant: 'passed-not-boolean',
    fix: 'make-boolean',
    label: /^Make it true or false/,
  },
  { rule: 'OUT-01', variant: 'passed-not-single', fix: 'make-single', label: /^Make it single$/ },
  {
    rule: 'DECL-02',
    variant: 'base-type-not-allowed',
    fix: 'remove-base-type',
    label: /^Take the kind of value off$/,
  },
];

describe('fixes of group 1 (numbers and attributes): one edit, said in the button', () => {
  it.each(ROWS.map((r) => [`${r.rule} ${r.variant} > ${r.fix}`, r] as const))(
    '%s',
    (_name, row) => {
      const key = `validation.${row.rule}.${row.variant}`;
      const found = allCases
        .filter((c) => c.rule === row.rule && c.polarity !== 'positive' && c.xml !== undefined)
        .flatMap((c) => {
          const doc = parseDocument(c.xml ?? '');
          const problem = validate(doc, { only: [row.rule] }).find((p) => p.messageKey === key);
          return problem ? [{ doc, problem }] : [];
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
