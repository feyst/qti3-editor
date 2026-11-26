import { type Transaction, EditorState, NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import {
  deleteBlock,
  enterBlock,
  moveBlock,
  neighbourBlock,
  selectBlock,
} from '../src/page/blockModel';
import { nodeType } from '../src/page/schemaAccess';
import { schema } from '../src/page/schema';

const must = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('expected a value');
  return value;
};
const p = (text: string) => nodeType('paragraph').create(null, text ? schema.text(text) : null);
const doc = (...children: ReturnType<typeof p>[]) => nodeType('doc').create(null, children);
const stateAt = (d: ReturnType<typeof doc>, pos: number) =>
  EditorState.create({ doc: d, selection: TextSelection.create(d, pos) });
const apply = (state: EditorState, tr: Transaction | null | undefined) => state.apply(must(tr));
const selectedText = (state: EditorState) => {
  const { selection } = state;
  if (!(selection instanceof NodeSelection)) throw new Error('not a node selection');
  return selection.node.textContent;
};

describe('keyboard block model', () => {
  const d = doc(p('one'), p('two'), p('three'));

  it('Esc selects the top-level block around the cursor; Enter goes back into the text', () => {
    const state = stateAt(d, 7); // inside "two"
    const selected = apply(state, selectBlock(state));
    expect(selectedText(selected)).toBe('two');
    const text = apply(selected, enterBlock(selected));
    expect(text.selection).toBeInstanceOf(TextSelection);
    expect(text.selection.from).toBe(9); // end of "two"
  });

  it('arrows go to the neighbour and report the edges', () => {
    const start = stateAt(d, 2);
    const state = apply(start, selectBlock(start));
    expect(neighbourBlock(state, -1)).toEqual({ tr: null, edge: 'first' });
    expect(selectedText(apply(state, neighbourBlock(state, 1).tr))).toBe('two');
    const end = stateAt(d, 14);
    const last = apply(end, selectBlock(end));
    expect(neighbourBlock(last, 1).edge).toBe('last');
  });

  it('moves a block in one transaction and keeps the caret in it', () => {
    const state = stateAt(d, 7);
    const result = moveBlock(state, -1);
    if (!result?.moved) throw new Error('not moved');
    const next = state.apply(result.tr);
    expect(next.doc.textBetween(0, next.doc.content.size, '|')).toBe('two|one|three');
    expect(next.selection.$from.parent.textContent).toBe('two');
    expect(next.selection.from).toBe(2); // same offset in "two"
    expect(moveBlock(stateAt(d, 2), -1)).toEqual({ moved: false, edge: 'top' });
    expect(moveBlock(stateAt(d, 14), 1)).toEqual({ moved: false, edge: 'bottom' });
  });

  it('delete removes the selected block and selects the next one', () => {
    const start = stateAt(d, 7);
    const state = apply(start, selectBlock(start));
    const next = apply(state, must(deleteBlock(state)).tr);
    expect(next.doc.textBetween(0, next.doc.content.size, '|')).toBe('one|three');
    expect(selectedText(next)).toBe('three');
  });

  it('never deletes the last block', () => {
    const only = doc(p('x'));
    const start = stateAt(only, 1);
    expect(deleteBlock(apply(start, selectBlock(start)))).toBeNull();
  });
});
