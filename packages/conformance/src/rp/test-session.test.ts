import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, rp, type XmlElement } from '@qti3-editor/qti-model';
import { EXAMPLES_DIR, REPO_ROOT } from '../paths';
import { skipWithoutSpec, validateQtiAll } from '../index';
import { specTest } from '../spec-test';
import { qtiModelTestSessionEngine } from './test-session-engine';
import {
  buildTestSessionItems,
  buildTestSessionTestXml,
  loadTestSessionCaseFiles,
} from './test-session-load';
import { runTestSessionCases } from './test-session-run';

// ADR 0036 and 0037: skipped items, EXIT_SECTION, the points of a section, simultaneous parts.
runTestSessionCases(qtiModelTestSessionEngine);

describe('test-session-cases files', () => {
  const files = loadTestSessionCaseFiles();
  it('have unique ids, context test-session, one expectation per step and a decision or question', () => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const f of files) {
      if ((f.context as string) !== 'test-session')
        problems.push(`${f.file}: context must be test-session`);
      for (const c of f.cases) {
        if (seen.has(c.id)) problems.push(`${f.file}#${c.id}: duplicate id`);
        seen.add(c.id);
        if (c.expected.steps.length !== c.steps.length)
          problems.push(`${f.file}#${c.id}: expected.steps must match steps`);
        if (c.ambiguity && c.ambiguity.question.length < 10)
          problems.push(`${f.file}#${c.id}: empty ambiguity`);
      }
    }
    expect(problems).toEqual([]);
  });
  it.skipIf(skipWithoutSpec('xsd'))(
    'build tests and items that are valid ASI 3.0.1',
    async () => {
      const all = files.flatMap((f) =>
        f.cases.flatMap((c) => [
          { id: `${f.file}#${c.id}`, xml: buildTestSessionTestXml(c) },
          ...Object.entries(buildTestSessionItems(c)).map(([h, xml]) => ({
            id: `${f.file}#${c.id}/${h}`,
            xml,
          })),
        ]),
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

// ---- the official examples ---------------------------------------------------------------

interface OfficialTest {
  readonly name: string;
  readonly xml: string;
  readonly test: XmlElement;
  readonly items: Record<string, XmlElement>;
}

/** Official test examples whose items are all in the example set (others have missing items). */
function loadOfficialTests(): OfficialTest[] {
  const out: OfficialTest[] = [];
  const list = execSync(`grep -rl "<qti-assessment-test" "${EXAMPLES_DIR}" --include=*.xml`)
    .toString()
    .trim()
    .split('\n')
    .sort();
  for (const file of list) {
    const xml = readFileSync(file, 'utf8');
    const test = parseDocument(xml).root;
    const items: Record<string, XmlElement> = {};
    let missing = 0;
    const walk = (e: XmlElement): void => {
      for (const c of e.children) {
        if (c.kind !== 'element') continue;
        if (c.name === 'qti-assessment-item-ref') {
          const href = c.attributes['href'] ?? '';
          const path = resolve(dirname(file), href);
          try {
            items[href] = parseItem(readFileSync(path, 'utf8')).root;
          } catch {
            missing++; // not there, or not an item (an LTI link, a different format)
          }
        }
        walk(c);
      }
    };
    walk(test);
    if (missing === 0) out.push({ name: relative(EXAMPLES_DIR, file), xml, test, items });
  }
  return out;
}

type Scenario = 'right' | 'wrong' | 'blank';

interface Walked {
  readonly session: rp.TestSession;
  readonly messages: string[];
  /** Sum of the SCORE the items ended with, per presented item. */
  readonly itemScores: number;
}

function walkTest(t: OfficialTest, scenario: Scenario): Walked {
  const session = rp.createTestSession(t.test, { items: t.items, seed: 1 });
  const messages = session.plan.messages.map((m) => m.code);
  const sessions = new Map<string, rp.ItemAttemptSession>();
  for (let guard = 0; session.position && guard < 1000; guard++) {
    const pos = session.position;
    sessions.set(`${pos.item}#${String(pos.occurrence)}`, pos.session);
    const responses =
      scenario === 'right'
        ? { ...pos.session.correctResponses }
        : scenario === 'wrong'
          ? Object.fromEntries(Object.keys(pos.session.correctResponses).map((k) => [k, null]))
          : {};
    messages.push(...session.submit(responses).messages.map((m) => m.code));
    messages.push(...session.next().messages.map((m) => m.code));
  }
  // The SCORE every presented item ended with (also in a simultaneous part, where the item
  // sessions are only processed when the part is submitted).
  let itemScores = 0;
  for (const s of sessions.values()) {
    const v = s.outcomes['SCORE'];
    if (v && v.cardinality === 'single' && typeof v.value === 'number') itemScores += v.value;
  }
  return { session, messages, itemScores };
}

/**
 * Messages the engine rightly reports for defects in the official examples themselves; any
 * other message is a failure.
 */
const KNOWN_DEFECTS: Readonly<Record<string, readonly string[]>> = {
  // items/slider-1.xml uses the template map_response but declares no mapping.
  'qti-examples/QTI3_BPIG_Examples/BPIGtest.xml': ['rp.missing-mapping'],
  // adaptive.xml sets the outcome completion_status, which it does not declare.
  'qti-examples/qtiv3-examples/packaging/test_package_minfiles/example/rtest.xml': [
    'rp.undeclared-variable',
  ],
  // rtest01-set01.xml has <qti-response-processing template=""/>.
  'qti-examples/qtiv3-examples/tests/rtest01.xml': ['rp.template-unavailable'],
};

describe.skipIf(skipWithoutSpec('examples'))(
  'official test examples walked through createTestSession',
  () => {
    const tests = loadOfficialTests();

    it('finds the official tests whose items are present', () => {
      expect(tests.length).toBeGreaterThanOrEqual(12);
      expect(REPO_ROOT.length).toBeGreaterThan(0);
    });

    for (const t of tests) {
      for (const scenario of ['right', 'wrong', 'blank'] as const) {
        specTest(
          ['info§2.8', 'info§2.8.2', 'info§2.9'],
          `${t.name}: answering ${scenario} runs to the end; every selected item is presented or skipped; no engine messages beyond the known defects of the example`,
          () => {
            const { session, messages } = walkTest(t, scenario);
            expect(session.state).toBe('closed');
            expect(session.position).toBeNull();
            const statuses = session.items().map((i) => i.status);
            expect(statuses.filter((s) => s === 'pending')).toEqual([]);
            expect(statuses.length).toBeGreaterThan(0);
            const known = KNOWN_DEFECTS[t.name] ?? [];
            expect(messages.filter((m) => !known.includes(m))).toEqual([]);
          },
        );
      }

      // Where the test sums the SCORE of its items into an outcome, that outcome is the sum of the
      // SCORE the presented items ended with (info§2.11.2.9 qti-test-variables, info§2.9).
      const sums = [
        ...t.xml.matchAll(
          /<qti-set-outcome-value identifier="([A-Za-z0-9_]+)">\s*<qti-sum>\s*<qti-test-variables variable-identifier="SCORE"\s*\/>\s*<\/qti-sum>/g,
        ),
      ].map((m) => m[1] ?? '');
      for (const id of sums) {
        specTest(
          ['info§2.9', 'info§2.11.2.9'],
          `${t.name}: outcome ${id} sums the SCORE of the presented items (right and wrong answers)`,
          () => {
            for (const scenario of ['right', 'wrong'] as const) {
              const w = walkTest(t, scenario);
              const got = w.session.outcomes[id];
              expect(got, `${scenario}: ${id}`).toMatchObject({ cardinality: 'single' });
              expect((got as rp.SingleValue).value, `${scenario}: ${id}`).toBeCloseTo(
                w.itemScores,
                9,
              );
            }
          },
        );
      }
    }
  },
);

it('exposes what the cases need', () => {
  expect(typeof rp.createTestSession).toBe('function');
});
