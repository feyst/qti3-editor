import { execFile, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ELEMENTS, parseDocument, serializeXml } from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import { loadFactor } from '../../qti-model/test/helpers/load-factor';
import {
  canonicalXml,
  mapLimit,
  REPO_ROOT,
  skipWithoutSpec,
  specTest,
  validateQtiAll,
} from './index';
import { buildSyntheticCorpus, OVERRIDES } from './synthetic';

// Layer 2 of 06-teststrategie, from the other side: instead of the official examples, one minimal
// valid document is built from the XSD tables for every element of the schema (synthetic.ts).
// The documents must be valid in both XSD validators and must survive parse -> serialize
// unchanged. A gap in the generator (an element it cannot build) fails the test: the corpus
// must stay complete when the schema grows.

/** Documents per xmllint/canonicalisation run: the machine may be loaded (ADR load-factor). */
const BATCH = 25;
const factor = loadFactor();
/** Budget for one batch of documents, scaled with how slow the machine is right now. */
const batchTimeout = Math.ceil(60_000 * factor);

const corpus = buildSyntheticCorpus();
const documents = corpus.documents;

function batches<T>(list: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let at = 0; at < list.length; at += BATCH) out.push(list.slice(at, at + BATCH));
  return out;
}

describe.skipIf(skipWithoutSpec('xsd'))(
  'synthetic corpus: a minimal valid document per element',
  () => {
    specTest(
      [
        'info§4.1#Root_AssessmentItem',
        'info§4.2#Root_AssessmentSection',
        'info§4.3#Root_AssessmentStimulus',
        'info§4.4#Root_AssessmentTest',
      ],
      'the generator builds a document for every element of the schema (no gaps)',
      () => {
        expect(corpus.unbuilt).toEqual([]);
        expect(documents.length).toBeGreaterThan(250);
        for (const [key, override] of Object.entries(OVERRIDES)) {
          expect(override.specRef, `override ${key} needs a spec paragraph`).toMatch(/§|xsd/i);
        }
      },
    );

    specTest(
      [
        'info§4.1#Root_AssessmentItem',
        'info§4.2#Root_AssessmentSection',
        'info§4.3#Root_AssessmentStimulus',
        'info§4.4#Root_AssessmentTest',
      ],
      'an element name with several XSD types gets a document for each type',
      () => {
        const multi = Object.entries(
          ELEMENTS as Record<string, { types: readonly string[] }>,
        ).filter(([, e]) => e.types.length > 1);
        expect(multi.length).toBeGreaterThan(0);
        for (const [name, e] of multi) {
          const mine = documents.filter((d) => d.element === name);
          // The one document per name plus one for each other type.
          expect(mine, name).toHaveLength(e.types.length);
          expect(
            new Set(mine.map((d) => d.path.join('/'))).size,
            `${name}: distinct contexts`,
          ).toBe(e.types.length);
          expect(mine.filter((d) => d.type !== undefined).length, name).toBe(e.types.length - 1);
        }
      },
    );

    specTest(
      [
        'info§4.1#Root_AssessmentItem',
        'info§4.2#Root_AssessmentSection',
        'info§4.3#Root_AssessmentStimulus',
        'info§4.4#Root_AssessmentTest',
      ],
      'every synthetic document is valid against ASI 3.0.1 (libxml2)',
      async () => {
        const bad: string[] = [];
        for (const batch of batches(documents)) {
          const results = await validateQtiAll(
            batch.map((d) => d.xml),
            { version: '3.0.1' },
          );
          results.forEach((r, i) => {
            if (!r.valid)
              bad.push(`${batch[i]?.element ?? '?'}: ${r.errors[0]?.message.trim() ?? ''}`);
          });
        }
        expect(bad).toEqual([]);
      },
      batchTimeout * batches(documents).length,
    );

    const hasJava = spawnSync('java', ['-version']).error === undefined;
    (hasJava ? specTest : specTest.skip)(
      [
        'info§4.1#Root_AssessmentItem',
        'info§4.2#Root_AssessmentSection',
        'info§4.3#Root_AssessmentStimulus',
        'info§4.4#Root_AssessmentTest',
      ],
      'every synthetic document is valid against ASI 3.0.1 (Xerces, which also checks ID/IDREF)',
      async () => {
        const dir = mkdtempSync(join(tmpdir(), 'qti-synthetic-'));
        try {
          mkdirSync(dir, { recursive: true });
          for (const [i, d] of documents.entries())
            writeFileSync(join(dir, `${String(i)}.xml`), d.xml);
          const out = await new Promise<string>((resolve) => {
            execFile(
              'node',
              [
                join(REPO_ROOT, 'spec/tools/validate-xerces.mjs'),
                '--schema',
                'asi-3.0.1',
                '--json',
                dir,
              ],
              { maxBuffer: 64 * 1024 * 1024 },
              (_e, stdout) => {
                resolve(stdout);
              },
            );
          });
          const results = JSON.parse(out) as Array<{
            file: string;
            valid: boolean | null;
            errors?: Array<{ message: string }>;
          }>;
          expect(results).toHaveLength(documents.length);
          const bad = results
            .filter((r) => r.valid !== true)
            .map((r) => {
              const index = Number(/(\d+)\.xml$/.exec(r.file)?.[1]);
              return `${documents[index]?.element ?? r.file}: ${r.errors?.[0]?.message ?? 'not validated'}`;
            });
          expect(bad).toEqual([]);
        } finally {
          rmSync(dir, { recursive: true, force: true });
        }
      },
      Math.ceil(300_000 * factor),
    );

    specTest(
      [
        'info§4.1#Root_AssessmentItem',
        'info§4.2#Root_AssessmentSection',
        'info§4.3#Root_AssessmentStimulus',
        'info§4.4#Root_AssessmentTest',
      ],
      'parse then serialize leaves every synthetic document semantically unchanged',
      async () => {
        const bad: string[] = [];
        for (const batch of batches(documents)) {
          const found = await mapLimit(batch, 4, async (d) => {
            const out = serializeXml(parseDocument(d.xml));
            return (await canonicalXml(out)) === (await canonicalXml(d.xml)) ? null : d.element;
          });
          bad.push(...found.filter((e): e is string => e !== null));
        }
        expect(bad).toEqual([]);
      },
      batchTimeout * batches(documents).length,
    );
  },
);
