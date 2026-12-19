import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, fixesFor, formatFix, validate } from '../../src/validation';
import { allCases } from './cases';

/**
 * Group 2 of the fixes (elements to move, unwrap or delete, and values to repair): on the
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
    rule: 'HOT-01',
    variant: 'default-not-last',
    fix: 'move-to-end',
    label: /^Move the default hotspot to the end$/,
  },
  {
    rule: 'COORDS-01',
    variant: 'poly-not-closed',
    fix: 'close-polygon',
    label: /^Close the polygon$/,
  },
  {
    rule: 'RUBRIC-01',
    variant: 'nested',
    fix: 'unwrap',
    label: /^Take the inner instructions apart/,
  },
  {
    rule: 'Q-01',
    variant: 'quote-outside',
    fix: 'remove-quotes',
    label: /^Take the quotation mark out of the text$/,
  },
  {
    rule: 'Q-01',
    variant: 'quote-inside',
    fix: 'remove-quotes',
    label: /^Take the quotation mark out of the text$/,
  },
  { rule: 'CAT-04', variant: 'empty-card', fix: 'delete-card', label: /^Delete the empty card$/ },
  {
    rule: 'CAT-04',
    variant: 'empty-entry',
    fix: 'delete-entry',
    label: /^Delete the empty entry$/,
  },
  {
    rule: 'CAT-02',
    variant: 'multiple-defaults',
    fix: 'not-default',
    label: /^Take "default" off this entry$/,
  },
  {
    rule: 'TEST-08',
    variant: 'empty-section',
    fix: 'delete-section',
    label: /^Delete the empty section$/,
  },
  {
    rule: 'TABLE-02',
    variant: 'no-header-cell',
    fix: 'remove-token',
    label: /^Take ".+" off the headers$/,
  },
  {
    rule: 'TABLE-02',
    variant: 'duplicate-token',
    fix: 'remove-duplicate',
    label: /^Take the second ".+" off$/,
  },
  {
    rule: 'BIND-04',
    variant: 'unused',
    fix: 'delete-response',
    label: /^Delete "\w+", no question uses it$/,
  },
  {
    rule: 'EXPR-04',
    variant: 'index-out-of-range',
    fix: 'index-one',
    label: /^Make n 1$/,
    after: /n="1"/,
  },
  {
    rule: 'EXPR-04',
    variant: 'repeats-out-of-range',
    fix: 'repeats-one',
    label: /^Make the number of repeats 1$/,
    after: /number-repeats="1"/,
  },
  {
    rule: 'EXPR-04',
    variant: 'figures-out-of-range',
    fix: 'figures-least',
    label: /^Make the number of figures [01]$/,
  },
  {
    rule: 'EXPR-04',
    variant: 'tolerance-missing',
    fix: 'exact',
    label: /^Compare exactly/,
    after: /tolerance-mode="exact"/,
  },
  {
    rule: 'EXPR-04',
    variant: 'tolerance-count',
    fix: 'first-two',
    label: /^Keep the first two values/,
  },
  {
    rule: 'EXPR-04',
    variant: 'tolerance-negative',
    fix: 'make-positive',
    label: /^Make the tolerance /,
  },
  {
    rule: 'EXPR-04',
    variant: 'regex-anchor',
    fix: 'remove-anchors',
    label: /^Take the \^ and \$ off$/,
  },
  {
    rule: 'IDREF-01',
    variant: 'duplicate-id',
    fix: 'new-id',
    label: /^Give it an identifier of its own$/,
  },
  { rule: 'TEST-04', variant: 'dot-in-identifier', fix: 'replace-dot', label: /^Make it ".+_.+"$/ },
];

describe('fixes of group 2 (elements and values): one edit, said in the button', () => {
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

describe('a fix that would take something of the author away says so and is disabled', () => {
  const find = (rule: string, variant: string, name: string) => {
    const c = allCases.find((x) => x.rule === rule && x.name === name);
    const doc = parseDocument(c?.xml ?? '');
    const problem = validate(doc, { only: [rule] }).find(
      (p) => p.messageKey === `validation.${rule}.${variant}`,
    );
    if (!problem) throw new Error(`no ${rule} ${variant} problem in "${name}"`);
    return { doc, problem };
  };

  it('TEST-08: a section that has instructions is not deleted', () => {
    const { doc, problem } = find('TEST-08', 'empty-section', 'section with only a rubric block');
    const fix = fixesFor(doc, problem).find((f) => f.id === 'delete-section');
    expect(fix?.blocked?.reasonKey).toBe('fix.TEST-08.reason.has-instructions');
    expect(formatFix({ labelKey: fix?.blocked?.reasonKey ?? '', params: {} })).toContain(
      'instructions',
    );
    const result = applyFix(doc, problem, 'delete-section');
    expect(result.error?.code).toBe('fix.TEST-08.reason.has-instructions');
    expect(serializeXml(result.document)).toBe(serializeXml(doc));
  });

  it('TEST-08: a section that a jump points at is not deleted', () => {
    const base =
      allCases.find((x) => x.rule === 'TEST-08' && x.name === 'section without anything in it')
        ?.xml ?? '';
    const id = /<qti-assessment-section [^>]*identifier="([^"]+)"/.exec(base)?.[1] ?? '';
    const doc = parseDocument(
      base.replace(
        /(<qti-assessment-section [^>]*>)/,
        `$1<qti-branch-rule target="${id}"><qti-base-value base-type="boolean">true</qti-base-value></qti-branch-rule>`,
      ),
    );
    const problem = validate(doc, { only: ['TEST-08'] })[0];
    expect(problem, 'the section is still empty').toBeDefined();
    if (!problem) return;
    const fix = fixesFor(doc, problem).find((f) => f.id === 'delete-section');
    expect(fix?.blocked?.reasonKey).toBe('fix.TEST-08.reason.is-target');
  });

  it('TEST-08: the last part of a test part is not deleted', () => {
    const { doc, problem } = find('TEST-08', 'empty-section', 'section without anything in it');
    const fix = fixesFor(doc, problem).find((f) => f.id === 'delete-section');
    expect(fix?.blocked?.reasonKey).toBe('fix.TEST-08.reason.last-part');
  });

  it('BIND-04: an unused response with a correct answer is not deleted', () => {
    const base =
      allCases.find((x) => x.rule === 'BIND-04' && x.name.startsWith('two interactions'))?.xml ??
      '';
    const doc = parseDocument(
      base.replace(
        /(<qti-response-declaration [^>]*identifier="NOTUSED"[^>]*>)/,
        '$1<qti-correct-response><qti-value>A</qti-value></qti-correct-response>',
      ),
    );
    const problem = validate(doc, { only: ['BIND-04'] }).find((p) =>
      p.messageKey.endsWith('.unused'),
    );
    expect(problem, 'an unused response').toBeDefined();
    if (!problem) return;
    const fix = fixesFor(doc, problem).find((f) => f.id === 'delete-response');
    expect(fix?.blocked?.reasonKey).toBe('fix.BIND-04.reason.has-data');
    expect(applyFix(doc, problem, 'delete-response').error?.code).toBe(
      'fix.BIND-04.reason.has-data',
    );
  });
});
