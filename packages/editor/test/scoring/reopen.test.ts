import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { kindById } from '../../src/view/interactions';
import { initialDoc, writeItem } from '../../src/view/itemBridge';

/**
 * What the author chose about scoring is still there after saving and opening the item, and the next
 * change writes the same scoring as it would have without the save (ADR 0029 section 5).
 */

type Item = ReturnType<typeof writeItem>;
const base = () => createItem({ identifier: 'i1', title: 'T', lang: 'en' });

function node(kind: string, rid: string, key: string[], editor: Record<string, unknown>): PMNode {
  const made = kindById(kind)?.create(rid);
  if (!made) throw new Error(`no kind ${kind}`);
  const attrs = { xml: made.xml, key, editor };
  return kind === 'end-attempt'
    ? nodeType('paragraph').create(null, nodeType('interaction_inline').create(attrs))
    : nodeType('interaction').create(attrs);
}

const docOf = (nodes: PMNode[]): PMNode => {
  const doc = initialDoc(base());
  return doc.type.create(doc.attrs, nodes);
};
const saved = (nodes: PMNode[]): Item => parseItem(serializeItem(writeItem(base(), docOf(nodes))));

function stateOf(item: Item, rid: string): Record<string, unknown> {
  let state: Record<string, unknown> = {};
  initialDoc(item).descendants((n) => {
    const xml = n.attrs['xml'] as XmlElement | null | undefined;
    if (xml?.attributes['response-identifier'] === rid)
      state = n.attrs['editor'] as Record<string, unknown>;
    return true;
  });
  return state;
}

/** The reopened item with one more question at its end, written again. */
function withQuestion(item: Item, extra: PMNode): Item {
  const doc = initialDoc(item);
  const nodes: PMNode[] = [];
  doc.forEach((n) => nodes.push(n));
  return writeItem(item, doc.type.create(doc.attrs, [...nodes, extra]));
}

const parts = (item: Item, name: string) =>
  item.root.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);
const outcomes = (item: Item) =>
  parts(item, 'qti-outcome-declaration').map((o) => o.attributes['identifier']);
const rules = (item: Item) => JSON.stringify(parts(item, 'qti-response-processing'));

const CHOICE = (rid: string, editor = {}) => node('choice', rid, ['ChoiceA'], editor);

describe('the scoring choice of a reopened item', () => {
  it.each([
    ['extended-text', []],
    ['upload', []],
    ['choice', ['ChoiceA']],
    ['order', ['ChoiceA', 'ChoiceB', 'ChoiceC']],
  ])('%s: "not scored" stays, also when a question is added', (kind, key) => {
    const item = saved([node(kind, 'RESPONSE', key, { scoring: 'none' })]);
    expect(stateOf(item, 'RESPONSE')['scoring']).toBe('none');
    const more = withQuestion(item, CHOICE('RESPONSE_2'));
    expect(outcomes(more)).not.toContain('SCORE_RESPONSE');
    expect(rules(more)).toContain('"RESPONSE_2"');
    expect(rules(more)).not.toContain('"RESPONSE"');
  });

  it('"not scored" next to a scored question stays', () => {
    const item = saved([CHOICE('RESPONSE'), CHOICE('RESPONSE_2', { scoring: 'none' })]);
    expect(stateOf(item, 'RESPONSE')['scoring']).toBeUndefined();
    expect(stateOf(item, 'RESPONSE_2')['scoring']).toBe('none');
  });

  it('a scored question turned to "not scored" after opening stays so too', () => {
    const item = saved([CHOICE('RESPONSE')]);
    const doc = initialDoc(item);
    const off = writeItem(
      item,
      doc.type.create(doc.attrs, [CHOICE('RESPONSE', { scoring: 'none' })]),
    );
    expect(outcomes(off)).toEqual([]);
    expect(stateOf(off, 'RESPONSE')['scoring']).toBe('none');
  });

  it('a multiple choice question scored by a person keeps that and its points', () => {
    const item = saved([CHOICE('RESPONSE', { scoring: 'human', points: 4 })]);
    expect(stateOf(item, 'RESPONSE')).toMatchObject({ scoring: 'human', points: 4 });
  });

  it('a video next to a question a person scores does not become a scored question', () => {
    const item = saved([
      node('media', 'RESPONSE', [], {}),
      node('extended-text', 'RESPONSE_2', [], { points: 3 }),
    ]);
    expect(stateOf(item, 'RESPONSE')['scoring']).toBeUndefined();
    expect(stateOf(item, 'RESPONSE_2')['scoring']).toBe('human');
  });

  it('a question without a correct answer yet is not "not scored"', () => {
    const item = saved([CHOICE('RESPONSE'), node('choice', 'RESPONSE_2', [], {})]);
    expect(stateOf(item, 'RESPONSE_2')['scoring']).toBeUndefined();
  });
});
