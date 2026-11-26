import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseItem, parseStimulus, serializeItem, serializeStimulus } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  canonicalXml,
  REPO_ROOT,
  readExample,
  selectExamples,
  skipWithoutSpec,
  specTest,
  validateQtiAll,
  versionFor,
  type Example,
} from './index';

// Layer 2 of 06-teststrategie: parse -> serialize -> compare semantically, plus XSD validity of
// everything the serializer produces. The comparison uses libxml2's C14N, independent of the
// model's own canonicalisation (packages/qti-model/test has the model's view of the same).

type Roundtrip = (xml: string, asiVersion: 'preserve' | '3.0.1') => string;

const serializers: Readonly<Record<'item' | 'stimulus', Roundtrip>> = {
  item: (xml, asiVersion) => serializeItem(parseItem(xml), { asiVersion }),
  stimulus: (xml, asiVersion) => serializeStimulus(parseStimulus(xml), { asiVersion }),
};

const refs = {
  item: 'info§4.1#Root_AssessmentItem',
  stimulus: 'info§4.3#Root_AssessmentStimulus',
} as const;

async function failures(
  examples: readonly Example[],
  kind: 'item' | 'stimulus',
  check: (e: Example, source: string) => Promise<string | null>,
): Promise<string[]> {
  const out: string[] = [];
  for (const e of examples) {
    try {
      const problem = await check(e, readExample(e));
      if (problem) out.push(`${e.id}: ${problem}`);
    } catch (err) {
      out.push(`${e.id} (${kind}): ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return out;
}

/**
 * Writes the serializer output to packages/conformance/out/roundtrip/ (gitignored) so that
 * independent validators can be run over it, e.g. the Xerces one for ID/IDREF integrity:
 * `node spec/tools/validate-xerces.mjs --schema asi-3.0.1 packages/conformance/out/roundtrip`.
 */
function writeOutputs(examples: readonly Example[], outputs: readonly string[]): void {
  const dir = join(REPO_ROOT, 'packages/conformance/out/roundtrip');
  mkdirSync(dir, { recursive: true });
  examples.forEach((e, i) => {
    writeFileSync(join(dir, e.id.replaceAll('/', '__')), outputs[i] ?? '');
  });
}

describe.skipIf(skipWithoutSpec('examples'))('round-trip of the official examples', () => {
  for (const kind of ['item', 'stimulus'] as const) {
    const examples = (): Example[] => selectExamples({ kind, valid: true });

    specTest(
      refs[kind],
      `${kind}: parse then serialize (original schema version) is semantically equal to the source`,
      async () => {
        const bad = await failures(examples(), kind, async (_e, xml) => {
          const out = serializers[kind](xml, 'preserve');
          return (await canonicalXml(out)) === (await canonicalXml(xml)) ? null : 'differs';
        });
        expect(bad).toEqual([]);
      },
      600_000,
    );

    specTest(
      refs[kind],
      `${kind}: the output of serialize is valid against the schema the source declared`,
      async () => {
        const list = examples();
        const outputs = list.map((e) => serializers[kind](readExample(e), 'preserve'));
        const results = await Promise.all(
          outputs.map((xml, i) => {
            const e = list[i] as Example;
            return validateQtiAll([xml], { version: versionFor(e) }).then((r) => r[0]);
          }),
        );
        const bad = results.flatMap((r, i) =>
          r?.valid ? [] : [`${list[i]?.id ?? '?'}: ${r?.errors[0]?.message ?? 'no result'}`],
        );
        expect(bad).toEqual([]);
      },
      600_000,
    );

    specTest(
      refs[kind],
      `${kind}: the default output (ASI 3.0.1, ADR 0006) is valid against ASI 3.0.1`,
      async () => {
        const list = examples();
        const outputs = list.map((e) => serializers[kind](readExample(e), '3.0.1'));
        writeOutputs(list, outputs);
        const results = await validateQtiAll(outputs, { version: '3.0.1' });
        const bad = results.flatMap((r, i) =>
          r.valid ? [] : [`${list[i]?.id ?? '?'}: ${r.errors[0]?.message ?? ''}`],
        );
        expect(bad).toEqual([]);
      },
      600_000,
    );
  }

  it('leaves the known-invalid items equally invalid after a round trip', async () => {
    const list = selectExamples({ kind: 'item', valid: false });
    const outputs = list.map((e) => serializers.item(readExample(e), 'preserve'));
    const results = await validateQtiAll(outputs, { version: '3.0.0' });
    expect(results.flatMap((r, i) => (r.valid ? [list[i]?.id] : []))).toEqual([]);
  });
});
