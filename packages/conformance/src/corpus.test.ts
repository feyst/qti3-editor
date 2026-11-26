import { describe, expect, it } from 'vitest';
import {
  KNOWN_INVALID,
  formatValidationReport,
  listExamples,
  readExample,
  selectExamples,
  skipWithoutSpec,
  validateQti,
  versionFor,
  type Example,
  type ExampleKind,
} from './index';

const LONG = 600_000;

async function validateExamples(examples: readonly Example[]): Promise<string[]> {
  const results = await Promise.all(
    examples.map(async (e) => {
      const xml = readExample(e);
      return { e, xml, result: await validateQti(xml, { version: versionFor(e) }) };
    }),
  );
  return results
    .filter(({ result }) => !result.valid)
    .map(({ e, xml, result }) => `${e.id}\n${formatValidationReport(xml, result, 3)}`);
}

describe.skipIf(skipWithoutSpec('examples'))('official example corpus', () => {
  it('classifies the examples by root element', () => {
    const count = (kind: ExampleKind): number => selectExamples({ kind }).length;
    expect(count('item')).toBeGreaterThan(300);
    expect(count('test')).toBeGreaterThan(20);
    expect(count('stimulus')).toBeGreaterThanOrEqual(1);
    expect(count('manifest')).toBeGreaterThan(20);
    expect(
      selectExamples({ kind: 'item' }).every((e) => e.rootElement === 'qti-assessment-item'),
    ).toBe(true);
  });

  it('lists only examples that exist as known-invalid', () => {
    const ids = new Set(listExamples().map((e) => e.id));
    expect(Object.keys(KNOWN_INVALID).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('gives every known-invalid example a reason and a source', () => {
    for (const [id, k] of Object.entries(KNOWN_INVALID)) {
      expect(k.reason.length, id).toBeGreaterThan(10);
      expect(k.source.length, id).toBeGreaterThan(5);
    }
  });

  describe.skipIf(skipWithoutSpec('xsd'))('XSD validity', () => {
    // The corpus is the reference for "what valid QTI 3 looks like": all of it must validate,
    // except the examples on the known-invalid list.
    const kinds: ExampleKind[] = ['item', 'stimulus', 'test', 'section', 'manifest', 'other'];
    for (const kind of kinds) {
      it(
        `every valid ${kind} example validates against its declared schema`,
        async () => {
          const examples = selectExamples({ kind, valid: true });
          const failures = await validateExamples(examples);
          expect(
            failures,
            `${String(failures.length)} of ${String(examples.length)} failed`,
          ).toEqual([]);
        },
        LONG,
      );
    }

    it(
      'every known-invalid example is still invalid (no stale entries)',
      async () => {
        const stale: string[] = [];
        for (const e of listExamples().filter((x) => x.knownInvalid)) {
          const version = e.knownInvalid?.version ?? versionFor(e);
          const result = await validateQti(readExample(e), { version });
          if (result.valid) stale.push(e.id);
        }
        expect(stale).toEqual([]);
      },
      LONG,
    );
  });
});
