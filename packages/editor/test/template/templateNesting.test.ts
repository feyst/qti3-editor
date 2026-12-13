// A template block inside feedback and inside a template block (info§5.145; ASI 3.0.1
// FeedbackContentBodyDType and TemplateBlockContentBodyDType both list qti-template-block as
// TemplateBlockDType). In a rubric block the template block is not nested further: its content
// body (RubricBlockTemplateBlockContentBodyDType) has no template block.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { schema } from '../../src/page/schema';
import { nodeType } from '../../src/page/schemaAccess';
import { templateBlockPosition } from '../../src/template';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const wrap = (
  body: string,
): string => `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-template-declaration identifier="SHOW_a" cardinality="single" base-type="boolean"/>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;
const FB = (inner: string) =>
  `<qti-feedback-block outcome-identifier="FEEDBACK" identifier="x" show-hide="show"><qti-content-body>${inner}</qti-content-body></qti-feedback-block>`;
const TB = (inner: string) =>
  `<qti-template-block identifier="t1" template-identifier="SHOW_a" show-hide="show"><qti-content-body>${inner}</qti-content-body></qti-template-block>`;
const RB = (inner: string) =>
  `<qti-rubric-block use="instructions" view="scorer"><qti-content-body>${inner}</qti-content-body></qti-rubric-block>`;

function textPos(state: EditorState, text: string): number {
  let found = -1;
  state.doc.descendants((n, pos) => {
    if (n.isText && n.text === text && found < 0) found = pos;
    return found < 0;
  });
  if (found < 0) throw new Error(`no text ${text}`);
  return found;
}

const attrs = { identifier: 't2', 'template-identifier': 'SHOW_a', 'show-hide': 'hide' };

async function place(body: string, text: string): Promise<string> {
  const item = parseItem(wrap(body));
  const state = EditorState.create({ doc: initialDoc(item), schema });
  const at = templateBlockPosition(state.doc.resolve(textPos(state, text)));
  expect(at).not.toBeNull();
  const node = nodeType('template_block').create(attrs, nodeType('paragraph').create());
  const next = state.apply(state.tr.insert(at as number, node));
  const xml = serializeItem(writeItem(item, next.doc), { asiVersion: 'preserve' });
  const result = (await validateXsd({ item: xml }))['item'];
  expect({ errors: result?.errors }).toEqual({ errors: [] });
  return xml;
}

describe('info§5.145: a template block goes inside feedback and inside a template block', () => {
  it('[asi-3.0.1:qti-template-block[TemplateBlockDType] | asi-3.0.1:qti-content-body[FeedbackContentBodyDType]] inside a feedback block: in its content body, XSD-valid', async () => {
    const xml = await place(FB('<p>fb</p>'), 'fb');
    expect(xml).toMatch(
      /<qti-feedback-block[^>]*>\s*<qti-content-body>\s*<p>fb<\/p>\s*<qti-template-block[^>]*identifier="t2"[^>]*>\s*<qti-content-body>\s*<p\/>/,
    );
  });

  it('[asi-3.0.1:qti-template-block[TemplateBlockDType] | asi-3.0.1:qti-content-body[TemplateBlockContentBodyDType]] inside a template block: in its content body, XSD-valid', async () => {
    const xml = await place(TB('<p>tpl</p>'), 'tpl');
    expect(xml).toMatch(
      /<qti-template-block[^>]*identifier="t1"[^>]*>\s*<qti-content-body>\s*<p>tpl<\/p>\s*<qti-template-block[^>]*identifier="t2"/,
    );
  });

  it('inside a template block in a rubric block the new block goes in the rubric, not deeper', async () => {
    const xml = await place(RB(TB('<p>in</p>')), 'in');
    expect(xml).toMatch(
      /<qti-rubric-block[^>]*>\s*<qti-content-body>\s*<qti-template-block[^>]*identifier="t1"[^>]*>\s*<qti-content-body>\s*<p>in<\/p>\s*<\/qti-content-body>\s*<\/qti-template-block>\s*<qti-template-block[^>]*identifier="t2"/,
    );
  });

  it('an item that has them reads them as template blocks and writes them back unchanged', async () => {
    const item = parseItem(
      wrap(FB(`<p>a</p>${TB('<p>b</p>')}`) + TB(`<p>c</p>${TB('<p>d</p>')}${FB('<p>e</p>')}`)),
    );
    const doc = initialDoc(item);
    const kinds: string[] = [];
    doc.descendants((n) => {
      kinds.push(n.type.name);
      return true;
    });
    expect(kinds.filter((k) => k === 'template_block')).toHaveLength(3);
    expect(kinds).not.toContain('opaque_block');
    const xml = serializeItem(writeItem(item, doc), { asiVersion: 'preserve' });
    expect((xml.match(/<qti-template-block/g) ?? []).length).toBe(3);
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
  });
});
