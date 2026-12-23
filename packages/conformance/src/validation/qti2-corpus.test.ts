import { describe, expect, it } from 'vitest';
import { validation } from '@qti3-editor/qti-model';
import { skipWithoutSpec } from '../index';
import { convertedFindings, qti2CorpusAvailable } from './qti2-corpus';

/**
 * What a teacher sees after opening an official QTI 2.x example: the validation layer on the
 * converted document. The findings themselves are pinned, with a reason each, in
 * `validation-baseline.json` (see `corpus.test.ts`); this file asks the other question: does every
 * fix the editor offers on such a finding give a valid item (ADR 0052)?
 */
const INPUT: Readonly<Record<string, string>> = { text: 'A description', language: 'en' };
const skip = skipWithoutSpec('examples') || !qti2CorpusAvailable();

const errorKeys = (problems: readonly validation.Problem[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const p of problems)
    if (p.severity === 'error') counts.set(p.messageKey, (counts.get(p.messageKey) ?? 0) + 1);
  return counts;
};

describe.skipIf(skip)('the fixes on the findings of converted QTI 2.x examples', () => {
  it('[info§4.1] every fix solves its finding and leaves the item valid', () => {
    const found = convertedFindings().filter((d) => d.problems.length > 0);
    expect(found.length).toBeGreaterThan(50);
    const failures: string[] = [];
    let applied = 0;
    for (const d of found) {
      const context =
        d.info && d.path !== undefined ? { package: d.info, documentPath: d.path } : {};
      const only = (rule: string) => ({
        only: [rule],
        ...(d.info && d.path !== undefined ? { package: d.info, documentPath: d.path } : {}),
      });
      for (const p of d.problems) {
        for (const f of validation.fixesFor(d.doc, p, context)) {
          if (f.blocked || f.onLabel) continue;
          const label = `${d.id} ${p.messageKey.split('.').slice(1).join('.')} > ${f.id}`;
          const result = validation.applyFix(
            d.doc,
            p,
            f.id,
            f.input ? INPUT[f.input.kind] : undefined,
            context,
          );
          if (result.error) {
            failures.push(`${label}: ${result.error.code}`);
            continue;
          }
          applied += 1;
          const before = validation
            .validate(d.doc, only(p.ruleId))
            .filter((x) => x.messageKey === p.messageKey);
          const after = validation
            .validate(result.document, only(p.ruleId))
            .filter((x) => x.messageKey === p.messageKey);
          if (after.length >= before.length) failures.push(`${label}: finding stays`);
          const errorsBefore = errorKeys(validation.validate(d.doc, only(p.ruleId)));
          for (const [key, n] of errorKeys(validation.validate(result.document, only(p.ruleId))))
            if (n > (errorsBefore.get(key) ?? 0)) failures.push(`${label}: new error ${key}`);
          const xsdBefore = validation.checkSerializable(d.doc).length;
          const xsdAfter = validation.checkSerializable(result.document).length;
          if (xsdAfter > xsdBefore)
            failures.push(`${label}: ${String(xsdAfter - xsdBefore)} new XSD errors`);
        }
      }
    }
    expect(applied).toBeGreaterThan(20);
    expect(failures).toEqual([]);
  });
});
