import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../paths';
import { specTest } from '../spec-test';
import { formatRpValue, rpValueEquals } from './compare';
import { buildOutcomeItems, buildTemplateItemXml, buildTestXml } from './extra-build';
import type {
  OutcomeCase,
  OutcomeCaseFile,
  OutcomeEngine,
  TemplateCase,
  TemplateCaseFile,
  TemplateCheck,
  TemplateEngine,
} from './extra-types';
import type { RpValue } from './types';

export const TEMPLATE_CASES_DIR = join(REPO_ROOT, 'packages/conformance/template-cases');
export const OUTCOME_CASES_DIR = join(REPO_ROOT, 'packages/conformance/outcome-cases');

function loadDir<T extends { cases: readonly unknown[] }>(dir: string): (T & { file: string })[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({ ...(JSON.parse(readFileSync(join(dir, file), 'utf8')) as T), file }));
}

export const loadTemplateCaseFiles = (dir = TEMPLATE_CASES_DIR) => loadDir<TemplateCaseFile>(dir);
export const loadOutcomeCaseFiles = (dir = OUTCOME_CASES_DIR) => loadDir<OutcomeCaseFile>(dir);

const refs = (
  file: { specRef: string | readonly string[] },
  c: { specRef?: string | readonly string[] },
): string[] => ([] as string[]).concat(c.specRef ?? file.specRef);

const skipReason = (c: {
  skip?: string;
  ambiguity?: { question: string; decision?: string };
}): string | null =>
  c.skip ??
  (c.ambiguity && !c.ambiguity.decision ? `open question: ${c.ambiguity.question}` : null);

type RangeCheck = Exclude<TemplateCheck, RpValue>;
const isRangeCheck = (c: TemplateCheck): c is RangeCheck => c !== null && !('cardinality' in c);

/** Returns a description of what is wrong with `got`, or null when it satisfies `want`. */
export function checkTemplateValue(
  got: RpValue,
  want: TemplateCheck,
  epsilon?: number,
): string | null {
  if (isRangeCheck(want)) {
    if ('oneOf' in want) {
      return want.oneOf.some((w) => rpValueEquals(got, w, epsilon))
        ? null
        : `${formatRpValue(got)} is none of ${want.oneOf.map(formatRpValue).join(', ')}`;
    }
    if (got === null || got.cardinality !== 'single' || typeof got.value !== 'number') {
      return `${formatRpValue(got)} is not a single number`;
    }
    if ('integerRange' in want) {
      const { min, max, step = 1 } = want.integerRange;
      const v = got.value;
      return got.baseType === 'integer' &&
        Number.isInteger(v) &&
        v >= min &&
        v <= max &&
        (v - min) % step === 0
        ? null
        : `${String(v)} (${got.baseType}) is not an integer in [${String(min)}, ${String(max)}] step ${String(step)}`;
    }
    const { min, max } = want.floatRange;
    return got.baseType === 'float' && got.value >= min && got.value <= max
      ? null
      : `${String(got.value)} (${got.baseType}) is not a float in [${String(min)}, ${String(max)}]`;
  }
  return rpValueEquals(got, want, epsilon)
    ? null
    : `expected ${formatRpValue(want)}, got ${formatRpValue(got)}`;
}

function templateTest(engine: TemplateEngine, c: TemplateCase): () => Promise<void> {
  return async () => {
    const itemXml = buildTemplateItemXml(c);
    const runs = c.runs ?? 1;
    const seen = new Map<string, Set<string>>();
    for (let seed = 1; seed <= runs; seed++) {
      const result = await engine.runTemplateProcessing({ itemXml, seed });
      const groups = [
        ['templateValues', result.templateValues],
        ['correctResponses', result.correctResponses],
        ['defaultValues', result.defaultValues],
      ] as const;
      for (const [group, actual] of groups) {
        for (const [id, want] of Object.entries(c.expected[group] ?? {})) {
          const got = actual[id] ?? null;
          const problem = checkTemplateValue(got, want, c.epsilon);
          expect(problem, `${group} ${id} (seed ${String(seed)})`).toBeNull();
          if (group === 'templateValues') {
            const set = seen.get(id) ?? new Set<string>();
            set.add(formatRpValue(got));
            seen.set(id, set);
          }
        }
      }
      if (seed === 1 && runs > 1) {
        const again = await engine.runTemplateProcessing({ itemXml, seed });
        expect(again, 'same seed must give the same result').toEqual(result);
      }
    }
    for (const id of c.varies ?? []) {
      expect(seen.get(id)?.size ?? 0, `${id} must vary over ${String(runs)} seeds`).toBeGreaterThan(
        1,
      );
    }
  };
}

/**
 * One spec-bound test per template-processing case. `null` registers one skipped test with the
 * reason. Cases with an open question or `skip` are skipped with the reason in their name.
 */
export function runTemplateCases(engine: TemplateEngine | null): void {
  describe(`template processing cases (${engine?.name ?? 'no engine'})`, () => {
    if (!engine) {
      it.skip('no template-processing engine wired yet: call runTemplateCases(engine)', () => {
        /* waiting for the engine */
      });
      return;
    }
    for (const file of loadTemplateCaseFiles()) {
      describe(file.subject, () => {
        for (const c of file.cases) {
          const name = `${c.id}: ${c.title}`;
          const skip = skipReason(c);
          if (skip) specTest.skip(refs(file, c), `${name} (skipped: ${skip})`, () => undefined);
          else specTest(refs(file, c), name, templateTest(engine, c));
        }
      });
    }
  });
}

function outcomeTest(engine: OutcomeEngine, c: OutcomeCase): () => Promise<void> {
  return async () => {
    const result = await engine.runOutcomeProcessing({
      testXml: buildTestXml(c),
      items: buildOutcomeItems(c),
      seed: 1,
    });
    for (const [id, want] of Object.entries(c.expected)) {
      const got = result.outcomes[id] ?? null;
      expect(
        rpValueEquals(got, want, c.epsilon),
        `outcome ${id}: expected ${formatRpValue(want)}, got ${formatRpValue(got)}`,
      ).toBe(true);
    }
  };
}

/** One spec-bound test per outcome-processing case; `null` registers one skipped test. */
export function runOutcomeCases(engine: OutcomeEngine | null): void {
  describe(`outcome processing cases (${engine?.name ?? 'no engine'})`, () => {
    if (!engine) {
      it.skip('no outcome-processing engine wired yet: call runOutcomeCases(engine)', () => {
        /* waiting for the engine */
      });
      return;
    }
    for (const file of loadOutcomeCaseFiles()) {
      describe(file.subject, () => {
        for (const c of file.cases) {
          const name = `${c.id}: ${c.title}`;
          const skip = skipReason(c);
          if (skip) specTest.skip(refs(file, c), `${name} (skipped: ${skip})`, () => undefined);
          else specTest(refs(file, c), name, outcomeTest(engine, c));
        }
      });
    }
  });
}
