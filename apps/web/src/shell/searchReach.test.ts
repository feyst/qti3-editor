import { SearchIndex, createI18n } from '@qti3-editor/ui';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import './editorTexts';
import { propertyHits } from './propertyHits';
import { KINDS } from './searchReach.data';

const i18n = createI18n();
const t = i18n.t.bind(i18n) as TFunction;

/** The first hit of a query with the cursor in a question of this kind. */
function first(element: string | null, query: string): string {
  const index = new SearchIndex();
  const hits = propertyHits(t, {
    here: element,
    nodeType: 'interaction',
    view: 'page',
    hasSelection: true,
  }).map((hit) => ({ ...hit, perform: () => undefined }));
  index.register({ id: 'properties', hits: () => hits });
  return index.search(query)[0]?.id ?? '';
}

describe('Alt+Q lands on the setting of the question at the cursor', () => {
  it.each(KINDS)("$kind: by the teacher's word and by the QTI name", ({ element, wants }) => {
    const misses = wants.flatMap(([word, attribute, controls, byName]) =>
      [word, byName ?? attribute.split('@')[1] ?? attribute].flatMap((query) => {
        const got = first(element, query);
        return controls.includes(got) ? [] : [`${attribute}: "${query}" gives ${got}`];
      }),
    );
    expect(misses).toEqual([]);
  });
});

describe('Alt+Q on the start of a word inside a QTI name', () => {
  const search = (query: string, view = 'test') => {
    const index = new SearchIndex();
    const hits = propertyHits(t, {
      here: null,
      nodeType: null,
      view,
      hasSelection: true,
    }).map((hit) => ({ ...hit, perform: () => undefined }));
    const replace = { id: 'edit.replace', kind: 'command' as const, label: 'Replace…' };
    index.register({ id: 'commands', hits: () => [{ ...replace, perform: () => undefined }] });
    index.register({ id: 'properties', hits: () => hits });
    return index.search(query);
  };
  const repeats = (query: string) =>
    search(query).findIndex((hit) => hit.qtiNames?.includes('with-replacement'));

  it('[asi-3.0.1:qti-selection/@with-replacement] "replacem" finds "with-replacement", and so does the whole word', () => {
    expect(repeats('replacem')).toBe(0);
    expect(repeats('replacement')).toBe(0);
    expect(repeats('with-replacement')).toBe(0);
  });

  it('[asi-3.0.1:qti-selection/@with-replacement] "Replace" gives the command first; a match inside a word gives nothing', () => {
    expect(search('Replace')[0]?.id).toBe('edit.replace');
    expect(repeats('Replace')).toBeGreaterThan(0);
    expect(repeats('placement')).toBe(-1);
  });

  it('[asi-3.0.1:qti-selection/@with-replacement] in an item "Replace" does not offer the setting of a test (web walkthrough W-L5)', () => {
    const inItem = (query: string) =>
      search(query, 'page').findIndex(
        (hit) => hit.qtiNames?.includes('with-replacement') || hit.id === 'test.withReplacement',
      );
    expect(search('Replace', 'page')[0]?.id).toBe('edit.replace');
    expect(inItem('Replace')).toBe(-1);
    // By its own words it is still found, greyed out, so the teacher learns where it is.
    expect(inItem('more than once')).toBeGreaterThanOrEqual(0);
  });
});
