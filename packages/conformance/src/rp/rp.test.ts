import { describe, expect, it } from 'vitest';
import { rp } from '@qti3-editor/qti-model';
import { qtiModelValidationEngine } from '../validation/qti-model-adapter';
import {
  buildItemXml,
  formatRpValue,
  loadMatrix,
  loadRpCaseFiles,
  refsOf,
  rpValueEquals,
  rpValueProblem,
  runRpCases,
  runValidationCases,
  loadValidationCaseFiles,
  loadTemplateCaseFiles,
  loadOutcomeCaseFiles,
  runTemplateCases,
  runOutcomeCases,
  runSessionCases,
  loadSessionCaseFiles,
  buildSessionItemXml,
  buildTemplateItemXml,
  buildTestXml,
  buildOutcomeItems,
  checkTemplateValue,
  type TemplateCheck,
  skipWithoutSpec,
  validateQtiAll,
  type OutcomeEngine,
  type RpEngine,
  type RpValue,
  type SessionEngine,
  type TemplateEngine,
} from '../index';

const v = (x: unknown): RpValue => x as RpValue;

let rowIdCache: Set<string> | undefined;
const loadMatrixRowIds = (): Set<string> =>
  (rowIdCache ??= new Set(loadMatrix().rows.map((r) => r.id)));

describe('rpValueEquals', () => {
  const int = (n: number): RpValue => ({ cardinality: 'single', baseType: 'integer', value: n });
  const multi = (...x: string[]): RpValue => ({
    cardinality: 'multiple',
    baseType: 'identifier',
    value: x,
  });
  const ordered = (...x: string[]): RpValue => ({
    cardinality: 'ordered',
    baseType: 'identifier',
    value: x,
  });

  it('treats NULL and empty containers as equal, and NULL unequal to a value', () => {
    expect(rpValueEquals(null, multi())).toBe(true);
    expect(rpValueEquals(null, int(0))).toBe(false);
  });
  it('compares multiple as multiset, ordered in order', () => {
    expect(rpValueEquals(multi('a', 'b', 'a'), multi('a', 'a', 'b'))).toBe(true);
    expect(rpValueEquals(multi('a', 'b'), multi('a', 'a'))).toBe(false);
    expect(rpValueEquals(ordered('a', 'b'), ordered('b', 'a'))).toBe(false);
  });
  it('compares floats within epsilon, integers exactly, INF and NaN by token', () => {
    const f = (n: number | string): RpValue => ({
      cardinality: 'single',
      baseType: 'float',
      value: n,
    });
    expect(rpValueEquals(f(0.1 + 0.2), f(0.3))).toBe(true);
    expect(rpValueEquals(f(1), f(1.1))).toBe(false);
    expect(rpValueEquals(f('INF'), f('INF'))).toBe(true);
    expect(rpValueEquals(f('NaN'), f('NaN'))).toBe(true);
    expect(rpValueEquals(int(1), int(2))).toBe(false);
  });
  it('treats pair as unordered and directedPair as ordered', () => {
    const p = (t: 'pair' | 'directedPair', a: string, b: string): RpValue => ({
      cardinality: 'single',
      baseType: t,
      value: [a, b],
    });
    expect(rpValueEquals(p('pair', 'A', 'B'), p('pair', 'B', 'A'))).toBe(true);
    expect(rpValueEquals(p('directedPair', 'A', 'B'), p('directedPair', 'B', 'A'))).toBe(false);
  });
  it('compares records by field', () => {
    const r = (n: number): RpValue => ({
      cardinality: 'record',
      value: { x: { baseType: 'integer', value: n } },
    });
    expect(rpValueEquals(r(1), r(1))).toBe(true);
    expect(rpValueEquals(r(1), r(2))).toBe(false);
  });
  it('validates the JSON encoding', () => {
    expect(rpValueProblem(v({ cardinality: 'single', baseType: 'integer', value: 1.5 }))).toMatch(
      /integer/,
    );
    expect(
      rpValueProblem(v({ cardinality: 'multiple', baseType: 'point', value: [[1, 2]] })),
    ).toBeNull();
    expect(rpValueProblem(v({ cardinality: 'single', baseType: 'nope', value: 1 }))).toMatch(
      /baseType/,
    );
    expect(formatRpValue(null)).toBe('NULL');
  });
});

