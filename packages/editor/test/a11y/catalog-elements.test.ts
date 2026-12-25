// @vitest-environment jsdom
// Alternatives on the elements of the page that are not a paragraph or heading: `div`, `hr`, `pre`,
// inline feedback and template text (conf§3.3 feature I-14, Catalog Resources; info§5.26).
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import {
  catalogBlockAt,
  catalogRefCount,
  catalogUses,
  catalogWordTarget,
  linkCatalogBlock,
  linkCatalogWords,
  unlinkCatalog,
} from '../../src/a11y/catalogBody';
import { upsertCard } from '../../src/a11y/catalog';
import { catalogEntries } from '../../src/a11y/catalogMenu';
import { writeItem } from '../../src/view/itemBridge';
import '../../src/view/interactions';
import { validateXsd } from '../helpers';
import { harness } from '../view-commands/harness';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (body: string) =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en"><qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/><qti-template-declaration identifier="TV" cardinality="single" base-type="identifier"/><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  );

const CASES: [string, string, string][] = [
  ['div', 'section_block', '<div><p>Inside the box</p></div>'],
  ['hr', 'horizontal_rule', '<p>a</p><hr/>'],
  ['pre', 'code_block', '<pre>x = 1</pre>'],
  [
    'qti-feedback-inline',
    'feedback_inline',
    '<p>Text <qti-feedback-inline outcome-identifier="FB" identifier="A" show-hide="show">well done</qti-feedback-inline></p>',
  ],
  [
    'qti-template-inline',
    'template_inline',
    '<p>Text <qti-template-inline template-identifier="TV" identifier="A" show-hide="show">variant</qti-template-inline></p>',
  ],
];

const posOf = (h: ReturnType<typeof harness>, type: string): number => {
  let found = -1;
  h.view.state.doc.descendants((node, pos) => {
    if (found < 0 && node.type.name === type) found = pos;
    return true;
  });
  return found;
};

describe('alternatives on other elements of the page (conf§3.3, I-14)', () => {
  it.each(CASES)(
    '[conf§3.3 | info§5.26] %s: the reference is written on the element, XSD-valid, counted and removed (I-14)',
    async (element, type, body) => {
      const h = harness(item(body));
      const pos = posOf(h, type);
      const block = catalogBlockAt(h.view.state.doc, pos);
      expect(block?.type).toBe(type);
      expect(linkCatalogBlock(h.view, pos, 'alt-x')).toBe(true);
      const written = upsertCard(writeItem(h.item, h.view.state.doc), 'alt-x', {
        support: 'long-description',
        text: 'Described.',
      });
      if (!written) throw new Error('no card');
      const xml = serializeItem(written);
      expect(xml).toMatch(new RegExp(`<${element}( [^>]*)? data-catalog-idref="alt-x"`));
      expect((await validateXsd({ x: xml }))['x']?.errors ?? []).toEqual([]);
      expect(catalogRefCount(h.view.state.doc, 'alt-x')).toBe(1);
      expect(catalogUses(h.view.state.doc, 'alt-x').map((u) => u.kind)).toEqual(['block']);
      expect(unlinkCatalog(h.view, 'alt-x')).toBe(1);
      expect(serializeItem(writeItem(h.item, h.view.state.doc))).not.toContain(
        'data-catalog-idref',
      );
    },
  );

  it.each(CASES.filter(([element]) => element !== 'pre' && element !== 'hr'))(
    '[conf§3.3] %s: the menu inside it offers alternatives for the element (I-14)',
    (_element, type, body) => {
      const h = harness(item(body));
      const pos = posOf(h, type);
      h.view.dispatch(
        h.view.state.tr.setSelection(TextSelection.near(h.view.state.doc.resolve(pos + 1), 1)),
      );
      const env = { t: (k: string) => k, item: () => h.item, callbacks: {} } as never;
      const ids = catalogEntries(h.view, env, pos).map((e) => e.id);
      expect(ids).toContain('a11y.alternatives.around0');
    },
  );

  it.each(CASES.filter(([element]) => element === 'pre' || element === 'hr'))(
    '[conf§3.3] %s: selected, the menu offers alternatives for it (I-14)',
    (_element, type, body) => {
      const h = harness(item(body));
      const pos = posOf(h, type);
      h.view.dispatch(h.view.state.tr.setSelection(NodeSelection.create(h.view.state.doc, pos)));
      const env = { t: (k: string) => k, item: () => h.item, callbacks: {} } as never;
      expect(catalogEntries(h.view, env, pos).map((e) => e.id)).toEqual(['a11y.alternatives']);
    },
  );

  it('[conf§3.3] a word inside inline feedback can get a glossary entry and is counted once (I-14)', () => {
    const h = harness(item(CASES[3]?.[2] ?? ''));
    const pos = posOf(h, 'feedback_inline');
    h.view.dispatch(h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, pos + 2)));
    const word = catalogWordTarget(h.view.state);
    expect(word?.text).toBe('well');
    expect(linkCatalogWords(h.view, word ? [word] : [], 'alt-w')).toBe(1);
    expect(catalogRefCount(h.view.state.doc, 'alt-w')).toBe(1);
    expect(catalogUses(h.view.state.doc, 'alt-w').map((u) => u.kind)).toEqual(['word']);
    expect(unlinkCatalog(h.view, 'alt-w')).toBe(1);
    expect(catalogRefCount(h.view.state.doc, 'alt-w')).toBe(0);
  });

  it('[conf§3.3] no word alternatives in preformatted text: it cannot carry a span (I-14)', () => {
    const h = harness(item(CASES[2]?.[2] ?? ''));
    const pos = posOf(h, 'code_block');
    h.view.dispatch(h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, pos + 2)));
    expect(catalogWordTarget(h.view.state)).toBeNull();
  });
});
