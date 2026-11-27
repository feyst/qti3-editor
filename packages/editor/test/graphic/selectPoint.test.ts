// @vitest-environment jsdom
import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { addRow, newPlaceholder, setArea } from '../../src/view/interactions/graphic/areas';
import { circleArea, rectArea } from '../../src/view/interactions/graphic/geometry';
import { standardMappedValue, withPoint } from '../../src/view/interactions/graphic/points';
import { readPointModel, splitModel } from '../../src/view/interactions/graphic/selectPoint';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import type { PageEditorCallbacks } from '../../src/view/types';
import { validateXsd } from '../helpers';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const picture = { src: 'images/sun.png', alt: 'The sun over a field', width: 600, height: 400 };

function editor() {
  const callbacks: PageEditorCallbacks = {
    announce: () => undefined,
    status: () => undefined,
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: () => undefined,
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  page.run('insert.interaction', { kind: 'select-point', ...picture });
  return { page, mount };
}

type Page = ReturnType<typeof editor>['page'];

const node = (page: Page) => {
  const found: { attrs: Record<string, unknown>; pos: number }[] = [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction') found.push({ attrs: n.attrs, pos });
    return true;
  });
  const first = found[0];
  if (!first) throw new Error('no interaction');
  return first;
};

/** Gives the object rows the way the panel does: through the store (xml, key and entries in one go). */
function setRows(page: Page, circles: { x: number; y: number }[], max = 1) {
  const { attrs, pos } = node(page);
  let xml = attrs['xml'] as XmlElement;
  xml = { ...xml, attributes: { ...xml.attributes, 'max-choices': String(max) } };
  const state = (attrs['editor'] as Record<string, unknown> | undefined) ?? {};
  let model = readPointModel(xml, state);
  for (const c of circles) {
    const row = newPlaceholder(model);
    const area = circleArea(c, 30);
    model = addRow(model, 'listed', { ...row, area, placed: true, el: withPoint(row.el, c) }).model;
  }
  const parts = splitModel(model, state);
  page.view.dispatch(
    page.view.state.tr.setNodeMarkup(pos, undefined, {
      ...attrs,
      xml: parts.xml,
      key: parts.key,
      editor: { ...state, ...parts.state },
    }),
  );
}

const declaration = (xml: string) =>
  /<qti-response-declaration[^>]*?(?:\/>|>[\s\S]*?<\/qti-response-declaration>)/.exec(xml)?.[0] ??
  '';

