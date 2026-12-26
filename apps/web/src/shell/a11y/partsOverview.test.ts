import { describe, expect, it } from 'vitest';
import type { AttentionList } from '../package/attention';
import type { Line, PackageIndex } from '../package/lines';
import { accessibilityCounts, partsOf } from './partsOverviewRows';

const line = (path: string, kind: Line['kind'], uses: string[] = []): Line =>
  ({
    path,
    name: path,
    folder: '',
    kind,
    title: `T ${path}`,
    users: [],
    uses,
    draft: false,
  }) as unknown as Line;

const lines = [
  line('t1.xml', 'test', ['q1.xml', 's1.xml']),
  line('q1.xml', 'item', ['st.xml']),
  line('q2.xml', 'item'),
  line('st.xml', 'stimulus'),
  line('s1.xml', 'test', ['q3.xml']),
  line('q3.xml', 'item'),
  line('pic.png', 'picture'),
];
const index = { lines, byPath: new Map(lines.map((l) => [l.path, l])) } as unknown as PackageIndex;
const entry = (rule: string) => ({ rule }) as never;
const list = {
  groups: [
    { path: 'q1.xml', entries: [entry('ALT-01'), entry('PKG-01'), entry('AUTH-16')] },
    { path: 'st.xml', entries: [entry('ALT-01')] },
    { path: 'q2.xml', entries: [entry('PKG-01')] },
    { path: 't1.xml', entries: [entry('AUTH-09'), entry('PKG-01')] },
    { path: null, entries: [entry('ALT-01')] },
  ],
} as unknown as AttentionList;

describe('accessibility overview of the parts (properties-opbouw section 4)', () => {
  it('counts only the accessibility rules, per file', () => {
    const counts = accessibilityCounts(list);
    expect(counts.get('q1.xml')).toBe(2);
    expect(counts.get('st.xml')).toBe(1);
    expect(counts.has('q2.xml')).toBe(false);
  });

  it('a package lists every question and shared text, with zero where there is nothing', () => {
    const rows = partsOf(index, list, null);
    expect(rows.map((r) => [r.path, r.problems])).toEqual([
      ['t1.xml', 1],
      ['q1.xml', 2],
      ['q2.xml', 0],
      ['st.xml', 1],
      ['q3.xml', 0],
    ]);
  });

  it('a test lists what it reaches through its sections and the shared text of its questions', () => {
    const rows = partsOf(index, list, 't1.xml');
    // The test itself is a row because it has a problem of its own; s1.xml has none and is left out.
    expect(rows.map((r) => r.path)).toEqual(['t1.xml', 'q1.xml', 'st.xml', 'q3.xml']);
    expect(rows.find((r) => r.path === 'st.xml')?.kind).toBe('stimulus');
  });
});