describe('rp-cases files', () => {
  const files = loadRpCaseFiles();
  const matrix = loadMatrix();
  const specRefs = new Set(matrix.rows.flatMap((r) => (r.specRef ? [r.specRef] : [])));
  const declared = (xml: readonly string[] | undefined): Set<string> =>
    new Set(
      (xml ?? []).flatMap((d) => [...d.matchAll(/identifier='([^']+)'/g)].map((m) => m[1] ?? '')),
    );

  it('has at least one case file', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  // One run for all files: xmllint-wasm compiles the schema per run, so per-file runs are slow.
  it.skipIf(skipWithoutSpec('xsd'))(
    'builds only items that are valid ASI 3.0.1',
    async () => {
      const all = files.flatMap((f) =>
        f.cases.map((c) => ({ id: `${f.file}#${c.id}`, xml: buildItemXml(c) })),
      );
      // Runs of 150 documents, and an identical document is validated once: one run of thousands
      // of documents is slow (and can run past the timeout) on a busy machine.
      const unique = [...new Set(all.map((x) => x.xml))];
      const verdict = new Map<string, string>();
      for (let i = 0; i < unique.length; i += 150) {
        const run = unique.slice(i, i + 150);
        const results = await validateQtiAll(run);
        results.forEach((r, k) => {
          if (!r.valid) verdict.set(run[k] ?? '', r.errors[0]?.message ?? '');
        });
      }
      const bad = all.flatMap((x) =>
        verdict.has(x.xml) ? [`${x.id}: ${verdict.get(x.xml) ?? ''}`] : [],
      );
      expect(bad).toEqual([]);
    },
    600_000,
  );

  for (const file of files) {
    describe(file.file, () => {
      it('has unique case ids and a subject', () => {
        const ids = file.cases.map((c) => c.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(file.subject.length).toBeGreaterThan(0);
        expect(file.context).toBe('response');
      });

      it('refers to matrix specRefs (anchored refs must exist)', () => {
        const bad = file.cases.flatMap((c) =>
          refsOf(file, c).filter(
            (r) =>
              (r.includes('#') && !specRefs.has(r)) ||
              (/^asi-[\d.]+:/.test(r) && !loadMatrixRowIds().has(r)),
          ),
        );
        expect(bad).toEqual([]);
      });

      it('uses well-formed values and only declared identifiers', () => {
        const problems: string[] = [];
        for (const c of file.cases) {
          const resp = declared(c.responseDeclarations);
          const outc = declared(c.outcomeDeclarations);
          const tmpl = declared(c.templateDeclarations);
          for (const [id, val] of Object.entries(c.responses ?? {})) {
            if (!resp.has(id)) problems.push(`${c.id}: response ${id} not declared`);
            const p = rpValueProblem(val);
            if (p) problems.push(`${c.id}: response ${id}: ${p}`);
          }
          for (const [id, val] of Object.entries(c.templateValues ?? {})) {
            if (!tmpl.has(id)) problems.push(`${c.id}: template value ${id} not declared`);
            const p = rpValueProblem(val);
            if (p) problems.push(`${c.id}: template value ${id}: ${p}`);
          }
          if (Object.keys(c.expected).length === 0) problems.push(`${c.id}: no expected outcomes`);
          for (const [id, val] of Object.entries(c.expected)) {
            if (!outc.has(id)) problems.push(`${c.id}: expected outcome ${id} not declared`);
            const p = rpValueProblem(val);
            if (p) problems.push(`${c.id}: expected ${id}: ${p}`);
          }
          if (c.ambiguity && c.ambiguity.question.length < 10)
            problems.push(`${c.id}: empty ambiguity`);
        }
        expect(problems).toEqual([]);
      });
    });
  }
});

// ADR 0017: the engine is wired here, in packages/conformance; qti-model never imports conformance.
// The adapters use a structural JsonValue type of their own; they are cast to the harness interfaces.
runRpCases(rp.rpEngine as unknown as RpEngine);

// Same for the validation layer (docs/validatieregels.md): replace `null` by the adapter.
runValidationCases(qtiModelValidationEngine);

describe('validation-cases files', () => {
  const files = loadValidationCaseFiles();
  it('have unique ids per file and only known severities', () => {
    for (const f of files) {
      const ids = f.cases.map((c) => c.id);
      expect(new Set(ids).size, f.file).toBe(ids.length);
      for (const c of f.cases)
        for (const e of c.expect) expect(['error', 'warning']).toContain(e.severity);
    }
  });
  it.skipIf(skipWithoutSpec('xsd'))(
    'build items that are valid ASI 3.0.1 (the findings are not XSD findings)',
    async () => {
      const all = files.flatMap((f) =>
        f.cases.map((c) => ({ id: `${f.file}#${c.id}`, xml: buildItemXml({ ...c, id: c.id }) })),
      );
      const results = await validateQtiAll(all.map((x) => x.xml));
      expect(
        results.flatMap((r, i) =>
          r.valid ? [] : [`${all[i]?.id ?? '?'}: ${r.errors[0]?.message ?? ''}`],
        ),
      ).toEqual([]);
    },
    300_000,
  );
});

// Template processing and outcome processing: the same wiring pattern, engines not built yet.
runTemplateCases(rp.templateEngine as unknown as TemplateEngine);
runOutcomeCases(rp.outcomeEngine as unknown as OutcomeEngine);

// Item sessions over several attempts (info§2.2.1, §2.2.2, §2.5): rp.sessionEngine of qti-model.
runSessionCases(rp.sessionEngine as unknown as SessionEngine);

describe('session-cases files', () => {
  const matrixRows = loadMatrix().rows;
  const specRefs = new Set(matrixRows.flatMap((r) => (r.specRef ? [r.specRef] : [])));
  const rowIds = new Set(matrixRows.map((r) => r.id));
  const files = loadSessionCaseFiles();
  it('have unique ids, matrix specRefs, one expectation per attempt and a decision or question', () => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const f of files) {
      if ((f.context as string) !== 'session') problems.push(`${f.file}: context must be session`);
      for (const c of f.cases) {
        if (seen.has(c.id)) problems.push(`${f.file}#${c.id}: duplicate id`);
        seen.add(c.id);
        for (const r of ([] as string[]).concat(c.specRef ?? f.specRef))
          if ((r.includes('#') && !specRefs.has(r)) || (/^asi-[\d.]+:/.test(r) && !rowIds.has(r)))
            problems.push(`${f.file}#${c.id}: unknown ${r}`);
        if (c.expected.attempts.length !== c.attempts.length)
          problems.push(`${f.file}#${c.id}: expected.attempts must match attempts`);
        if (c.ambiguity && c.ambiguity.question.length < 10)
          problems.push(`${f.file}#${c.id}: empty ambiguity`);
      }
    }
    expect(problems).toEqual([]);
  });
  it.skipIf(skipWithoutSpec('xsd'))(
    'build items that are valid ASI 3.0.1',
    async () => {
      const all = files.flatMap((f) =>
        f.cases.map((c) => ({ id: `${f.file}#${c.id}`, xml: buildSessionItemXml(c) })),
      );
      const results = await validateQtiAll(all.map((x) => x.xml));
      expect(
        results.flatMap((r, i) =>
          r.valid ? [] : [`${all[i]?.id ?? '?'}: ${r.errors[0]?.message ?? ''}`],
        ),
      ).toEqual([]);
    },
    300_000,
  );
});

describe('checkTemplateValue', () => {
  const int = (n: number): RpValue => ({ cardinality: 'single', baseType: 'integer', value: n });
  it('checks integer ranges with a step', () => {
    const want: TemplateCheck = { integerRange: { min: 2, max: 20, step: 3 } };
    expect(checkTemplateValue(int(8), want)).toBeNull();
    expect(checkTemplateValue(int(9), want)).toMatch(/not an integer/);
    expect(checkTemplateValue(int(23), want)).toMatch(/not an integer/);
    expect(checkTemplateValue(null, want)).toMatch(/not a single number/);
  });
  it('checks float ranges, oneOf and exact values', () => {
    const f = (n: number): RpValue => ({ cardinality: 'single', baseType: 'float', value: n });
    expect(checkTemplateValue(f(0.5), { floatRange: { min: 0, max: 1 } })).toBeNull();
    expect(checkTemplateValue(int(1), { floatRange: { min: 0, max: 1 } })).toMatch(/not a float/);
    expect(checkTemplateValue(int(2), { oneOf: [int(1), int(2)] })).toBeNull();
    expect(checkTemplateValue(int(3), { oneOf: [int(1), int(2)] })).toMatch(/none of/);
    expect(checkTemplateValue(int(3), int(3))).toBeNull();
    expect(checkTemplateValue(int(4), int(3))).toMatch(/expected/);
    expect(checkTemplateValue(null, null)).toBeNull();
  });
});

describe('template-cases and outcome-cases files', () => {
  const matrixRows = loadMatrix().rows;
  const specRefs = new Set(matrixRows.flatMap((r) => (r.specRef ? [r.specRef] : [])));
  const rowIds = new Set(matrixRows.map((r) => r.id));
  const templateFiles = loadTemplateCaseFiles();
  const outcomeFiles = loadOutcomeCaseFiles();

  for (const [kind, files] of [
    ['template', templateFiles],
    ['outcome', outcomeFiles],
  ] as const) {
    it(`${kind} files: unique ids, matrix specRefs, well-formed values`, () => {
      const problems: string[] = [];
      for (const f of files) {
        const ids = f.cases.map((c) => c.id);
        if (new Set(ids).size !== ids.length) problems.push(`${f.file}: duplicate case ids`);
        if (f.context !== kind) problems.push(`${f.file}: context must be ${kind}`);
        const refList = (c: { specRef?: string | readonly string[] }): string[] =>
          ([] as string[]).concat(c.specRef ?? f.specRef);
        for (const c of f.cases) {
          for (const r of refList(c))
            if ((r.includes('#') && !specRefs.has(r)) || (/^asi-[\d.]+:/.test(r) && !rowIds.has(r)))
              problems.push(`${f.file}#${c.id}: unknown ${r}`);
          if (c.ambiguity && c.ambiguity.question.length < 10)
            problems.push(`${f.file}#${c.id}: empty ambiguity`);
        }
      }
      expect(problems).toEqual([]);
    });
  }

  it('outcome cases: item identifiers in the structure match the items, values are well-formed', () => {
    const problems: string[] = [];
    for (const f of outcomeFiles) {
      for (const c of f.cases) {
        const refs = [
          ...c.testStructure.join('').matchAll(/qti-assessment-item-ref[^>]*identifier='([^']+)'/g),
        ].map((m) => m[1] ?? '');
        const keys = Object.keys(c.items);
        for (const r of refs)
          if (!keys.includes(r)) problems.push(`${f.file}#${c.id}: item-ref ${r} has no item`);
        for (const k of keys)
          if (!refs.includes(k)) problems.push(`${f.file}#${c.id}: item ${k} not referenced`);
        for (const [id, item] of Object.entries(c.items)) {
          for (const [k, v] of [
            ...Object.entries(item.responses ?? {}),
            ...Object.entries(item.outcomes ?? {}),
          ]) {
            const p = rpValueProblem(v);
            if (p) problems.push(`${f.file}#${c.id}: ${id}.${k}: ${p}`);
          }
        }
        for (const [k, v] of Object.entries(c.expected)) {
          const p = rpValueProblem(v);
          if (p) problems.push(`${f.file}#${c.id}: expected ${k}: ${p}`);
        }
        if (Object.keys(c.expected).length === 0) problems.push(`${f.file}#${c.id}: no expected`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('template cases: well-formed expectations, enough runs for random checks', () => {
    const problems: string[] = [];
    for (const f of templateFiles) {
      for (const c of f.cases) {
        const checks = Object.values({
          ...c.expected.templateValues,
          ...c.expected.correctResponses,
          ...c.expected.defaultValues,
        });
        if (checks.length === 0) problems.push(`${f.file}#${c.id}: nothing expected`);
        for (const chk of checks) {
          if (
            chk !== null &&
            !('integerRange' in chk) &&
            !('floatRange' in chk) &&
            !('oneOf' in chk)
          ) {
            const p = rpValueProblem(chk);
            if (p) problems.push(`${f.file}#${c.id}: ${p}`);
          }
        }
        if (c.varies?.length && (c.runs ?? 1) < 30)
          problems.push(`${f.file}#${c.id}: varies needs runs >= 30`);
      }
    }
    expect(problems).toEqual([]);
  });

  it.skipIf(skipWithoutSpec('xsd'))(
    'build documents that are valid ASI 3.0.1',
    async () => {
      const docs = [
        ...templateFiles.flatMap((f) =>
          f.cases.map((c) => ({ id: `${f.file}#${c.id}`, xml: buildTemplateItemXml(c) })),
        ),
        ...outcomeFiles.flatMap((f) =>
          f.cases.flatMap((c) => [
            { id: `${f.file}#${c.id}`, xml: buildTestXml(c) },
            ...Object.entries(buildOutcomeItems(c)).map(([i, it]) => ({
              id: `${f.file}#${c.id}/${i}`,
              xml: it.itemXml,
            })),
          ]),
        ),
      ];
      const results = await validateQtiAll(docs.map((d) => d.xml));
      expect(
        results.flatMap((r, i) =>
          r.valid ? [] : [`${docs[i]?.id ?? '?'}: ${r.errors[0]?.message ?? ''}`],
        ),
      ).toEqual([]);
    },
    300_000,
  );
});
