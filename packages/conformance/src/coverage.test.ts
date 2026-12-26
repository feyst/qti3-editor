import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  computeCoverage,
  danglingManualTests,
  discoverSpecTests,
  specAnchorExists,
  loadMatrix,
  renderReport,
  thresholdViolations,
  thresholdsFromEnv,
  writeReport,
  renderImportSection,
  ROUND_TRIP_TEST,
  roundTripTestId,
  type Matrix,
  type MatrixRow,
  type SpecTestRef,
} from './index';
import { ROUND_TRIP_VIAS, attributeRoundTripCases } from './attribute-roundtrip';
import { REPO_ROOT } from './paths';
import {
  checkRefs,
  collectTests,
  isAboutQti,
  specDocsAvailable,
  testKey,
  type FoundTest,
} from './spec-refs';

// The coverage test itself (bottom) reads the real matrix. The unit tests above it use a small
// synthetic matrix so the counting rules are pinned down independently of the matrix content.

const row = (r: Partial<MatrixRow> & { id: string }): MatrixRow => ({
  kind: 'attribute',
  category: 'c',
  specRef: `spec§1#${r.id}`,
  uiLocation: null,
  tests: [],
  ...r,
});

const synthetic: Matrix = {
  categories: [{ id: 'c', label: 'Cat' }],
  files: ['x.json'],
  expectedRows: null,
  anchorsWithoutRow: [],
  shared: [{ declaredIn: 'ARIA', attribute: 'role', uiLocation: 'panel.aria', tests: ['t-aria'] }],
  rows: [
    row({ id: 'e1', kind: 'element', uiLocation: 'ui.e1' }),
    row({ id: 'e2', kind: 'element' }),
    row({ id: 'a1', declaredIn: 'ARIA', attribute: 'role' }),
    row({ id: 'a2', declaredIn: 'ARIA', attribute: 'role' }),
    row({ id: 'a3', declaredIn: 'X', attribute: 'x', uiLocation: 'ui.x', tests: ['t-x'] }),
    row({ id: 'k1', kind: 'constraint' }),
  ],
};

const refs = (...r: [string, string][]): SpecTestRef[] =>
  r.map(([ref, testId]) => ({ ref, testId }));

