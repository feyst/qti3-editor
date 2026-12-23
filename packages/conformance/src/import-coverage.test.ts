import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { danglingManualTests, type Matrix } from './index';
import { REPO_ROOT } from './paths';

// Coverage of the QTI 2.x import matrix (ADR 0063): every row of spec/mapping/qti2-to-qti3.json
// has a class and a status, a convertible row has a test, a row that cannot be converted names the
// report code that says so. The matrix is not part of spec/coverage; it has its own test.
// Hand-kept fields per row (kept by spec/tools/mapping.mjs): status (getest | niet-omzetbaar |
// open), tests (`file::Describe > title`), note; a C row names its code in `message` or `note`.

interface ImportRow {
  readonly id: string;
  readonly class?: string;
  readonly rule?: string;
  readonly status?: string;
  readonly tests?: readonly string[];
  readonly message?: string;
  readonly note?: string;
  readonly review?: boolean;
}

const SECTIONS = [
  'elements',
  'attributes',
  'structure',
  'required',
  'resourceTypes',
  'metadata',
  'constructs',
] as const;
const STATUSES = ['getest', 'niet-omzetbaar', 'open'];
const BASELINE = join(REPO_ROOT, 'spec/mapping/import-coverage.baseline.json');

const matrix = JSON.parse(
  readFileSync(join(REPO_ROOT, 'spec/mapping/qti2-to-qti3.json'), 'utf8'),
) as Record<string, ImportRow[]>;
const rows = SECTIONS.flatMap((s) => matrix[s] ?? []);

const asMatrix = (list: readonly ImportRow[]): Matrix => ({
  categories: [],
  shared: [],
  files: [],
  expectedRows: null,
  anchorsWithoutRow: [],
  rows: list.map((r) => ({ id: r.id, kind: 'import', tests: r.tests ?? [] })),
});

describe('the QTI 2.x import matrix is covered (ADR 0063)', () => {
  it('has unique row ids', () => {
    const seen = new Set<string>();
    const double = rows.filter((r) => seen.size === (seen.add(r.id), seen.size)).map((r) => r.id);
    expect(double).toEqual([]);
  });

  it('gives every row a class and a known status', () => {
    expect(rows.filter((r) => !['A', 'B', 'C'].includes(r.class ?? '')).map((r) => r.id)).toEqual(
      [],
    );
    expect(rows.filter((r) => !STATUSES.includes(r.status ?? '')).map((r) => r.id)).toEqual([]);
  });

  it('marks a C row niet-omzetbaar and names the import.* code of its report', () => {
    const c = rows.filter((r) => r.class === 'C');
    expect(c.filter((r) => r.status !== 'niet-omzetbaar').map((r) => r.id)).toEqual([]);
    expect(
      c
        .filter((r) => !/\bimport\.[a-z-]+/.test(`${r.message ?? ''} ${r.note ?? ''}`))
        .map((r) => r.id),
    ).toEqual([]);
  });

  it('gives a row with status getest at least one test (A: for its rule, B: for the conversion)', () => {
    expect(
      rows.filter((r) => r.status === 'getest' && (r.tests ?? []).length === 0).map((r) => r.id),
    ).toEqual([]);
  });

  it('links only to tests that exist', () => {
    expect(danglingManualTests(asMatrix(rows), REPO_ROOT)).toEqual([]);
  });

  it('lets the open rows and the rows still to be reviewed only shrink (spec/mapping/import-coverage.baseline.json)', () => {
    const now = {
      open: rows.filter((r) => r.status === 'open').length,
      review: rows.filter((r) => r.review === true).length,
    };
    const base = JSON.parse(readFileSync(BASELINE, 'utf8')) as typeof now;
    if (
      process.env['UPDATE_IMPORT_BASELINE'] === '1' &&
      now.open <= base.open &&
      now.review <= base.review
    )
      writeFileSync(BASELINE, JSON.stringify(now, null, 1) + '\n');
    expect(now.open).toBeLessThanOrEqual(base.open);
    expect(now.review).toBeLessThanOrEqual(base.review);
  });
});
