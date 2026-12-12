// Template content inside a rubric block (info§5.120 "may contain template blocks", info§5.145
// qti-template-block, info§5.148 qti-template-inline; ASI 3.0.1 RubricBlockContentBodyDType). The
// refusals that stay: a rubric in a rubric (RUBRIC-01) and feedback in template content (SHOW-02).
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { canInsert } from '../../src/page/insertRules';
import { schema } from '../../src/page/schema';
import { nodeType } from '../../src/page/schemaAccess';
import { templateBlockPosition } from '../../src/template';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="SHOW_a" cardinality="single" base-type="boolean"/>
  <qti-item-body><p>Question</p>
    <qti-rubric-block use="instructions" view="scorer"><qti-content-body><p>Mark it.</p><p>Second line.</p></qti-content-body></qti-rubric-block>
  </qti-item-body>
</qti-assessment-item>`;
const READ = ITEM.replace(
  '<p>Mark it.</p>',
  '<qti-template-block identifier="t1" template-identifier="SHOW_a" show-hide="show"><qti-content-body><p>Only when a.</p></qti-content-body></qti-template-block><p>Mark it.</p>',
);

const written = (state: EditorState): string =>
  serializeItem(writeItem(parseItem(ITEM), state.doc), { asiVersion: 'preserve' });

function inRubricText(state: EditorState, text: string): number {
  let found = -1;
  state.doc.descendants((n, pos) => {
    if (n.isText && n.text === text && found < 0) found = pos;
    return found < 0;
  });
  if (found < 0) throw new Error(`no text ${text}`);
  return found;
}

describe('info§5.120, info§5.145: a template block goes inside a rubric block', () => {
  it('[asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType] | asi-3.0.1:qti-content-body[RubricBlockTemplateBlockContentBodyDType] | asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType]/@template-identifier | asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType]/@show-hide | asi-3.0.1:qti-template-block[RubricBlockTemplateBlockDType]/@identifier] is placed after the paragraph in the rubric, not after the rubric', async () => {
    const state = EditorState.create({ doc: initialDoc(parseItem(ITEM)), schema });
    const at = templateBlockPosition(state.doc.resolve(inRubricText(state, 'Mark it.')));
    expect(at).not.toBeNull();
    const type = nodeType('template_block');
    const attrs = { identifier: 't1', 'template-identifier': 'SHOW_a', 'show-hide': 'show' };
    const tr = state.tr.insert(at as number, type.create(attrs, nodeType('paragraph').create()));
    const xml = written(state.apply(tr));
    expect(xml).toMatch(
      /<qti-rubric-block[^>]*>\s*<qti-content-body>\s*<p>Mark it\.<\/p>\s*<qti-template-block[^>]*template-identifier="SHOW_a"[^>]*>\s*<qti-content-body>\s*<p\/>\s*<\/qti-content-body>\s*<\/qti-template-block>\s*<p>Second line\.<\/p>/,
    );
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
  });

  it('outside a rubric the block still goes after the top-level block', () => {
    const state = EditorState.create({ doc: initialDoc(parseItem(ITEM)), schema });
    const at = templateBlockPosition(state.doc.resolve(inRubricText(state, 'Question')));
    expect(at).toBe(state.doc.child(0).nodeSize);
  });

  it('an item that has one reads it as a template block and writes it back unchanged', async () => {
    const item = parseItem(READ);
    const doc = initialDoc(item);
    let kinds: string[] = [];
    doc.descendants((n) => {
      kinds.push(n.type.name);
      return true;
    });
    expect(kinds).toContain('template_block');
    expect(kinds).not.toContain('opaque_block');
    const xml = serializeItem(writeItem(item, doc), { asiVersion: 'preserve' });
    expect(xml).toMatch(
      /<qti-rubric-block[^>]*>\s*<qti-content-body>\s*<qti-template-block[^>]*template-identifier="SHOW_a"[^>]*>\s*<qti-content-body>\s*<p>Only when a\.<\/p>/,
    );
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
    kinds = [];
  });

  it('feedback and a rubric stay refused inside the template block and the rubric', () => {
    const tpl = nodeType('template_block').create(
      null,
      nodeType('paragraph').create(null, schema.text('t')),
    );
    const rubric = nodeType('rubric_block').create(null, tpl);
    const d = nodeType('doc').create(null, rubric);
    const $in = d.resolve(5);
    expect(canInsert('feedbackBlock', $in)).toMatchObject({ ok: false });
    expect(canInsert('rubricBlock', $in)).toMatchObject({ ok: false, ruleId: 'RUBRIC-01' });
  });
});

describe('info§5.120, info§5.148: template words inside a rubric block', () => {
  it('[asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType] | asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType]/@template-identifier | asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType]/@show-hide | asi-3.0.1:qti-template-inline[RubricBlockTemplateInlineDType]/@identifier] wraps words of a rubric paragraph and writes XSD-valid XML', async () => {
    const state = EditorState.create({ doc: initialDoc(parseItem(ITEM)), schema });
    const from = inRubricText(state, 'Mark it.');
    const type = nodeType('template_inline');
    const attrs = { identifier: 'w1', 'template-identifier': 'SHOW_a', 'show-hide': 'show' };
    const node = type.create(attrs, state.doc.slice(from, from + 4).content);
    const $from = state.doc.resolve(from);
    expect($from.parent.canReplaceWith($from.index(), $from.indexAfter(), type)).toBe(true);
    const tr = state.tr.replaceRangeWith(from, from + 4, node);
    tr.setSelection(TextSelection.near(tr.doc.resolve(from + 1)));
    const xml = written(state.apply(tr));
    expect(xml).toMatch(
      /<qti-rubric-block[^>]*>\s*<qti-content-body>\s*<p><qti-template-inline[^>]*template-identifier="SHOW_a"[^>]*>Mark<\/qti-template-inline> it\.<\/p>/,
    );
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
  });
});
