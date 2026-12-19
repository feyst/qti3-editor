import { execFile, execSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect } from 'vitest';
import {
  parseDocument,
  parseItem,
  QTI_ASI_NAMESPACE,
  rp,
  serializeXml,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { EXAMPLES_DIR, REPO_ROOT } from '../paths';
import { listExamples } from '../corpus';
import { skipWithoutSpec, validateQtiAll } from '../index';
import { specTest } from '../spec-test';

// The copy of a test for the player (ADR 0052, aanvulling toets-preview; `rp.resolvedTestForPlayer`): the
// copy is a test the player reads, so it has to be valid ASI 3.0.1 for both validators (libxml2 and
// Xerces, which also checks ID/IDREF), not only serialisable. Official test examples and a few seeds,
// plus synthetic tests for the cases that change the structure (selection, shuffle, dissolved
// sections, a further occurrence with a new identifier).

interface Case {
  readonly name: string;
  readonly xml: string;
}

const SEEDS = [1, 7, 42];

/** Official tests (not known to be invalid themselves) whose items are all in the example set. */
function officialCases(): Case[] {
  const invalid = new Set(
    listExamples()
      .filter((e) => e.knownInvalid !== null)
      .map((e) => e.absPath),
  );
  const out: Case[] = [];
  const list = execSync(`grep -rl "<qti-assessment-test" "${EXAMPLES_DIR}" --include=*.xml`)
    .toString()
    .trim()
    .split('\n')
    .sort();
  for (const file of list) {
    if (invalid.has(file)) continue;
    const test = parseDocument(readFileSync(file, 'utf8')).root;
    const items: Record<string, XmlElement> = {};
    let missing = 0;
    const walk = (e: XmlElement): void => {
      for (const c of e.children) {
        if (c.kind !== 'element') continue;
        if (c.name === 'qti-assessment-item-ref') {
          const href = c.attributes['href'] ?? '';
          try {
            items[href] = parseItem(readFileSync(resolve(dirname(file), href), 'utf8')).root;
          } catch {
            missing++;
          }
        }
        walk(c);
      }
    };
    walk(test);
    if (missing > 0) continue;
    for (const seed of SEEDS) {
      const copy = rp.resolvedTestForPlayer(rp.createTestSession(test, { items, seed }));
      out.push({
        name: `${relative(EXAMPLES_DIR, file)} (seed ${String(seed)})`,
        xml: serializeXml(copy.doc),
      });
    }
  }
  return out;
}

const NS = QTI_ASI_NAMESPACE;
const itemXml = (n: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="${n}" title="${n}" adaptive="false" time-dependent="false"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/><qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="${rp.rpTemplateUri('match_correct')}"/></qti-assessment-item>`;
const NAMES = ['a', 'b', 'c', 'd', 'e', 'f'];
const items = Object.fromEntries(NAMES.map((n) => [`items/${n}.xml`, parseItem(itemXml(n)).root]));
const ref = (n: string, attrs = ''): string =>
  `<qti-assessment-item-ref identifier="${n}" href="items/${n}.xml" ${attrs}/>`;
const testOf = (parts: string): XmlElement =>
  parseDocument(
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t"><qti-outcome-declaration identifier="TOTAL" cardinality="single" base-type="float"/>${parts}<qti-outcome-processing><qti-set-outcome-value identifier="TOTAL"><qti-sum><qti-test-variables variable-identifier="SCORE"/></qti-sum></qti-set-outcome-value></qti-outcome-processing></qti-assessment-test>`,
  ).root;
const part = (inner: string): string =>
  `<qti-test-part identifier="P" navigation-mode="nonlinear" submission-mode="individual">${inner}</qti-test-part>`;
const sec = (id: string, inner: string, attrs = 'visible="true"'): string =>
  `<qti-assessment-section identifier="${id}" title="${id}" ${attrs}>${inner}</qti-assessment-section>`;

const SYNTHETIC: ReadonlyArray<{ name: string; test: XmlElement }> = [
  {
    name: 'selection and a shuffle with a required and a fixed item',
    test: testOf(
      part(
        sec(
          'S1',
          `<qti-selection select="3"/><qti-ordering shuffle="true"/>${ref('a', 'required="true"')}${ref('b')}${ref('c')}${ref('d')}${ref('e', 'fixed="true"')}`,
        ),
      ),
    ),
  },
  {
    name: 'with-replacement: a further occurrence gets a new identifier',
    test: testOf(
      part(sec('S', `<qti-selection select="5" with-replacement="true"/>${ref('a')}${ref('b')}`)),
    ),
  },
  {
    name: 'a hidden section dissolved by the shuffle',
    test: testOf(
      part(
        sec(
          'S',
          `<qti-ordering shuffle="true"/>${ref('a')}${ref('b')}${sec('Inv', ref('c') + ref('d'), 'visible="false" keep-together="false"')}${ref('f')}`,
        ),
      ),
    ),
  },
];

function syntheticCases(): Case[] {
  return SYNTHETIC.flatMap((s) =>
    SEEDS.map((seed) => ({
      name: `${s.name} (seed ${String(seed)})`,
      xml: serializeXml(
        rp.resolvedTestForPlayer(rp.createTestSession(s.test, { items, seed })).doc,
      ),
    })),
  );
}

describe.skipIf(skipWithoutSpec('xsd') || skipWithoutSpec('examples'))(
  'resolvedTestForPlayer is valid QTI 3',
  () => {
    const cases = [...officialCases(), ...syntheticCases()];

    specTest(
      ['info§4.4#Root_AssessmentTest', 'info§5.129', 'info§5.98'],
      'there are official tests and synthetic tests to check, with three seeds each',
      () => {
        expect(cases.length).toBeGreaterThanOrEqual(SEEDS.length * (12 + SYNTHETIC.length));
      },
    );

    specTest(
      ['info§4.4#Root_AssessmentTest', 'info§5.129', 'info§5.98'],
      'every copy is valid against ASI 3.0.1 (libxml2)',
      async () => {
        const results = await validateQtiAll(
          cases.map((c) => c.xml),
          { version: '3.0.1' },
        );
        expect(
          results.flatMap((r, i) =>
            r.valid ? [] : [`${cases[i]?.name ?? '?'}: ${r.errors[0]?.message.trim() ?? ''}`],
          ),
        ).toEqual([]);
      },
      300_000,
    );

    const hasJava = spawnSync('java', ['-version']).error === undefined;
    (hasJava ? specTest : specTest.skip)(
      ['info§4.4#Root_AssessmentTest', 'info§5.129', 'info§5.98'],
      'every copy is valid against ASI 3.0.1 (Xerces, which also checks ID/IDREF)',
      async () => {
        const dir = mkdtempSync(join(tmpdir(), 'qti-player-copy-'));
        try {
          mkdirSync(dir, { recursive: true });
          for (const [i, c] of cases.entries()) writeFileSync(join(dir, `${String(i)}.xml`), c.xml);
          const out = await new Promise<string>((done) => {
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
                done(stdout);
              },
            );
          });
          const results = JSON.parse(out) as Array<{
            file: string;
            valid: boolean | null;
            errors?: Array<{ message: string }>;
          }>;
          expect(results).toHaveLength(cases.length);
          const bad = results
            .filter((r) => r.valid !== true)
            .map((r) => {
              const index = Number(/(\d+)\.xml$/.exec(r.file)?.[1]);
              return `${cases[index]?.name ?? r.file}: ${r.errors?.[0]?.message ?? 'not validated'}`;
            });
          expect(bad).toEqual([]);
        } finally {
          rmSync(dir, { recursive: true, force: true });
        }
      },
      300_000,
    );
  },
);
