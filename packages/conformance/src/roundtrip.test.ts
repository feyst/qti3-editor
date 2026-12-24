import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  canonicalForm,
  cp,
  parseDocument,
  parseItem,
  parseStimulus,
  serializeItem,
  serializeStimulus,
  serializeXml,
} from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import {
  canonicalXml,
  mapLimit,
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
  const found = await mapLimit(examples, 6, async (e) => {
    try {
      const problem = await check(e, readExample(e));
      return problem ? `${e.id}: ${problem}` : null;
    } catch (err) {
      return `${e.id} (${kind}): ${err instanceof Error ? err.message : String(err)}`;
    }
  });
  return found.filter((m): m is string => m !== null);
}

/**
 * Writes serializer output for independent validators (the Xerces CI job checks ID/IDREF
 * integrity, which libxml2 does not). Directory: `$QTI_ROUNDTRIP_OUT` when set (CI), else
 * `packages/conformance/out/roundtrip` (gitignored). Subdirectories: `asi/` (items, stimuli, tests,
 * sections; validate with `--schema asi-3.0.1`), `cp/` (manifests valid under CP 3.0.1;
 * `--schema cp-3.0.1`) and `cp-3.0.0/` (manifests that declare CP 3.0.0, not for the 3.0.1 job).
 * File names are the example's relative path with `/` replaced by `__`.
 */
