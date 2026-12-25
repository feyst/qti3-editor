// @vitest-environment jsdom
// Alternatives for every kind of choice (ADR 0043; conf§3.3 feature I-14, Catalog Resources):
// `data-catalog-idref` on the choice itself, reached with Shift+F10.
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import {
  catalogRefCount,
  catalogRowAt,
  catalogUses,
  linkCatalogRow,
  unlinkCatalog,
} from '../../src/a11y/catalogBody';
import { upsertCard } from '../../src/a11y/catalog';
import { setLabel } from '../../src/view/interactions/inlineChoice';
import { writeItem } from '../../src/view/itemBridge';
import { menuEntries } from '../../src/view/interactions/menus';
import '../../src/view/interactions';
import { validateXsd } from '../helpers';
import { harness } from '../view-commands/harness';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (declaration: string, body: string) =>
  parseItem(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" ${declaration}/><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  );

const PIC = '<img src="map.png" alt="Map" width="200" height="100"/>';
const pair = (id: string, text: string) =>
  `<qti-simple-associable-choice identifier="${id}" match-max="1">${text}</qti-simple-associable-choice>`;
const MANY = 'cardinality="multiple" base-type="directedPair"';
const ONE = 'cardinality="single" base-type="identifier"';
const PAIRS = 'cardinality="multiple" base-type="pair"';

/** element, the identifier of the choice, declaration, body */
const CASES: [string, string, string, string][] = [
  [
    'qti-gap',
    'X',
    MANY,
    '<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="G1" match-max="1">winter</qti-gap-text><p>Snow falls in <qti-gap identifier="X"/>.</p></qti-gap-match-interaction>',
  ],
  [
    'qti-simple-associable-choice',
    'W',
    MANY,
    `<qti-match-interaction response-identifier="RESPONSE"><qti-simple-match-set>${pair('C', 'Cat')}</qti-simple-match-set><qti-simple-match-set>${pair('W', 'Water')}</qti-simple-match-set></qti-match-interaction>`,
  ],
  [
    'qti-inline-choice',
    'B',
    ONE,
    '<p>Choose <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-inline-choice identifier="A">one</qti-inline-choice><qti-inline-choice identifier="B">two</qti-inline-choice></qti-inline-choice-interaction>.</p>',
  ],
  [
    'qti-gap-text',
    'G1',
    MANY,
    '<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="G1" match-max="1">winter</qti-gap-text><p>Snow falls in <qti-gap identifier="X"/>.</p></qti-gap-match-interaction>',
  ],
  [
    'qti-gap-img',
    'N',
    MANY,
    `<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-img identifier="N" match-max="1">${PIC}</qti-gap-img><p>North is <qti-gap identifier="X"/>.</p></qti-gap-match-interaction>`,
  ],
  [
    'qti-hottext',
    'H',
    ONE,
    '<qti-hottext-interaction response-identifier="RESPONSE"><p>The <qti-hottext identifier="H">sun</qti-hottext> rises.</p></qti-hottext-interaction>',
  ],
  [
    'qti-hotspot-choice',
    'P',
    ONE,
    `<qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">${PIC}<qti-hotspot-choice identifier="P" shape="circle" coords="50,50,20"/></qti-hotspot-interaction>`,
  ],
  [
    'qti-associable-hotspot',
    'U',
    PAIRS,
    `<qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="1">${PIC}<qti-associable-hotspot identifier="U" shape="circle" coords="50,50,20" match-max="1"/><qti-associable-hotspot identifier="V" shape="circle" coords="150,50,20" match-max="1"/></qti-graphic-associate-interaction>`,
  ],
];

const TAGS: Record<string, string> = {
  'qti-simple-associable-choice': 'asi-3.0.1:qti-simple-associable-choice',
};

describe('alternatives on every kind of choice (conf§3.3, I-14)', () => {
  it.each(CASES)(
    '[conf§3.3 | info§5.26 | asi-3.0.1] %s: the reference is written on the choice, XSD-valid, read back and removed (I-14)',
    async (element, id, declaration, body) => {
      const h = harness(item(declaration, body));
      const rowPos = (): number => {
        let found = -1;
        h.view.state.doc.descendants((_node, pos) => {
          if (found < 0 && catalogRowAt(h.view.state.doc, pos, id)) found = pos;
        });
        return found;
      };
      const pos = rowPos();
      expect(pos, TAGS[element] ?? element).toBeGreaterThanOrEqual(0);
      expect(linkCatalogRow(h.view, pos, id, 'alt-1')).toBe(true);
      const written = upsertCard(writeItem(h.item, h.view.state.doc), 'alt-1', {
        support: 'sign-language',
        text: 'Signed.',
      });
      if (!written) throw new Error('no card');
      const xml = serializeItem(written);
      const tag = new RegExp(`<${element} [^>]*identifier="${id}"[^>]*>`).exec(xml)?.[0] ?? '';
      expect(tag).toContain('data-catalog-idref="alt-1"');
      expect((await validateXsd({ x: xml }))['x']?.errors ?? []).toEqual([]);
      // Round trip: what is read again is written the same.
      const again = harness(parseItem(xml));
      expect(serializeItem(writeItem(again.item, again.view.state.doc))).toBe(xml);
      expect(catalogRefCount(h.view.state.doc, 'alt-1')).toBe(1);
      expect(catalogUses(h.view.state.doc, 'alt-1')).toMatchObject([{ kind: 'row', rowId: id }]);
      expect(unlinkCatalog(h.view, 'alt-1')).toBe(1);
      expect(serializeItem(writeItem(h.item, h.view.state.doc))).not.toContain(
        'data-catalog-idref',
      );
    },
  );

  it.each([
    ['qti-gap-text', 'G1'],
    ['qti-gap-img', 'N'],
    ['qti-hottext', 'H'],
    ['qti-inline-choice', 'B'],
  ])('[conf§3.3] Shift+F10 offers Alternatives for %s (I-14)', (element, id) => {
    const found = CASES.find((c) => c[0] === element);
    if (!found) throw new Error(element);
    const [, , declaration, body] = found;
    const h = harness(item(declaration, body));
    const wanted = {
      'qti-gap-text': 'gap_text',
      'qti-gap-img': 'gap_img',
      'qti-hottext': 'hottext',
      'qti-inline-choice': 'interaction_inline',
    }[element];
    let at = -1;
    h.view.state.doc.descendants((node, pos) => {
      if (node.type.name === wanted) at = pos;
    });
    const entries = menuEntries(h.view, h.env, at, null).filter((e) =>
      e.id.startsWith('a11y.alternatives'),
    );
    expect(entries.length).toBeGreaterThan(0);
    entries.at(-1)?.run();
    expect(h.dialogs.at(-1)).toMatchObject({ kind: 'catalog', target: { kind: 'row', rowId: id } });
  });
});

describe('alternatives on the label of a dropdown (conf§3.3, I-14)', () => {
  const body =
    '<p>Choose <qti-inline-choice-interaction response-identifier="RESPONSE"><qti-label>Season</qti-label><qti-inline-choice identifier="A">one</qti-inline-choice><qti-inline-choice identifier="B">two</qti-inline-choice></qti-inline-choice-interaction>.</p>';
  const chip = () => {
    const h = harness(item(ONE, body));
    let pos = -1;
    h.view.state.doc.descendants((node, at) => {
      if (node.type.name === 'interaction_inline') pos = at;
      return true;
    });
    return { h, pos };
  };

  it('[conf§3.3 | info§5.26 | asi-3.0.1] qti-label: the reference is written on the label, XSD-valid, counted and removed (I-14)', async () => {
    const { h, pos } = chip();
    const env = { t: (k: string) => k, item: () => h.item, callbacks: {} } as never;
    expect(menuEntries(h.view, env, pos, null).map((e) => e.id)).toContain(
      'a11y.alternatives.qti-label',
    );
    expect(linkCatalogRow(h.view, pos, 'qti-label', 'alt-1')).toBe(true);
    const written = upsertCard(writeItem(h.item, h.view.state.doc), 'alt-1', {
      support: 'long-description',
      text: 'Described.',
    });
    if (!written) throw new Error('no card');
    const xml = serializeItem(written);
    expect(xml).toMatch(/<qti-label data-catalog-idref="alt-1">/);
    expect((await validateXsd({ x: xml }))['x']?.errors ?? []).toEqual([]);
    expect(catalogRefCount(h.view.state.doc, 'alt-1')).toBe(1);
    expect(catalogUses(h.view.state.doc, 'alt-1')).toMatchObject([
      { kind: 'row', element: 'qti-label', text: 'Season' },
    ]);
    expect(unlinkCatalog(h.view, 'alt-1')).toBe(1);
  });

  it('[conf§3.3] typing another label keeps its alternatives (I-14)', () => {
    const { h, pos } = chip();
    linkCatalogRow(h.view, pos, 'qti-label', 'alt-1');
    const xml = h.view.state.doc.nodeAt(pos)?.attrs['xml'] as XmlElement;
    expect(JSON.stringify(setLabel(xml, 'Time of year'))).toContain('"data-catalog-idref":"alt-1"');
  });
});
