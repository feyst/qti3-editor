// What Undo and Redo say (WCAG 4.1.3): the blocks the step really changed, never one in between that
// stayed the same (web walkthrough 2026-12-25, L6: Replace all in two lines said "change to Table").
import { Schema, type Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { describeUndo } from '../src/view/undoText';

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*' },
    table: { group: 'block', content: 'paragraph+' },
    text: {},
  },
});
const p = (text: string) => schema.node('paragraph', null, text ? [schema.text(text)] : []);
const table = (text: string) => schema.node('table', null, [p(text)]);
const doc = (...blocks: PMNode[]) => schema.node('doc', null, blocks);
const t = (key: string, params?: Record<string, unknown>) =>
  `${key}${params ? JSON.stringify(params) : ''}`;

describe('describeUndo', () => {
  it('names typing in two lines as typing, not the table between them', () => {
    const before = doc(p('Rivers of the Netherlands'), table('River'), p('In the Netherlands?'));
    const after = doc(p('Rivers of the Holland'), table('River'), p('In the Holland?'));
    const said = describeUndo(t, 'redo', before, after, false);
    expect(said).toContain('editor.page.undo.typing');
    expect(said).not.toContain('table');
  });

  it('says in how many places when the step changed a line and a table', () => {
    const before = doc(p('Rivers'), table('River'), p('Same'));
    const after = doc(p('Streams'), table('Stream'), p('Same'));
    expect(describeUndo(t, 'undo', before, after, false)).toContain('editor.page.undo.changedMany');
  });

  it('keeps typing in one line as typing', () => {
    const said = describeUndo(t, 'undo', doc(p('a'), table('x')), doc(p('ab'), table('x')), false);
    expect(said).toContain('editor.page.undo.typing');
  });

  it('names a block that is back or gone', () => {
    expect(describeUndo(t, 'undo', doc(p('a')), doc(p('a'), table('x')), false)).toContain(
      'editor.page.undo.backNamed',
    );
    expect(describeUndo(t, 'undo', doc(p('a'), table('x')), doc(p('a')), false)).toContain(
      'editor.page.undo.goneNamed',
    );
  });
});
