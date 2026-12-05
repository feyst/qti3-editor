import { parseItem, serializeItem, attributesOf } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import {
  attributeSection,
  editAttribute,
  elementNameOf,
  groupedRows,
  readAttribute,
  type AttributeHolder,
} from '../src/page/sharedAttributes';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

/** impl: info§5.2#Data_ARIABase (shared attributes), vocab§1.1.1.4 (keyshortcuts), ADR 0011, ADR 0016. */
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
 xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
 xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"
 identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">
 <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
 </qti-response-declaration>
 <qti-item-body>
  <p>Text <strong>bold</strong> <img src="a.png" alt="a"/></p>
  <ul><li>one</li></ul>
  <table><tbody><tr><th>h</th><td>c</td></tr></tbody></table>
  <video controls="controls"><source src="v.mp4" type="video/mp4"/></video>
  <audio controls="controls"><source src="a.mp3" type="audio/mpeg"/></audio>
  <qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
   <qti-simple-choice identifier="A">x</qti-simple-choice>
   <qti-simple-choice identifier="B">y</qti-simple-choice>
  </qti-choice-interaction>
 </qti-item-body>
 <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

const item = parseItem(ITEM);

type Finder = string | ((node: PMNode) => boolean);
const matches = (node: PMNode, f: Finder): boolean =>
  typeof f === 'string' ? node.type.name === f : f(node);

function find(doc: PMNode, f: Finder): { node: PMNode; pos: number } {
  let found: { node: PMNode; pos: number } | undefined;
  doc.descendants((node, pos) => {
    if (!found && matches(node, f)) found = { node, pos };
    return !found;
  });
  if (!found) throw new Error('no such node');
  return found;
}

const media = (name: string) => (n: PMNode) => n.type.name === 'media' && elementNameOf(n) === name;

/** Sets an attribute on the first match, as Properties does: the patch goes to `setNodeMarkup`. */
function setOn(doc: PMNode, f: Finder, name: string, value: string): PMNode {
  const { node, pos } = find(doc, f);
  const edit = editAttribute(node, name, value);
  if (!edit.ok) throw new Error(`${name}: ${edit.error}`);
  const state = EditorState.create({ doc });
  return state.apply(state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...edit.patch })).doc;
}

describe('elementNameOf', () => {
  const doc = initialDoc(item);
  it.each<[Finder, string]>([
    ['paragraph', 'p'],
    ['list_item', 'li'],
    ['table_cell', 'td'],
    ['table_header', 'th'],
    ['image', 'img'],
    ['interaction', 'qti-choice-interaction'],
    [media('video'), 'video'],
    [media('audio'), 'audio'],
  ])('maps %s to %s', (f, element) => {
    expect(elementNameOf(find(doc, f).node)).toBe(element);
  });
});

describe('attributeSection reads what the XSD says, with no table of its own', () => {
  const doc = initialDoc(item);
  it.each<[Finder, string]>([
    ['paragraph', 'p'],
    ['list_item', 'li'],
    ['table_cell', 'td'],
    ['table_header', 'th'],
    ['interaction', 'qti-choice-interaction'],
    [media('video'), 'video'],
    [media('audio'), 'audio'],
    ['image', 'img'],
  ])('%s: rows are the shared attributes of %s', (f, element) => {
    const section = attributeSection(find(doc, f).node);
    expect(section?.element).toBe(element);
    const offered = (attributesOf(element)?.shared ?? [])
      .filter((a) => a.offered && a.name !== 'xml:lang')
      .map((a) => a.name);
    const rows = section?.rows.map((r) => r.name) ?? [];
    for (const name of offered) expect(rows).toContain(name);
    expect(rows).toContain('id');
    expect(rows).toContain('class');
    expect(rows).toContain('aria-live');
    expect(rows).not.toContain('aria-keyshorts');
    expect(rows).not.toContain('xml:lang');
    expect(groupedRows(section?.rows ?? []).map((g) => g.group)).toEqual([
      ...new Set(section?.rows.map((r) => r.group)),
    ]);
  });

  it('puts aria-keyshortcuts of an empty element in data-qti-aria-keyshortcuts (ADR 0011)', () => {
    const img = find(doc, 'image').node;
    expect(attributeSection(img)?.rows.find((r) => r.name === 'aria-keyshortcuts')?.storedAs).toBe(
      'data-qti-aria-keyshortcuts',
    );
    const p = find(doc, 'paragraph').node;
    expect(attributeSection(p)?.rows.find((r) => r.name === 'aria-keyshortcuts')?.storedAs).toBe(
      'aria-keyshortcuts',
    );
    const next = setOn(doc, 'image', 'aria-keyshortcuts', 'Alt+K');
    const written = find(next, 'image').node;
    expect(written.attrs['data']).toEqual({ 'data-qti-aria-keyshortcuts': 'Alt+K' });
    expect(written.attrs['aria']).toEqual({});
    expect(readAttribute(written, 'aria-keyshortcuts')).toBe('Alt+K');
    // an `aria-keyshorts` that was read stays and is listed, but is never offered
    const typo: AttributeHolder = {
      type: { name: 'image' },
      attrs: { ...written.attrs, aria: { 'aria-keyshorts': 'x' } },
    };
    expect(attributeSection(typo)?.rows.find((r) => r.name === 'aria-keyshorts')).toMatchObject({
      offered: false,
      value: 'x',
    });
  });

  it('lists free data-* attributes and takes new ones only with a valid name', () => {
    const doc2 = setOn(doc, 'paragraph', 'data-extra', 'v');
    const p = find(doc2, 'paragraph').node;
    expect(attributeSection(p)?.data).toEqual([{ name: 'data-extra', value: 'v' }]);
    expect(editAttribute(p, 'data-Bad', 'v')).toEqual({ ok: false, error: 'invalid-data-name' });
    expect(editAttribute(p, 'nonsense', 'v')).toEqual({ ok: false, error: 'unknown-attribute' });
    expect(editAttribute(p, 'data-ssml', 'x')).toMatchObject({ ok: true });
  });

  it('checks the value with checkAttributeValue and removes with an empty value', () => {
    const p = find(doc, 'paragraph').node;
    expect(editAttribute(p, 'aria-live', 'loud')).toEqual({
      ok: false,
      error: 'invalid-enum-value',
    });
    expect(editAttribute(p, 'aria-hidden', 'maybe')).toEqual({
      ok: false,
      error: 'invalid-boolean',
    });
    expect(editAttribute(p, 'dir', 'up')).toEqual({ ok: false, error: 'invalid-enum-value' });
    expect(editAttribute(p, 'id', '1bad')).toEqual({ ok: false, error: 'invalid-identifier' });
    const set = setOn(doc, 'paragraph', 'aria-live', 'polite');
    expect(readAttribute(find(set, 'paragraph').node, 'aria-live')).toBe('polite');
    const cleared = setOn(set, 'paragraph', 'aria-live', '');
    expect(find(cleared, 'paragraph').node.attrs['aria']).toEqual({});
  });
});

