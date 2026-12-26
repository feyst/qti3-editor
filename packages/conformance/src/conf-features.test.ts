import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadMatrix, type MatrixRow } from './coverage';
import { COVERAGE_DIR, SPEC_DIR } from './paths';

/**
 * The feature list of the Conformance and Certification document (conf, appendix A) mapped to the matrix
 * (`spec/coverage/conf-features.json`, ADR 0076 and the spec balance of 2026-12-25). It keeps the mapping honest:
 * every feature of the appendix is there, every row it names exists, and a feature marked covered names only rows
 * with a place in the UI and no exception.
 */

type Status = 'gedekt' | 'deels' | 'levering' | 'niet-in-xsd';

interface Feature {
  readonly id: string;
  readonly name: string;
  readonly section: string;
  readonly levels: readonly string[];
  readonly status: Status;
  readonly rows: readonly string[];
  readonly note?: string;
}

const features = (
  JSON.parse(readFileSync(join(COVERAGE_DIR, 'conf-features.json'), 'utf8')) as {
    features: Feature[];
  }
).features;
const matrix = loadMatrix();
const rows = new Map(matrix.rows.map((r) => [r.id, r]));
/** The element of an attribute row id: `asi-3.0.1:qti-gap-img/@lang` → `qti-gap-img`, without a `[Type]` suffix. */
const elementOf = (id: string): string =>
  (id.slice(id.indexOf(':') + 1).split('/@')[0] ?? '').split('[')[0] ?? '';
/** A shared coverage (ADR 0008) that reaches the row: same declaration and attribute, element not excluded (ADR 0076). */
const sharedUi = (r: MatrixRow): boolean =>
  r.kind === 'attribute' &&
  matrix.shared.some(
    (s) =>
      s.declaredIn === r.declaredIn &&
      s.attribute === r.attribute &&
      Boolean(s.uiLocation) &&
      !((s as { excludes?: readonly string[] }).excludes ?? []).includes(elementOf(r.id)),
  );
/** An exception still to be built (ADR 0076 `pending`) does not count as covered. */
const pending = (r: MatrixRow): boolean =>
  Boolean((r.exception as { pending?: boolean } | undefined)?.pending);
const CONF = join(SPEC_DIR, 'docs', 'conf.html');

describe('[conf§3.1 | conf§3.3] conformance features mapped to the matrix', () => {
  it('lists every feature once, with a known status and level', () => {
    const ids = features.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of features) {
      expect(['gedekt', 'deels', 'levering', 'niet-in-xsd'], f.id).toContain(f.status);
      for (const l of f.levels) expect(['basic', 'advanced', 'elevated'], f.id).toContain(l);
    }
  });

  it('names only rows that exist in the matrix', () => {
    const unknown = features.flatMap((f) =>
      f.rows.filter((r) => !rows.has(r)).map((r) => `${f.id}: ${r}`),
    );
    expect(unknown).toEqual([]);
  });

  it('a covered feature names rows with a place in the UI that is not pending; the others say why', () => {
    const wrong: string[] = [];
    for (const f of features) {
      if (f.status === 'gedekt') {
        if (f.rows.length === 0) wrong.push(`${f.id}: no rows`);
        for (const id of f.rows) {
          const r = rows.get(id);
          if (r && ((!r.uiLocation && !sharedUi(r)) || pending(r)))
            wrong.push(`${f.id}: ${id} has no place in the UI`);
        }
      } else if (!f.note) wrong.push(`${f.id}: ${f.status} without a note`);
      if ((f.status === 'levering' || f.status === 'niet-in-xsd') && f.rows.length > 0)
        wrong.push(`${f.id}: ${f.status} with rows`);
    }
    expect(wrong).toEqual([]);
  });

  it.skipIf(!existsSync(CONF) && !process.env['CI'])(
    'has every feature id of appendix A of the fetched document',
    () => {
      const text = readFileSync(CONF, 'utf8');
      // The feature tables of appendix A: the first cell of a row is the id (T-1, S-0, I-9a, Q-31, A-40f, M-10, P-13).
      const appendix = text.slice(text.lastIndexOf('APPENDIX A'));
      const found = new Set(
        [...appendix.matchAll(/<td[^>]*>\s*([TSIQAMP]-\d+[a-f]?)\s*<\/td>/g)].map(
          (m) => m[1] ?? '',
        ),
      );
      expect(found.size).toBeGreaterThan(100);
      expect([...found].sort()).toEqual(features.map((f) => f.id).sort());
    },
  );
});
