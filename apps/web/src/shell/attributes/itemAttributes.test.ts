// Item › Attributes (ADR 0056): the attributes of qti-assessment-item (data-*) and of qti-item-body
// (id, class, label, xml:lang, dir, data-catalog-idref; info§4.2, info§5.43) as Properties edits
// them: through `editAttribute` on the element `XmlAttributes` shows, written back into the item
// (data-*) or the document node of the page (body), then serialised. Checked against the ASI 3.0.1
// XSD. The body has no `lang`, so its language is `xml:lang` (ADR 0016 §1).
import { attributeSection, editAttribute, initialDoc, writeItem } from '@qti3-editor/editor';
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it, vi } from 'vitest';
import {
  ITEM_GENERAL,
  bodyAttrs,
  bodyElement,
  itemElement,
  withItemData,
} from './itemAttributeEdits';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Bees" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Bees live in a hive.</p></qti-item-body>
  <qti-catalog-info><qti-catalog id="cat1"><qti-card support="keyword-translation"><qti-html-content>bee</qti-html-content></qti-card></qti-catalog></qti-catalog-info>
</qti-assessment-item>`);

vi.setConfig({ testTimeout: 120_000 });

/** Every item written below, checked against the XSD in the last test (one batch). */
const written: Record<string, string> = {};

async function xsdErrors(sources: Record<string, string>): Promise<string[]> {
  const path = new URL('../../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const result = await mod.validateXsd(sources);
  return Object.entries(result).flatMap(([k, r]) =>
    r.valid ? [] : [`${k}: ${r.errors.join('; ')}`],
  );
}

/** What one field of the section does: `editAttribute` on the shown element, the patch applied. */
function edit(element: XmlElement, name: string, value: string): XmlElement {
  const result = editAttribute(
    { type: { name: element.name }, attrs: { xml: element } },
    name,
    value,
  );
  if (!result.ok) throw new Error(`${name}: ${result.error}`);
  const next = result.patch['xml'] as XmlElement;
  return next;
}

const BODY_CASES: ReadonlyArray<[string, string, string]> = [
  ['id', 'intro', 'id="intro"'],
  ['class', 'wide calm', 'class="wide calm"'],
  ['label', 'Reading part', 'label="Reading part"'],
  ['xml:lang', 'nl', 'xml:lang="nl"'],
  ['dir', 'rtl', 'dir="rtl"'],
  ['data-catalog-idref', 'cat1', 'data-catalog-idref="cat1"'],
];

describe('Item › Attributes: UI to XML (info§4.1, info§5.79; asi-3.0.1)', () => {
  it('offers on the body the rows of the XSD, xml:lang among them, and nothing twice on the item', () => {
    const doc = initialDoc(ITEM);
    const body = attributeSection({
      type: { name: 'qti-item-body' },
      attrs: { xml: bodyElement(doc.attrs) },
    });
    expect(body?.rows.map((r) => r.name)).toEqual([
      'id',
      'class',
      'label',
      'xml:lang',
      'dir',
      'data-catalog-idref',
    ]);
    const item = attributeSection({
      type: { name: 'qti-assessment-item' },
      attrs: { xml: itemElement(ITEM) },
    });
    // label and xml:lang are in General; the section adds free data-*.
    expect(item?.rows.every((r) => ITEM_GENERAL.has(r.name))).toBe(true);
    expect(item?.dataAttributes).toBe(true);
  });

  for (const [name, value, expected] of BODY_CASES) {
    it(`asi-3.0.1:qti-item-body/@${name}: Attributes of the item body`, () => {
      const doc = initialDoc(ITEM);
      const next = edit(bodyElement(doc.attrs), name, value);
      const changed = doc.type.create({ ...doc.attrs, ...bodyAttrs(next) }, doc.content);
      const xml = serializeItem(writeItem(ITEM, changed));
      const tag = /<qti-item-body[^>]*>/.exec(xml)?.[0] ?? '';
      expect(tag).toContain(expected);
      written[`body-${name}`] = xml;
      // Empty takes it away again.
      const cleared = edit(next, name, '');
      const back = doc.type.create({ ...doc.attrs, ...bodyAttrs(cleared) }, doc.content);
      expect(/<qti-item-body[^>]*>/.exec(serializeItem(writeItem(ITEM, back)))?.[0]).toBe(
        '<qti-item-body>',
      );
    });
  }

  it('asi-3.0.1:qti-assessment-item/@data-*: Attributes of the item', () => {
    const next = edit(itemElement(ITEM), 'data-bank', 'biology-7');
    const item = withItemData(ITEM, next);
    const xml = serializeItem(item);
    expect(/<qti-assessment-item[^>]*>/.exec(xml)?.[0]).toContain('data-bank="biology-7"');
    // The other attributes of the item stay.
    expect(item.root.attributes['title']).toBe('Bees');
    expect(item.root.attributes['xml:lang']).toBe('en');
    written['item-data'] = xml;
    const gone = withItemData(item, edit(next, 'data-bank', ''));
    expect(gone.root.attributes['data-bank']).toBeUndefined();
    // A name that is not a data attribute is refused.
    expect(
      editAttribute(
        { type: { name: 'qti-assessment-item' }, attrs: { xml: itemElement(ITEM) } },
        'data-',
        'x',
      ).ok,
    ).toBe(false);
  });

  it('every item written above is valid against the XSD', async () => {
    expect(Object.keys(written).length).toBe(BODY_CASES.length + 1);
    expect(await xsdErrors(written)).toEqual([]);
  });
});
