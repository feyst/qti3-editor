import { describe, expect, it } from 'vitest';
import {
  ALL_CLASSES,
  CLASS_GROUPS,
  CURATED_CLASSES,
  classesFor,
  groupedClasses,
  searchClasses,
  suggestableClasses,
  toggleClass,
} from '../src/page/classes';

describe('class picker data', () => {
  it('has every vocabulary-class row, with pattern and doubt flags', () => {
    expect(ALL_CLASSES).toHaveLength(351);
    const pattern = ALL_CLASSES.filter((c) => c.pattern).map((c) => c.token);
    expect(pattern).toEqual(['qti-layout-col-*', 'qti-layout-offset-*']);
    expect(ALL_CLASSES.filter((c) => c.doubt)).toHaveLength(14);
  });

  it('puts every class in one of the ten groups', () => {
    for (const c of ALL_CLASSES) expect(CLASS_GROUPS).toContain(c.group);
    expect(groupedClasses().map((g) => g.group)).toEqual([...CLASS_GROUPS]);
  });

  it('curated list is about 14 entries, never doubtful, all from the matrix except visually-hidden and Key word', () => {
    expect(CURATED_CLASSES.length).toBeGreaterThanOrEqual(12);
    expect(CURATED_CLASSES.length).toBeLessThanOrEqual(16);
    const doubtful = new Set(ALL_CLASSES.filter((c) => c.doubt).map((c) => c.token));
    for (const c of CURATED_CLASSES) expect(doubtful.has(c.token)).toBe(false);
    expect(CURATED_CLASSES.filter((c) => !c.inVocabularyRows).map((c) => c.token)).toEqual([
      'qti-visually-hidden',
      'qti-keyword-emphasis',
    ]);
  });

  it('suggestions leave out doubtful tokens and patterns', () => {
    const tokens = suggestableClasses().map((c) => c.token);
    expect(tokens).not.toContain('qti-layout-col-*');
    expect(tokens).not.toContain('qti-list-style-type-hangul');
    expect(tokens).toContain('qti-align-left');
  });
});

describe('classesFor', () => {
  const tokens = (node: string) => classesFor(node).map((c) => c.token);
  it('cell alignment only on td and th', () => {
    expect(tokens('table_cell')).toContain('qti-valign-top');
    expect(tokens('paragraph')).not.toContain('qti-valign-top');
  });
  it('indent only on paragraphs', () => {
    expect(tokens('paragraph')).toContain('qti-text-indent-2');
    expect(tokens('heading')).not.toContain('qti-text-indent-2');
  });
  it('look and alignment on blocks, reading on everything', () => {
    expect(tokens('blockquote')).toContain('qti-well');
    expect(tokens('hard_break')).not.toContain('qti-well');
    expect(tokens('bullet_list')).toContain('qti-hidden');
  });
});

describe('toggleClass', () => {
  it('switches a class on and off', () => {
    expect(toggleClass([], 'qti-well')).toEqual(['qti-well']);
    expect(toggleClass(['qti-well'], 'qti-well')).toEqual([]);
  });
  it('alignment classes exclude each other and keep other classes', () => {
    expect(toggleClass(['my-own', 'qti-align-left', 'qti-well'], 'qti-align-right')).toEqual([
      'my-own',
      'qti-well',
      'qti-align-right',
    ]);
  });
  it('hidden and visually hidden exclude each other; valign is a separate group', () => {
    expect(toggleClass(['qti-hidden'], 'qti-visually-hidden')).toEqual(['qti-visually-hidden']);
    expect(toggleClass(['qti-align-left'], 'qti-valign-top')).toEqual([
      'qti-align-left',
      'qti-valign-top',
    ]);
  });
  it('does not change the input', () => {
    const input = ['qti-align-left'];
    toggleClass(input, 'qti-align-center');
    expect(input).toEqual(['qti-align-left']);
  });
});

describe('searchClasses', () => {
  it('finds by plain name and by token, best first', () => {
    expect(searchClasses('boxed')).toEqual([]);
    expect(searchClasses('well')[0]?.token).toBe('qti-well');
    expect(searchClasses('qti-align-center')[0]?.token).toBe('qti-align-center');
    expect(searchClasses('align center').some((c) => c.token === 'qti-align-center')).toBe(true);
  });
  it('keeps doubtful tokens in the full list, below fine ones', () => {
    const hits = searchClasses('hangul');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((c) => c.doubt)).toBe(true);
  });
  it('an empty query gives everything', () => {
    expect(searchClasses('')).toHaveLength(351);
  });
});