describe('a shared attribute on each group is written and the XML is XSD-valid (ASI 3.0.1)', () => {
  const GROUPS: Array<[string, Finder, string, string]> = [
    ['interaction', 'interaction', 'class', 'qti-orientation-vertical'],
    ['interaction', 'interaction', 'aria-label', 'Pick one'],
    ['inline', 'image', 'data-ssml', '{"x":1}'],
    ['inline', 'image', 'aria-keyshortcuts', 'Alt+K'],
    ['li', 'list_item', 'aria-live', 'polite'],
    ['td', 'table_cell', 'dir', 'rtl'],
    ['th', 'table_header', 'id', 'head1'],
    ['video', media('video'), 'aria-label', 'Intro video'],
    ['audio', media('audio'), 'class', 'qti-hide'],
  ];
  it.each(GROUPS)('%s: %s %s', async (_group, f, name, value) => {
    const next = setOn(initialDoc(item), f, name, value);
    const xml = serializeItem(writeItem(item, next), { asiVersion: 'preserve' });
    const { node } = find(next, f);
    expect(readAttribute(node, name)).toBe(value);
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
    // reading it back gives the same value
    const again = find(initialDoc(parseItem(xml)), f).node;
    expect(readAttribute(again, name)).toBe(value);
  });
});

describe('the other storage forms', () => {
  it('a gap match part keeps its attributes in a record (xmlAttrs)', () => {
    const gap: AttributeHolder = {
      type: { name: 'gap' },
      attrs: { xmlAttrs: { identifier: 'G1' } },
    };
    expect(elementNameOf(gap)).toBe('qti-gap');
    const edit = editAttribute(gap, 'class', 'qti-x');
    expect(edit).toEqual({ ok: true, patch: { xmlAttrs: { identifier: 'G1', class: 'qti-x' } } });
    expect(readAttribute({ ...gap, attrs: { xmlAttrs: { class: 'qti-x' } } }, 'class')).toBe(
      'qti-x',
    );
  });

  it('a mark is an element of its own, with the common attributes', () => {
    const strong: AttributeHolder = {
      type: { name: 'strong' },
      isMark: true,
      attrs: { id: null, classes: [], aria: {}, data: {}, extra: {} },
    };
    expect(elementNameOf(strong)).toBe('strong');
    expect(editAttribute(strong, 'lang', 'nl')).toEqual({ ok: true, patch: { lang: 'nl' } });
    expect(editAttribute(strong, 'class', 'a b')).toEqual({
      ok: true,
      patch: { classes: ['a', 'b'] },
    });
    expect(attributeSection(strong)?.rows.map((r) => r.name)).toContain('dir');
  });

  it('gives no section for text or for an element the XSD does not know', () => {
    expect(attributeSection({ type: { name: 'text' }, attrs: {} })).toBeUndefined();
    expect(editAttribute({ type: { name: 'text' }, attrs: {} }, 'id', 'a')).toEqual({
      ok: false,
      error: 'unknown-attribute',
    });
  });
});
