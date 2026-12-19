// @vitest-environment jsdom
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { freeStringIdentifier, withAttr } from '../../src/view/interactions';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { editor, itemXml } from './textKinds.helpers';

const declarations = (item: ReturnType<typeof parseItem>) =>
  item.root.children
    .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-declaration')
    .map((d) => d.attributes['identifier']);

function interaction(page: ReturnType<typeof editor>['page']): { pos: number; xml: XmlElement } {
  const found: { pos: number; xml: XmlElement }[] = [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction_inline')
      found.push({ pos, xml: n.attrs['xml'] as XmlElement });
    return true;
  });
  const first = found[0];
  if (!first) throw new Error('no interaction');
  return first;
}

describe('text entry: Also keep raw text in (string-identifier)', () => {
  it('[info§5.162.3] on makes a second single string declaration, off removes both; XSD-valid', async () => {
    const { page } = editor(
      parseItem(
        itemXml(
          '<p>The leaves are <qti-text-entry-interaction response-identifier="RESPONSE"/></p>',
        ),
      ),
    );
    page.run('insert.interaction', { kind: 'text-entry' });
    const { pos, xml } = interaction(page);
    const id = freeStringIdentifier(page.currentItem().root, xml);
    expect(id).toBe('STRING');
    page.setNodeAttrs(pos, { xml: withAttr(xml, 'string-identifier', id) });
    const on = page.currentItem();
    expect(declarations(on)).toContain('STRING');
    const decl = on.root.children.find(
      (c) => c.kind === 'element' && c.attributes['identifier'] === 'STRING',
    ) as XmlElement;
    expect(decl.attributes['cardinality']).toBe('single');
    expect(decl.attributes['base-type']).toBe('string');
    const xmlText = serializeItem(on);
    expect(xmlText).toContain('string-identifier="STRING"');
    const result = await validateXsd({ item: xmlText });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);

    page.setNodeAttrs(pos, { xml: withAttr(interaction(page).xml, 'string-identifier', null) });
    // The first write only knew the interaction from before; the declaration goes with the attribute.
    const off = page.currentItem();
    expect(declarations(off)).not.toContain('STRING');
  });

  it('never the response identifier, never a taken one', () => {
    const { page } = editor(
      parseItem(
        itemXml(
          '<p>x <qti-text-entry-interaction response-identifier="STRING"/></p>',
          '<qti-response-declaration identifier="STRING" cardinality="single" base-type="string"/>',
        ),
      ),
    );
    const { xml } = interaction(page);
    expect(freeStringIdentifier(page.currentItem().root, xml)).toBe('STRING_2');
  });

  it('an imported item that has string-identifier is written back unchanged', () => {
    const original = parseItem(
      itemXml(
        '<p>x <qti-text-entry-interaction response-identifier="RESPONSE" string-identifier="RAW"/></p>',
        '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/><qti-response-declaration identifier="RAW" cardinality="single" base-type="string"/>',
      ),
    );
    const written = writeItem(original, initialDoc(original));
    expect(serializeItem(written)).toBe(serializeItem(original));
  });
});