describe('coverage counting', () => {
  it('counts a shared (declaredIn, attribute) coverage for every row that inherits it (ADR 0008)', () => {
    const [c] = computeCoverage(synthetic, []).categories;
    expect(c?.attributes).toEqual({
      total: 3,
      uiExempt: 0,
      testsExempt: 0,
      withUi: 3,
      withTests: 3,
    });
    expect(c?.attributesStrict).toEqual({
      total: 3,
      uiExempt: 0,
      testsExempt: 0,
      withUi: 1,
      withTests: 1,
    });
    expect(c?.elements).toEqual({ total: 2, uiExempt: 0, testsExempt: 0, withUi: 1, withTests: 0 });
    expect(c?.constraints).toEqual({
      total: 1,
      uiExempt: 0,
      testsExempt: 0,
      withUi: 0,
      withTests: 0,
    });
  });

  it('counts a shared control only on the elements an author can reach (reach.json, ADR 0008)', () => {
    const rows = synthetic.rows.map((r) =>
      r.id === 'a1' ? { ...r, element: 'p' } : r.id === 'a2' ? { ...r, element: 'strong' } : r,
    );
    const at = (reach: ReadonlySet<string> | null) =>
      computeCoverage({ ...synthetic, rows, reach }, []).categories[0]?.attributes;
    expect(at(new Set(['p']))?.withUi).toBe(2); // a1 through the shared control, a3 with its own
    expect(at(new Set(['p']))?.withTests).toBe(3); // reach is about the UI, not about the tests
    expect(at(new Set())?.withUi).toBe(1);
    expect(at(null)?.withUi).toBe(3);
  });

  it('ignores shared coverage when grouping is off', () => {
    const [c] = computeCoverage(synthetic, [], 'off').categories;
    expect(c?.attributes).toEqual({
      total: 3,
      uiExempt: 0,
      testsExempt: 0,
      withUi: 1,
      withTests: 1,
    });
  });

  it('links tests to rows by specRef, id and prefix pattern', () => {
    const r = computeCoverage(
      synthetic,
      refs(['spec§1#e1', 'f#one'], ['e2', 'f#two'], ['spec§1#a*', 'f#three'], ['spec§1', 'f#four']),
    );
    const [c] = r.categories;
    expect(c?.elements.withTests).toBe(2);
    expect(c?.attributesStrict.withTests).toBe(3); // a1, a2 via prefix, a3 via its own tests
    expect(r.specTestsLinked).toBe(3);
    expect(r.sectionRefs).toEqual(['spec§1']);
  });

  it('counts attribute rows whose only own tests are round-trip cases', () => {
    const r = computeCoverage(
      synthetic,
      refs(
        ['a1', `${ROUND_TRIP_TEST}a1`],
        ['a2', `${ROUND_TRIP_TEST}a2`],
        ['a2', 'f#two'],
        ['a3', `${ROUND_TRIP_TEST}a3`],
      ),
    );
    const [c] = r.categories;
    // a1: round trip only; a2: also a behaviour test; a3: also its own manual test t-x.
    expect(c?.attributesRoundTripOnly).toBe(1);
    expect(c?.attributesStrict.withTests).toBe(3);
  });

  it('counts the round trip through the model and through the editor apart', () => {
    const r = computeCoverage(
      synthetic,
      refs(
        ['a1', roundTripTestId('a1')],
        ['a1', roundTripTestId('a1', 'editor-save')],
        ['a2', roundTripTestId('a2', 'editor-outline')],
        ['a3', roundTripTestId('a3', 'manifest-writer')],
      ),
    );
    const [c] = r.categories;
    // The manifest writer is code of the model; both editor saves count as via the editor.
    expect(c?.attributesRoundTripModel).toBe(2);
    expect(c?.attributesRoundTripEditor).toBe(2);
    // a1 and a2 have round-trip cases only, whichever reader; a3 also has its own test t-x.
    expect(c?.attributesRoundTripOnly).toBe(2);
  });

  it('reports references that match nothing as dangling', () => {
    const r = computeCoverage(synthetic, refs(['spec§1#typo', 'f#bad']));
    expect(r.dangling).toEqual(['spec§1#typo  (f#bad)']);
  });

  it('lists an anchor the matrix keeps without a row apart from the open anchors', () => {
    const real = 'info§2.11#Main2p11'; // a section heading of the Information Model
    const matrix: Matrix = {
      ...synthetic,
      anchorsWithoutRow: [{ ref: real, reason: 'a section of explanation' }],
    };
    const r = computeCoverage(matrix, refs([real, 'f#real'], [real, 'f#again']));
    expect(r.unmatchedAnchors).toEqual([]);
    expect(r.anchorsWithoutRow).toEqual([
      { ref: real, reason: 'a section of explanation', tests: 2 },
    ]);
    expect(renderReport(r)).toContain(
      `- \`${real}\` (2 tests without another row): a section of explanation`,
    );
  });

  it('keeps import rows, standard templates, finding numbers and placeholders out of dangling', () => {
    const r = computeCoverage(
      synthetic,
      refs(
        ['import:el:matchTable', 'f#import'],
        ['rptemplates:match_correct', 'f#template'],
        ['#11', 'f#finding'],
        ['asi-3.0.1:${element}/@x', 'f#loop'],
      ),
    );
    expect(r.dangling).toEqual([]);
    expect(r.otherMatrixRefs).toEqual(['import:el:matchTable', 'rptemplates:match_correct']);
    expect(r.notSpecRefs).toContain('#11');
    expect(r.computedRefs).toEqual(['asi-3.0.1:${element}/@x  (f#loop)']);
  });

  it('tells an anchor that exists in the spec but has no row from a typo', () => {
    const real = 'info§2.11#Main2p11'; // a section heading of the Information Model
    const r = computeCoverage(
      synthetic,
      refs([real, 'f#real'], ['info§2.11#NoSuchAnchor', 'f#typo']),
    );
    expect(r.unmatchedAnchors).toEqual([`${real}  (f#real)`]);
    expect(r.dangling).toEqual(['info§2.11#NoSuchAnchor  (f#typo)']);
  });

  it('leaves rows with a ui exception out of the UI figures but keeps them in the tests figures', () => {
    const exc = { adr: '0014', scope: 'ui', reason: 'read and keep only' } as const;
    const matrix: Matrix = {
      ...synthetic,
      rows: [...synthetic.rows, row({ id: 'e3', kind: 'element', exception: exc })],
    };
    const r = computeCoverage(matrix, []);
    const [c] = r.categories;
    expect(c?.elements).toEqual({ total: 3, uiExempt: 1, testsExempt: 0, withUi: 1, withTests: 0 });
    expect(renderReport(r)).toContain('| Cat | 50.0% (1/2) | 0.0% (0/3) |');
    expect(renderReport(r)).toContain('ADR 0014, scope ui: 1 row(s). read and keep only');
    // Thresholds use the exempt-adjusted figures.
    expect(thresholdViolations(r, { minUi: 80, minTests: 0 })).toEqual([]);
  });

  it('computes the overall figure over elements and attributes', () => {
    expect(computeCoverage(synthetic, []).overall).toEqual({
      total: 5,
      uiExempt: 0,
      testsExempt: 0,
      withUi: 4,
      withTests: 3,
    });
  });

  it('reads thresholds from the environment and lists violations per category', () => {
    expect(thresholdsFromEnv({})).toEqual({ minUi: 0, minTests: 0 });
    expect(thresholdsFromEnv({ QTI_COVERAGE_ENFORCE: '1' })).toEqual({ minUi: 100, minTests: 100 });
    expect(thresholdsFromEnv({ QTI_COVERAGE_ENFORCE: '1', QTI_COVERAGE_MIN_UI: '40' })).toEqual({
      minUi: 40,
      minTests: 100,
    });
    const report = computeCoverage(synthetic, []);
    expect(thresholdViolations(report, { minUi: 0, minTests: 0 })).toEqual([]);
    expect(thresholdViolations(report, { minUi: 90, minTests: 90 })).toEqual([
      'c: uiLocation 80.0% < 90%',
      'c: tests 60.0% < 90%',
    ]);
  });

  it('renders a deterministic markdown report', () => {
    const md = renderReport(computeCoverage(synthetic, []));
    expect(md).toContain('| Cat | 50.0% (1/2) | 0.0% (0/2) | 100.0% (3/3) | 100.0% (3/3) |');
    expect(md).toBe(renderReport(computeCoverage(synthetic, [])));
  });
});

