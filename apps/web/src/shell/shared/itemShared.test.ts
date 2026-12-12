import { Schema } from '@tiptap/pm/model';
import { EditorState, NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { selectedBlocks } from './itemShared';

// Three top-level blocks, as three element children of qti-item-body: h2, p, p.
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*' },
    heading: { group: 'block', content: 'text*' },
    text: {},
  },
});
const doc = schema.node('doc', null, [
  schema.node('heading', null, [schema.text('Spiders')]),
  schema.node('paragraph', null, [schema.text('Spiders spin webs.')]),
  schema.node('paragraph', null, [schema.text('Question 4')]),
]);
// Start of block i's content: 1 + the sizes of the blocks before it.
const start = (i: number) => {
  let pos = 1;
  for (let k = 0; k < i; k++) pos += doc.child(k).nodeSize;
  return pos;
};
const text = (from: number, to: number) =>
  EditorState.create({ doc, selection: TextSelection.create(doc, from, to) });

describe('selectedBlocks (ADR 0050 step 2b: Make shared text…)', () => {
  it('is empty for a cursor', () => {
    expect(selectedBlocks(text(start(1), start(1)))).toEqual([]);
  });
  it('takes the blocks the selection touches', () => {
    expect(selectedBlocks(text(start(0), start(1) + 3))).toEqual([0, 1]);
    expect(selectedBlocks(text(start(1) + 2, start(1) + 5))).toEqual([1]);
  });
  it('leaves out a block where the selection ends at its very start (Shift+Down)', () => {
    expect(selectedBlocks(text(start(0), start(1)))).toEqual([0]);
    expect(selectedBlocks(text(start(0), start(2)))).toEqual([0, 1]);
  });
  it('takes a selected block (Esc) as one block', () => {
    const state = EditorState.create({ doc, selection: NodeSelection.create(doc, start(1) - 1) });
    expect(selectedBlocks(state)).toEqual([1]);
  });
});
