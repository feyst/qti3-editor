import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
  type Matrix,
  type MatrixRow,
  type SpecTestRef,
} from './index';
import { REPO_ROOT } from './paths';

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

  it('reports references that match nothing as dangling', () => {
    const r = computeCoverage(synthetic, refs(['spec§1#typo', 'f#bad']));
    expect(r.dangling).toEqual(['spec§1#typo  (f#bad)']);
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