describe('spec test discovery', () => {
  let dir: string;
  // Fixture sources are assembled so that this file does not itself contain a scannable call.
  const call = 'spec' + 'Test';
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'qti3-conformance-'));
    mkdirSync(join(dir, 'pkg', 'node_modules'), { recursive: true });
    writeFileSync(
      join(dir, 'pkg', 'a.test.ts'),
      [
        `${call}('info§1#A', 'single ref', () => {});`,
        `${call}(['info§1#B', "asi-3.0.1:x/@y"], 'two refs', async () => {});`,
        `${call}.concurrent(\`info§1#C\`, "quoted \\"name\\"", () => {});`,
        `${call}.skip('info§1#SKIPPED', 'skipped', () => {});`,
        `${call}.todo('info§1#TODO', 'todo');`,
        `test('[info§1#D | info§1#E] playwright style', async () => {});`,
        `it('[cp:lom:a[A.Type] | cp:lom:b | cp:lom:c[C.Type]] md§1: typed ids', () => {});`,
        `it.skip('[info§1#F] skipped playwright', () => {});`,
        `it('no refs here', () => {});`,
      ].join('\n'),
    );
    writeFileSync(
      join(dir, 'pkg', 'node_modules', 'b.test.ts'),
      `${call}('info§1#IGNORED', 'x', () => {});`,
    );
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('expands a title in a loop to the titles the run gives', () => {
    const loopDir = mkdtempSync(join(tmpdir(), 'qti3-conformance-loop-'));
    try {
      mkdirSync(join(loopDir, 'pkg'));
      const tick = '\x60';
      writeFileSync(
        join(loopDir, 'pkg', 'loop.test.ts'),
        [
          "const LIST: readonly [string, string][] = [['qti-a', 'a'], ['qti-b', 'b']];",
          "for (const t of ['none', 'decimal']) {",
          `  it(${tick}[vocab:qti-labels-\${t}] ticks\${t}${tick}, () => {});`,
          '}',
          'for (const [element, prefix] of LIST) {',
          `  it(${tick}[asi-3.0.1:\${element}/@x | asi-3.0.1:\${element}/@y] \${prefix}.z${tick}, () => {});`,
          '}',
          "describe.each(['qti-c'])('%s', (element) => {",
          `  it(${tick}[asi-3.0.1:\${element}/@w] width${tick}, () => {});`,
          '});',
          'for (const u of make()) {',
          `  it(${tick}[vocab:\${u}] computed${tick}, () => {});`,
          '}',
        ].join('\n'),
      );
      const found = discoverSpecTests([join(loopDir, 'pkg')], []);
      expect(found.map((f) => `${f.ref} <- ${f.testId.replace(/^.*#/, '')}`)).toEqual([
        'vocab:qti-labels-none <- ticksnone',
        'vocab:qti-labels-decimal <- ticksdecimal',
        'asi-3.0.1:qti-a/@x <- a.z',
        'asi-3.0.1:qti-a/@y <- a.z',
        'asi-3.0.1:qti-b/@x <- b.z',
        'asi-3.0.1:qti-b/@y <- b.z',
        'asi-3.0.1:qti-c/@w <- width',
        'vocab:${u} <- computed',
      ]);
    } finally {
      rmSync(loopDir, { recursive: true, force: true });
    }
  });

  it('finds literal refs, skips skipped/todo tests and node_modules', () => {
    const found = discoverSpecTests([join(dir, 'pkg')], []);
    expect(found.map((f) => f.ref)).toEqual([
      'info§1#A',
      'info§1#B',
      'asi-3.0.1:x/@y',
      'info§1#C',
      'info§1#D',
      'info§1#E',
      'cp:lom:a[A.Type]',
      'cp:lom:b',
      'cp:lom:c[C.Type]',
    ]);
    expect(found[0]?.testId).toMatch(/a\.test\.ts#single ref$/);
    expect(found[3]?.testId).toMatch(/#quoted \\"name\\"$/);
    expect(found[6]?.testId).toMatch(/#md§1: typed ids$/);
  });
});

describe('spec anchors', () => {
  it('finds anchors in info and in the Metadata binding behind the md prefix', () => {
    expect(specAnchorExists('info§5.35#Data_CorrectResponse')).toBe(true);
    expect(specAnchorExists('md§2.7.1.3#Gen3')).toBe(true);
    expect(specAnchorExists('md§2.7.1.3#NoSuchAnchor')).toBe(false);
  });
});

describe('RP case discovery', () => {
  it('counts RP cases as spec tests only once an engine is wired into runRpCases', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qti3-conformance-rp-'));
    try {
      const run = 'runRp' + 'Cases';
      writeFileSync(join(dir, 'unwired.test.ts'), `${run}(null);`);
      expect(discoverSpecTests([dir], [])).toEqual([]);
      writeFileSync(join(dir, 'wired.test.ts'), `${run}(engine);`);
      const found = discoverSpecTests([dir], []);
      expect(found.length).toBeGreaterThan(100);
      expect(found.every((f) => f.testId.startsWith('packages/conformance/rp-cases/'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('attribute round-trip discovery', () => {
  it('counts the non-skipped cases of every area passed to runAttributeRoundTrip', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qti3-conformance-roundtrip-'));
    try {
      const run = 'runAttribute' + 'RoundTrip';
      writeFileSync(join(dir, 'unwired.test.ts'), `attributeRoundTripCases('interacties');`);
      expect(discoverSpecTests([dir], [])).toEqual([]);
      writeFileSync(join(dir, 'wired.test.ts'), `${run}(attributeRoundTripCases('interacties'));`);
      const expected = attributeRoundTripCases('interacties')
        .filter((c) => !c.skip)
        .map((c) => ({ ref: c.id, testId: `${ROUND_TRIP_TEST}${c.id}` }));
      expect(expected.length).toBeGreaterThan(0);
      expect(discoverSpecTests([dir], [])).toEqual(expected);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('counts a run through the editor apart, for every area and only the roots it reads', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qti3-conformance-roundtrip-'));
    try {
      const run = 'runAttribute' + 'RoundTrip';
      writeFileSync(
        join(dir, 'editor.test.ts'),
        `for (const area of ['item', 'toets']) {\n  ${run}(attributeRoundTripCases(area), { via: 'editor-save', roundTrip });\n  ${run}(attributeRoundTripCases(area), {\n    via: 'editor-outline',\n    roundTrip: outline,\n  });\n}`,
      );
      const all = attributeRoundTripCases().filter((c) => !c.skip);
      const through = (via: 'editor-save' | 'editor-outline') =>
        all
          .filter((c) => (ROUND_TRIP_VIAS[via].roots as readonly string[]).includes(c.root ?? ''))
          .map((c) => ({ ref: c.id, testId: roundTripTestId(c.id, via) }));
      // Each via reads its own roots only, so neither takes every case.
      expect(through('editor-save').length).toBeGreaterThan(0);
      expect(through('editor-outline').length).toBeGreaterThan(0);
      expect(through('editor-save').length).toBeLessThan(all.length);
      expect(discoverSpecTests([dir], [])).toEqual([
        ...through('editor-save'),
        ...through('editor-outline'),
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('item session case discovery', () => {
  it('counts session cases as spec tests only once an engine is wired into runSessionCases', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qti3-conformance-session-'));
    try {
      const run = 'runSession' + 'Cases';
      writeFileSync(join(dir, 'unwired.test.ts'), `${run}(null);`);
      expect(discoverSpecTests([dir], [])).toEqual([]);
      writeFileSync(join(dir, 'wired.test.ts'), `${run}(engine);`);
      const found = discoverSpecTests([dir], []);
      expect(found.length).toBeGreaterThan(10);
      expect(found.every((f) => f.testId.startsWith('packages/conformance/session-cases/'))).toBe(
        true,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('template, outcome and validation case discovery', () => {
  for (const [runner, dirName] of [
    ['runTemplate' + 'Cases', 'template-cases'],
    ['runOutcome' + 'Cases', 'outcome-cases'],
    ['runValidation' + 'Cases', 'validation-cases'],
  ] as const) {
    it(`counts ${dirName} as spec tests only once ${runner} gets an engine`, () => {
      const dir = mkdtempSync(join(tmpdir(), 'qti3-conformance-cases-'));
      try {
        writeFileSync(join(dir, 'unwired.test.ts'), `${runner}(null);`);
        expect(discoverSpecTests([dir], [])).toEqual([]);
        writeFileSync(join(dir, 'wired.test.ts'), `${runner}(engine);`);
        const found = discoverSpecTests([dir], []);
        expect(found.length).toBeGreaterThan(5);
        expect(found.every((f) => f.testId.startsWith(`packages/conformance/${dirName}/`))).toBe(
          true,
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});

describe('manual test links of the matrix', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'qti3-links-'));
    mkdirSync(join(dir, 'pkg'), { recursive: true });
    writeFileSync(
      join(dir, 'pkg', 'a.test.ts'),
      [
        `describe('Outer', () => {`,
        `  it('plain title', () => {});`,
        `  it("it's quoted", () => {});`,
        `  it('[asi-3.0.1:x/@y] with a ref', () => {});`,
        `});`,
      ].join('\n'),
    );
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const matrixWith = (...tests: string[]): Matrix => ({
    ...synthetic,
    shared: [],
    rows: [row({ id: 'r1', tests })],
  });

  it('accepts links to a file and a title that exist, also with a describe path and quotes', () => {
    const links = [
      'pkg/a.test.ts::plain title',
      'pkg/a.test.ts::Outer > plain title',
      "pkg/a.test.ts::it's quoted",
      'pkg/a.test.ts::[asi-3.0.1:x/@y] with a ref',
      't-free-text',
    ];
    expect(danglingManualTests(matrixWith(...links), dir)).toEqual([]);
  });

  it('reports a link to a title that no longer exists', () => {
    const found = danglingManualTests(matrixWith('pkg/a.test.ts::Outer > old title'), dir);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('r1');
    expect(found[0]).toContain('old title');
  });

  it('reports a link to a file that no longer exists', () => {
    const found = danglingManualTests(matrixWith('pkg/gone.test.ts::plain title'), dir);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('gone.test.ts');
  });

  it('also checks the tests of a shared coverage', () => {
    const matrix: Matrix = {
      ...synthetic,
      rows: [],
      shared: [{ declaredIn: 'ARIA', attribute: 'role', tests: ['pkg/a.test.ts::missing'] }],
    };
    expect(danglingManualTests(matrix, dir)).toHaveLength(1);
  });
});

describe('coverage of the QTI 3.0 matrix', () => {
  it('reports coverage per category and writes spec/coverage/report.md', () => {
    const matrix = loadMatrix();
    const report = computeCoverage(matrix, discoverSpecTests());
    if (process.env['QTI_COVERAGE_REPORT'] !== '0') writeReport(report);
    expect(matrix.rows.length).toBeGreaterThan(0);
    // The index announces how many rows each category file has; a mismatch means a stale
    // index or a file that was not read.
    if (matrix.expectedRows !== null) expect(matrix.rows.length).toBe(matrix.expectedRows);
    expect(report.categories.length).toBeGreaterThan(0);
    // Always on: a hand-written link `file::title` to a test that is gone is a defect of the matrix.
    expect(danglingManualTests(matrix)).toEqual([]);
    // Always on, also while the matrix is being filled: a mistyped anchor in a spec-bound
    // test is a defect of the test, never a coverage gap.
    if (process.env['QTI_COVERAGE_ENFORCE'] === '1') {
      expect(report.dangling).toEqual([]);
      expect(report.unmatchedAnchors).toEqual([]);
    }
    // Reporting only until QTI_COVERAGE_ENFORCE=1 or QTI_COVERAGE_MIN_UI / _MIN_TESTS is set.
    expect(thresholdViolations(report, thresholdsFromEnv())).toEqual([]);
  });
});

describe('the matrix and its generator', () => {
  // The matrix files are generated (spec/tools/generate-inventory.mjs) and then filled by hand;
  // the generator keeps the hand fields by id, in a fixed key order. A hand edit that writes them
  // in another order, or a row the generator does not know, makes the two drift apart.
  it('spec/coverage is what generate-inventory.mjs writes (run it after a hand edit)', () => {
    const run = spawnSync(
      'node',
      [join(REPO_ROOT, 'spec/tools/generate-inventory.mjs'), '--check'],
      {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      },
    );
    expect(run.stderr.trim()).toBe('');
    expect(run.status).toBe(0);
  });
});

describe('the import section of report.md (ADR 0063)', () => {
  it('counts rows per section by class and status, and is empty without an import matrix', () => {
    expect(renderImportSection(null)).toBe('');
    const text = renderImportSection({
      elements: [
        { class: 'A', status: 'getest' },
        { class: 'C', status: 'niet-omzetbaar', review: true },
      ],
      attributes: [{ class: 'B', status: 'open' }],
    });
    expect(text).toContain('| elements | 2 | 1 | 0 | 1 | 1 | 1 | 0 | 1 |');
    expect(text).toContain('| attributes | 1 | 0 | 1 | 0 | 0 | 0 | 1 | 0 |');
    expect(text).toContain('| **all** | 3 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |');
  });
});

describe('spec references in test names', () => {
  const docs = specDocsAvailable() || Boolean(process.env['CI']);
  it.skipIf(!docs)('reads documents, sections, anchors, lists, matrix rows and schemas', () => {
    const problems = (name: string) => checkRefs([name]).problems;
    expect(problems('[info\u00a75.69#Data_Img] alt text')).toEqual([]);
    expect(problems('[info\u00a75.88#Data_Img] alt text')).toEqual([
      'info\u00a75.88#Data_Img: the anchor is in info\u00a75.69',
    ]);
    expect(problems('(info\u00a75.172 th/@scope)')).toEqual([
      'info\u00a75.172: info has no section 5.172',
    ]);
    expect(problems('(info\u00a77.19.3, \u00a77.19.99)')).toEqual([
      'info\u00a77.19.99: info has no section 7.19.99',
    ]);
    expect(problems('(ADR 0033 \u00a71, XML 1.0 \u00a72.11)')).toEqual([]);
    expect(problems('(data-ssml 1.0 \u00a74.1, \u00a72; info\u00a75.20.10)')).toEqual([]);
    expect(problems('template variables (info 5.151)')).toEqual([
      '"info 5.151": write info\u00a75.151',
    ]);
    expect(problems('template variables (info \u00a75.151)')).toEqual([
      '"info \u00a75.151": write info\u00a75.151',
    ]);
    expect(problems('(info\u00a75.26 to \u00a75.29)')).toEqual([]);
    expect(problems('[asi-3.0.1:qti-gap/@match-group] one')).toEqual([]);
    expect(problems('[cp-1.2:resources] two')).toEqual(['cp-1.2:resources: no row in the matrix']);
    expect(problems('[cp-3.0.1:imscp:resourcez] two')).toEqual([
      'cp-3.0.1:imscp:resourcez: no row in the matrix',
    ]);
    expect(checkRefs(['[asi-3.0.1] valid against the XSD']).refs).toEqual(['asi-3.0.1']);
    expect(problems('[asi-3.0.1 | cp-3.0.1 | md-3.0] valid')).toEqual([]);
    expect(problems('[cp-1.2] valid')).toEqual([
      'cp-1.2: no such schema in spec/coverage/index.json',
    ]);
    expect(checkRefs(['reads imsqti_asi-3.0.1.xsd']).refs).toEqual([]);
    expect(problems('[import:at:sliderInteraction:@lowerBound | info\u00a75.134.1] one')).toEqual(
      [],
    );
    expect(problems('[import:at:noSuchInteraction:@x] two')).toEqual([
      'import:at:noSuchInteraction:@x: no row in spec/mapping/qti2-to-qti3.json',
    ]);
  });

  const tests: FoundTest[] = collectTests();

  // 06-teststrategie: a test that pins down spec behaviour names the paragraph. A reference that
  // does not exist, or points at another paragraph than its anchor, misleads the reader.
  it.skipIf(!docs)(
    'every reference names an existing document, section, anchor or matrix row',
    () => {
      const wrong = tests.flatMap((t) =>
        checkRefs(t.names).problems.map((p) => `${t.file}:${String(t.line)}  ${p}`),
      );
      expect(wrong).toEqual([]);
    },
  );

  // The tests about QTI without a reference that were there when this check came (spec-analist,
  // 2026-12-19) are listed under `tests` in spec-refs.baseline.json. That list may only get
  // shorter: a new test about QTI names its paragraph; a test that gets one leaves the list
  // (UPDATE_SPEC_REF_BASELINE=1 rewrites it). Under `exceptions` are the tests that are about
  // our tooling, not about behaviour the spec describes (the validator itself, generated tables,
  // fixtures, the bookkeeping of the corpus), each with its reason; they stay.
  it('a test about QTI names its spec paragraph; the list of old exceptions only gets shorter', () => {
    const file = join(REPO_ROOT, 'packages/conformance/src/spec-refs.baseline.json');
    const without = tests
      .filter((t) => isAboutQti(t.names) && checkRefs(t.names).refs.length === 0)
      .map(testKey);
    const unique = [...new Set(without)].sort();
    const read = existsSync(file)
      ? (JSON.parse(readFileSync(file, 'utf8')) as Baseline)
      : { exceptions: [], tests: [] };
    const exceptions = read.exceptions ?? [];
    const excepted = new Set(exceptions.map((e) => e.test));
    if (process.env['UPDATE_SPEC_REF_BASELINE']) {
      const now = new Set(unique);
      const next: Baseline = {
        $comment: BASELINE_COMMENT,
        exceptions: exceptions.filter((e) => now.has(e.test)),
        tests: unique.filter((k) => !excepted.has(k)),
      };
      writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
    }
    const baseline = existsSync(file)
      ? (JSON.parse(readFileSync(file, 'utf8')) as Baseline)
      : { exceptions: [], tests: [] };
    expect(
      (baseline.exceptions ?? []).filter((e) => e.reason.trim() === '').map((e) => e.test),
    ).toEqual([]);
    const known = new Set([...(baseline.exceptions ?? []).map((e) => e.test), ...baseline.tests]);
    expect(unique.filter((k) => !known.has(k))).toEqual([]);
    const now = new Set(unique);
    expect([...known].filter((k) => !now.has(k))).toEqual([]);
  });
});

interface Baseline {
  readonly $comment?: string;
  readonly exceptions?: readonly { readonly test: string; readonly reason: string }[];
  readonly tests: readonly string[];
}

const BASELINE_COMMENT =
  'Tests about QTI (a qti- name or XSD in the test name or a describe around it) that name no spec paragraph. exceptions: tests of our tooling, not of spec behaviour, each with its reason; they stay. tests: debt from before the check; the list only gets shorter. Add the paragraph to the test or its describe and remove the line, or run UPDATE_SPEC_REF_BASELINE=1. See spec-refs.ts.';

describe('exceptions and excluded elements (ADR 0008, ADR 0076)', () => {
  const coverage = {
    declaredIn: 'ARIA',
    attribute: 'role',
    uiLocation: 'panel.aria',
    tests: ['t-aria'],
    excludes: ['em'],
  };
  const matrix = (exception: MatrixRow['exception']): Matrix => ({
    ...synthetic,
    shared: [coverage],
    rows: [
      row({ id: 'p', element: 'p', declaredIn: 'ARIA', attribute: 'role' }),
      row({
        id: 'em',
        element: 'em',
        declaredIn: 'ARIA',
        attribute: 'role',
        exception: exception ?? null,
      }),
    ],
  });
  const pending = { adr: '0076', scope: 'ui', reason: 'later', pending: true } as const;

  it('an excluded element gets no UI location or test from the shared coverage', () => {
    const r = computeCoverage(matrix(null), []);
    expect(r.overall).toMatchObject({ total: 2, uiExempt: 0, withUi: 1, withTests: 1 });
    expect(thresholdViolations(r, { minUi: 100, minTests: 100 })).not.toEqual([]);
  });

  it('a pending row is not counted, does not fail and is listed as open', () => {
    const r = computeCoverage(matrix(pending), refs(['em', 't-round-trip']));
    expect(r.overall).toMatchObject({ total: 2, uiExempt: 1, withUi: 1, withTests: 2 });
    expect(thresholdViolations(r, { minUi: 100, minTests: 100 })).toEqual([]);
    expect(r.pending).toEqual([{ element: 'em', attributes: ['role'] }]);
    expect(renderReport(r)).toContain('- ADR 0076, scope ui, still to be built: 1 row(s). later');
    expect(renderReport(r)).toContain('**UI 50.0% (1/2)**; 1 rows have an exception');
  });

  it('the real matrix: `excludes` and the ADR 0076 rows agree', () => {
    const real = loadMatrix();
    const excluded = new Map(
      real.shared.map((s) => [`${s.declaredIn}|${s.attribute}`, new Set(s.excludes)]),
    );
    const isExcluded = (r: MatrixRow): boolean =>
      excluded.get(`${r.declaredIn ?? ''}|${r.attribute ?? ''}`)?.has(r.element ?? '') ?? false;
    const has0076 = (r: MatrixRow): boolean => r.exception?.adr === '0076';
    expect(real.rows.filter((r) => has0076(r) && !isExcluded(r)).map((r) => r.id)).toEqual([]);
    // No double bookkeeping: once a row is built, its element leaves `excludes`.
    const excepted = new Set(
      real.rows
        .filter(has0076)
        .map((r) => `${r.declaredIn ?? ''}|${r.attribute ?? ''}|${r.element ?? ''}`),
    );
    expect(
      real.shared.flatMap((s) =>
        (s.excludes ?? [])
          .map((element) => `${s.declaredIn}|${s.attribute}|${element}`)
          .filter((key) => !excepted.has(key)),
      ),
    ).toEqual([]);
  });
});