function writeOutputs(
  sub: 'asi' | 'cp' | 'cp-3.0.0',
  examples: readonly Example[],
  outputs: readonly string[],
): void {
  const root =
    process.env['QTI_ROUNDTRIP_OUT'] ?? join(REPO_ROOT, 'packages/conformance/out/roundtrip');
  const dir = join(root, sub);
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
        writeOutputs('asi', list, outputs);
        const results = await validateQtiAll(outputs, { version: '3.0.1' });
        const bad = results.flatMap((r, i) =>
          r.valid ? [] : [`${list[i]?.id ?? '?'}: ${r.errors[0]?.message ?? ''}`],
        );
        expect(bad).toEqual([]);
      },
      600_000,
    );
  }

  // Tests, sections and manifests have no typed entry point yet: the generic tree must keep them.
  for (const [kind, ref] of [
    ['test', 'info§4.4#Root_AssessmentTest'],
    ['section', 'info§4.2#Root_AssessmentSection'],
    ['manifest', 'impl§6.2'],
  ] as const) {
    specTest(
      ref,
      `${kind}: generic parse then serialize is semantically equal to the source and valid`,
      async () => {
        const list = selectExamples({ kind, valid: true });
        const outputs = list.map((e) => serializeXml(parseDocument(readExample(e))));
        const bad: string[] = [];
        const same = await mapLimit(list, 6, async (e, i) => {
          const [a, b] = await Promise.all([
            canonicalXml(outputs[i] ?? ''),
            canonicalXml(readExample(e)),
          ]);
          return a === b;
        });
        list.forEach((e, i) => {
          if (!same[i]) bad.push(`${e.id}: differs`);
        });
        const results = await Promise.all(
          list.map((e, i) =>
            validateQtiAll([outputs[i] ?? ''], { version: versionFor(e) }).then((r) => r[0]),
          ),
        );
        results.forEach((r, i) => {
          if (!r?.valid) bad.push(`${list[i]?.id ?? '?'}: ${r?.errors[0]?.message ?? 'no result'}`);
        });
        if (kind === 'manifest') {
          const is301 = list.flatMap((e, i) => (versionFor(e) === '3.0.1' ? [i] : []));
          writeOutputs(
            'cp',
            is301.map((i) => list[i] as Example),
            is301.map((i) => outputs[i] ?? ''),
          );
          const old = list.flatMap((e, i) => (versionFor(e) === '3.0.1' ? [] : [i]));
          writeOutputs(
            'cp-3.0.0',
            old.map((i) => list[i] as Example),
            old.map((i) => outputs[i] ?? ''),
          );
        } else {
          // The Xerces job validates asi/ against 3.0.1: so must libxml2 first.
          const r301 = await validateQtiAll(outputs, { version: '3.0.1' });
          r301.forEach((r, i) => {
            if (!r.valid)
              bad.push(
                `${list[i]?.id ?? '?'}: not valid against 3.0.1: ${r.errors[0]?.message ?? ''}`,
              );
          });
          writeOutputs('asi', list, outputs);
        }
        expect(bad).toEqual([]);
      },
      600_000,
    );
  }

  specTest(
    ['impl§6.2', 'info§2.1'],
    'every official manifest, upgraded to CP 3.0.1 (ADR 0006), is valid and is written to cp/',
    async () => {
      const list = selectExamples({ kind: 'manifest' });
      expect(list.length).toBeGreaterThan(0);
      const outputs = list.map((e) => {
        const doc = cp.parseManifest(readExample(e));
        const upgraded = cp.writeManifest(doc).xml;
        // upgradeManifest works on a copy and the written form is that upgrade.
        expect(serializeXml(cp.upgradeManifest(doc).document)).toBe(upgraded);
        return upgraded;
      });
      const results = await validateQtiAll(outputs, { version: '3.0.1' });
      const bad = results.flatMap((r, i) =>
        r.valid ? [] : [`${list[i]?.id ?? '?'}: ${r.errors[0]?.message ?? ''}`],
      );
      expect(bad).toEqual([]);
      writeOutputs('cp', list, outputs);
    },
    600_000,
  );

  // Every ASI document, the known-invalid ones too: the model neither repairs nor loses anything.
  const asiKinds = ['item', 'stimulus', 'test', 'section'] as const;
  const written = (e: Example, asiVersion: 'preserve' | '3.0.1'): string => {
    const xml = readExample(e);
    if (e.kind === 'item' || e.kind === 'stimulus') return serializers[e.kind](xml, asiVersion);
    return serializeXml(parseDocument(xml));
  };

  specTest(
    ['info§4.1#Root_AssessmentItem', 'info§4.4#Root_AssessmentTest'],
    'every official ASI document: the output means the same to the model, and writing it again changes nothing',
    () => {
      const list = selectExamples({ kind: asiKinds });
      expect(list.filter((e) => e.kind === 'item').length).toBeGreaterThanOrEqual(300);
      expect(list.filter((e) => e.kind === 'stimulus').length).toBeGreaterThanOrEqual(2);
      const bad = list.flatMap((e) => {
        const source = readExample(e);
        const out = written(e, 'preserve');
        const options = { ignoreInsignificantWhitespace: true };
        const pretty = serializeXml(parseDocument(source), { pretty: true });
        const problems = [
          canonicalForm(parseDocument(out)) === canonicalForm(parseDocument(source))
            ? ''
            : 'differs for the model',
          serializeXml(parseDocument(out)) === out ? '' : 'the output is not a fixed point',
          canonicalForm(parseDocument(pretty), options) ===
          canonicalForm(parseDocument(source), options)
            ? ''
            : 'pretty printing changes the meaning',
          serializeXml(parseDocument(pretty), { pretty: true }) === pretty
            ? ''
            : 'pretty printing is not idempotent',
        ].filter(Boolean);
        return problems.map((p) => `${e.id}: ${p}`);
      });
      expect(bad).toEqual([]);
    },
    600_000,
  );

  specTest(
    'info§4.1#Root_AssessmentItem',
    'pretty-printed output stays valid (every fifth valid official example)',
    async () => {
      const sample = selectExamples({ kind: asiKinds, valid: true }).filter((_, i) => i % 5 === 0);
      const results = await Promise.all(
        sample.map((e) =>
          validateQtiAll([serializeXml(parseDocument(readExample(e)), { pretty: true })], {
            version: versionFor(e),
          }).then((r) => r[0]),
        ),
      );
      expect(sample.length).toBeGreaterThan(0);
      expect(sample.filter((_, i) => !results[i]?.valid).map((e) => e.id)).toEqual([]);
    },
    600_000,
  );

  // The one list of examples that are invalid themselves is KNOWN_INVALID (corpus.ts).
  specTest(
    'info§4.1#Root_AssessmentItem',
    'a known-invalid example is, after a round trip, invalid with the same errors',
    async () => {
      const list = selectExamples({ kind: asiKinds, valid: false });
      expect(list.length).toBeGreaterThan(0);
      for (const e of list) {
        const options = { version: e.knownInvalid?.version ?? versionFor(e) };
        const [source, out] = await validateQtiAll(
          [readExample(e), written(e, 'preserve')],
          options,
        );
        // Line numbers differ (the serializer reflows the text); the messages do not.
        const messages = (r: typeof source): string[] =>
          (r?.errors ?? []).map((x) => x.message.replace(/doc\d+\.xml(:\d+)?/g, 'doc.xml'));
        expect(source?.valid, e.id).toBe(false);
        expect(messages(out), e.id).toEqual(messages(source));
      }
    },
    600_000,
  );
});
