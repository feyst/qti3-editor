import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { kindById } from '../../src/view/interactions';
import { initialDoc, writeItem } from '../../src/view/itemBridge';

/** An item with a hint button is adaptive; its scoring still follows its questions (ADR 0029 section 2a). */

type Item = ReturnType<typeof writeItem>;
const base = () => createItem({ identifier: 'i1', title: 'T', lang: 'en' });
const xmlOf = (kind: string, rid: string) => {
  const made = kindById(kind)?.create(rid);
  if (!made) throw new Error(`no kind ${kind}`);
  return made.xml;
};
const choice = (rid: string) =>
  nodeType('interaction').create({ xml: xmlOf('choice', rid), key: ['ChoiceA'], editor: {} });
const hint = () =>
  nodeType('paragraph').create(
    null,
    nodeType('interaction_inline').create({
      xml: xmlOf('end-attempt', 'HINTREQUEST'),
      key: null,
      editor: { adaptive: true },
    }),
  );

const element = (item: Item, name: string, id?: string) =>
  item.root.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      c.name === name &&
      (id === undefined || c.attributes['identifier'] === id),
  );
const scored = (item: Item) =>
  [...serializeItem(item).matchAll(/<qti-correct identifier="([^"]+)"/g)].map((m) => m[1]);
const maximum = (item: Item) =>
  element(item, 'qti-outcome-declaration', 'SCORE')?.attributes['normal-maximum'];

const opened = (): Item => {
  const doc = initialDoc(base());
  const item = writeItem(base(), doc.type.create(doc.attrs, [choice('RESPONSE'), hint()]));
  return parseItem(serializeItem(item));
};
const edit = (item: Item, change: (nodes: PMNode[]) => PMNode[]): Item => {
  const doc = initialDoc(item);
  const nodes: PMNode[] = [];
  doc.forEach((n) => nodes.push(n));
  return writeItem(item, doc.type.create(doc.attrs, change(nodes)));
};

describe('the scoring of a reopened item with a hint button', () => {
  it('starts as an adaptive item with one scored question', () => {
    expect(opened().root.attributes['adaptive']).toBe('true');
    expect(scored(opened())).toEqual(['RESPONSE']);
  });

  it('a question that is added gets its rule and its point', () => {
    const more = edit(opened(), (nodes) => [...nodes, choice('RESPONSE_2')]);
    expect(scored(more)).toEqual(['RESPONSE', 'RESPONSE_2']);
    expect(maximum(more)).toBe('2');
  });

  it('a question that is deleted takes its rule along', () => {
    const two = edit(opened(), (nodes) => [...nodes, choice('RESPONSE_2')]);
    const again = parseItem(serializeItem(two));
    const one = edit(again, (nodes) => nodes.slice(1));
    expect(scored(one)).toEqual(['RESPONSE_2']);
    expect(maximum(one)).toBe('1');
  });

  it("an author's own completion rule is not written again", () => {
    const own = serializeItem(opened()).replace(
      /<qti-or>\s*<qti-is-null>\s*<qti-variable identifier="HINTREQUEST"\/>[\s\S]*?<\/qti-or>|<qti-base-value base-type="boolean">true<\/qti-base-value>/,
      '<qti-gte><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-gte>',
    );
    expect(own).toContain('<qti-gte>');
    const item = parseItem(own);
    const more = edit(item, (nodes) => [...nodes, choice('RESPONSE_2')]);
    expect(element(more, 'qti-response-processing')).toEqual(
      element(item, 'qti-response-processing'),
    );
  });
});