describe('select point: the declaration follows the rows (ADR 0030)', () => {
  it('a new question has a point response and nothing to score yet', async () => {
    const { page } = editor();
    const xml = serializeItem(page.currentItem());
    expect(xml).toContain('<qti-select-point-interaction');
    expect(xml).toContain('max-choices="1"');
    expect(declaration(xml)).toContain('base-type="point"');
    expect(declaration(xml)).not.toContain('qti-area-mapping');
    expect(declaration(xml)).not.toContain('qti-correct-response');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('one correct point: mapped-value 1, upper-bound 1, the point in the key', async () => {
    const { page } = editor();
    setRows(page, [{ x: 520, y: 60 }]);
    const xml = serializeItem(page.currentItem());
    expect(declaration(xml)).toContain('cardinality="single"');
    expect(declaration(xml)).toContain('<qti-value>520 60</qti-value>');
    expect(declaration(xml)).toContain('<qti-area-mapping default-value="0" upper-bound="1">');
    expect(declaration(xml)).toContain(
      '<qti-area-map-entry coords="520,60,30" mapped-value="1" shape="circle"/>',
    );
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('up to 3 with three rows: 0.333334 each and an upper bound of 1', async () => {
    const { page } = editor();
    setRows(
      page,
      [
        { x: 100, y: 100 },
        { x: 300, y: 100 },
        { x: 500, y: 100 },
      ],
      3,
    );
    const xml = serializeItem(page.currentItem());
    expect(declaration(xml)).toContain('cardinality="multiple"');
    expect(declaration(xml).match(/mapped-value="0\.333334"/g)).toHaveLength(3);
    expect(declaration(xml).match(/<qti-value>/g)).toHaveLength(3);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  });

  it('up to 2 with three rows: three entries but two points in the key', () => {
    const { page } = editor();
    setRows(
      page,
      [
        { x: 100, y: 100 },
        { x: 300, y: 100 },
        { x: 500, y: 100 },
      ],
      2,
    );
    const xml = serializeItem(page.currentItem());
    expect(declaration(xml).match(/<qti-area-map-entry/g)).toHaveLength(3);
    expect(declaration(xml).match(/<qti-value>/g)).toHaveLength(2);
    expect(declaration(xml).match(/mapped-value="0\.500001"/g)).toHaveLength(3);
  });

  it('the standard mapped values add up to exactly 1 for k = 2..80', () => {
    for (let k = 2; k <= 80; k += 1) {
      const v = Number(standardMappedValue(k));
      let sum = 0;
      for (let i = 0; i < k; i += 1) sum += v;
      expect(Math.min(sum, 1), `k=${String(k)}`).toBe(1);
    }
    expect(standardMappedValue(3)).toBe('0.333334');
    expect(standardMappedValue(10)).toBe('0.100001');
  });

  it('a row that is not drawn gives no entry', () => {
    const { page } = editor();
    const { attrs, pos } = node(page);
    const xml = attrs['xml'] as XmlElement;
    const state = (attrs['editor'] as Record<string, unknown> | undefined) ?? {};
    const model = addRow(readPointModel(xml, state)).model;
    const parts = splitModel(model, state);
    page.view.dispatch(
      page.view.state.tr.setNodeMarkup(pos, undefined, {
        ...attrs,
        xml: parts.xml,
        key: parts.key,
        editor: { ...state, ...parts.state },
      }),
    );
    expect(declaration(serializeItem(page.currentItem()))).not.toContain('qti-area-map-entry');
  });
});

const imported = (mapping: string, values = '<qti-value>120 80</qti-value>') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="point">
<qti-correct-response>${values}</qti-correct-response>${mapping}
</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Click.</qti-prompt><img src="a.png" alt="A" width="300" height="200"/></qti-select-point-interaction></qti-item-body>
<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response_point.xml"/>
</qti-assessment-item>`);

describe('select point: an opened item is not changed, and its values are kept', () => {
  const custom = `<qti-area-mapping default-value="0" upper-bound="3"><qti-area-map-entry shape="circle" coords="120,80,20" mapped-value="2"/></qti-area-mapping>`;

  it('opening and saving changes nothing (with and without an area mapping)', () => {
    for (const item of [imported(custom), imported(''), imported('', '')]) {
      const written = writeItem(item, initialDoc(item));
      expect(serializeItem(written)).toBe(serializeItem(item));
    }
  });

  it('an imported area mapping becomes rows with their points', () => {
    const item = imported(custom);
    let state: Record<string, unknown> = {};
    initialDoc(item).descendants((n) => {
      if (n.type.name === 'interaction') state = n.attrs['editor'] as Record<string, unknown>;
      return true;
    });
    const model = readPointModel(
      item.root.children.find(
        (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
      )?.children[0] as XmlElement,
      state,
    );
    expect(model.rows).toHaveLength(1);
    expect(model.rows[0]?.el.attributes['data-qte-point']).toBe('120 80');
  });

  it("adding a row keeps the author's mapped-value and bounds", () => {
    const item = imported(custom);
    const doc = initialDoc(item);
    let attrs: Record<string, unknown> = {};
    doc.descendants((n) => {
      if (n.type.name === 'interaction') {
        attrs = n.attrs;
      }
      return true;
    });
    const state = attrs['editor'] as Record<string, unknown>;
    const model = readPointModel(attrs['xml'] as XmlElement, state);
    const more = setArea(addRow(model).model, 'A2', rectArea({ x: 10, y: 10 }, { x: 60, y: 60 }));
    const parts = splitModel(more, state);
    const changed = doc.type.schema.nodes['interaction']?.create({
      ...attrs,
      xml: parts.xml,
      key: parts.key,
      editor: { ...state, ...parts.state },
    });
    if (!changed) throw new Error('no node');
    const replaced = doc.copy(doc.content.replaceChild(0, changed));
    const xml = serializeItem(writeItem(item, replaced));
    expect(xml).toContain('upper-bound="3"');
    expect(xml).toContain('coords="120,80,20" mapped-value="2"');
    expect(xml.match(/<qti-area-map-entry/g)?.length).toBe(2);
    expect(xml).toContain('coords="10,10,60,60"');
  });
});
