import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, fixesFor, validate } from '../../src/validation';
import { validateXsd } from '../helpers/validate';
import { allCases } from './cases';

/**
 * Every fix the editor offers, on every document of the rule cases that has the problem (ADR 0052):
 * the problem is gone afterwards, no other problem of that rule is added, and the document is still
 * schema-valid when it was before (and has no more XSD errors when it was not).
 */
const INPUT: Readonly<Record<string, string>> = {
  text: 'A description',
  language: 'en',
  'DECL-01.rename': 'NEW_NAME',
};

interface Run {
  readonly label: string;
  readonly rule: string;
  readonly before: string;
  readonly after: string;
  readonly beforeCount: number;
  readonly afterCount: number;
  readonly variantBefore: number;
  readonly variantAfter: number;
}

function collect(): Run[] {
  const runs: Run[] = [];
  for (const c of allCases) {
    if (c.polarity === 'positive' || c.xml === undefined) continue;
    const doc = parseDocument(c.xml);
    const problems = validate(doc, { only: [c.rule] });
    for (const p of problems) {
      for (const f of fixesFor(doc, p)) {
        // A blocked fix is shown with its reason and not applied.
        if (f.blocked || f.onLabel) continue;
        const input = f.input ? (INPUT[`${c.rule}.${f.id}`] ?? INPUT[f.input.kind]) : undefined;
        const result = applyFix(doc, p, f.id, input);
        if (result.error) throw new Error(`${c.rule} ${f.id}: ${result.error.code}`);
        const after = validate(result.document, { only: [c.rule] });
        runs.push({
          label: `${c.rule} ${c.name} > ${p.messageKey.split('.').pop() ?? ''} > ${f.id}`,
          rule: c.rule,
          before: c.xml,
          after: serializeXml(result.document),
          beforeCount: problems.length,
          afterCount: after.length,
          variantBefore: problems.filter((x) => x.messageKey === p.messageKey).length,
          variantAfter: after.filter((x) => x.messageKey === p.messageKey).length,
        });
      }
    }
  }
  return runs;
}

describe('fixes keep the document valid and solve their problem', () => {
  const runs = collect();

  it('there are fixes to check for every rule that has fixes', () => {
    const rules = new Set(runs.map((r) => r.rule));
    expect([...rules].sort()).toMatchInlineSnapshot(`
      [
        "ADAPT-01",
        "ALT-01",
        "ARIA-01",
        "ARIA-02",
        "ARIA-03",
        "ARIA-04",
        "AUTH-02",
        "AUTH-05",
        "AUTH-06",
        "AUTH-08",
        "AUTH-11",
        "AUTH-16",
        "AUTH-19",
        "AUTH-21",
        "BDO-01",
        "BIND-01",
        "BIND-02",
        "BIND-03",
        "BIND-04",
        "CAT-01",
        "CAT-02",
        "CAT-04",
        "CHILD-01",
        "COORDS-01",
        "DECL-01",
        "DECL-02",
        "DECL-04",
        "DETAILS-01",
        "EXPR-04",
        "EXT-01",
        "FB-01",
        "HOT-01",
        "ID-01",
        "IDREF-01",
        "INC-01",
        "INLINE-01",
        "LABEL-01",
        "LANG-01",
        "MAP-01",
        "MEDIA-03",
        "MINMAX-01",
        "MINMAX-02",
        "MINMAX-03",
        "MINMAX-04",
        "MINMAX-05",
        "ORDER-01",
        "OUT-01",
        "OUTCOME-01",
        "PAT-01",
        "POS-01",
        "Q-01",
        "RPT-02",
        "RUBRIC-01",
        "RUBRIC-02",
        "SCOPE-01",
        "SHOW-02",
        "SSML-01",
        "STIM-01",
        "STIM-02",
        "STR-01",
        "TABLE-01",
        "TABLE-02",
        "TEST-01",
        "TEST-03",
        "TEST-04",
        "TEST-06",
        "TEST-08",
        "TIME-01",
        "TRACK-01",
      ]
    `);
  });

  it.each(runs.map((r) => [r.label, r] as const))('solves its problem: %s', (_l, r) => {
    expect(r.variantAfter, 'that kind of problem occurs less often').toBeLessThan(r.variantBefore);
    expect(r.afterCount, 'no new problem of the rule').toBeLessThanOrEqual(r.beforeCount - 1);
  });

  it('the result is schema-valid when the document was', async () => {
    const docs: Record<string, string> = {};
    runs.forEach((r, i) => {
      docs[`b${String(i)}`] = r.before;
      docs[`a${String(i)}`] = r.after;
    });
    const res = await validateXsd(docs);
    const bad = runs
      .map((r, i) => ({ r, b: res[`b${String(i)}`], a: res[`a${String(i)}`] }))
      .filter(
        ({ b, a }) => (b?.valid && !a?.valid) || (a && b && a.errors.length > b.errors.length),
      )
      .map(({ r, a }) => `${r.label}: ${(a?.errors ?? []).slice(0, 2).join(' | ')}`);
    expect(bad).toEqual([]);
  }, 120_000);
});
