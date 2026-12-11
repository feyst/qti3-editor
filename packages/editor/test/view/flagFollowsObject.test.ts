import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { schema } from '../../src/page/schema';
import { nodeType } from '../../src/page/schemaAccess';
import { AUTHOR } from '../../src/page/show';
import { createPageViewPlugin, pageViewKey, type PageFlag } from '../../src/view/decorations';

const interaction = () =>
  nodeType('interaction').create({
    xml: { kind: 'element', name: 'qti-choice-interaction', attributes: {}, children: [] },
  });

function stateWith(flags: PageFlag[]): EditorState {
  const doc = nodeType('doc').create(null, [nodeType('paragraph').create()]);
  const plugin = createPageViewPlugin(
    { situation: AUTHOR, margin: false, flags },
    { t: (key) => key, showEverything: () => undefined },
  );
  return EditorState.create({ schema, doc, plugins: [plugin] });
}

describe('a problem flag follows its object', () => {
  it('is not drawn on a new object that replaces the one it was about (no flash, ADR 0052)', () => {
    const state = stateWith([{ pos: 0, severity: 'error', text: 'There is nothing to show yet' }]);
    const next = state.apply(state.tr.replaceWith(0, state.doc.content.size, interaction()));
    expect(pageViewKey.getState(next)?.flags).toEqual([]);
  });

  it('moves with an object that stays when something is inserted before it', () => {
    const doc = nodeType('doc').create(null, [interaction()]);
    const plugin = createPageViewPlugin(
      { situation: AUTHOR, margin: false, flags: [{ pos: 0, severity: 'warning', text: 'empty' }] },
      { t: (key) => key, showEverything: () => undefined },
    );
    const state = EditorState.create({ schema, doc, plugins: [plugin] });
    const next = state.apply(state.tr.insert(0, nodeType('paragraph').create()));
    expect(pageViewKey.getState(next)?.flags?.map((f) => f.pos)).toEqual([2]);
  });
});
