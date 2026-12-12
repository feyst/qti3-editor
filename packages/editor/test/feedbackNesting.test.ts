// A feedback block inside feedback and inside a template block (info§5.43 qti-feedback-block,
// ASI 3.0.1 FeedbackBlockDType under FeedbackContentBodyDType, TemplateBlockFeedbackBlockDType
// under TemplateBlockContentBodyDType). SHOW-02 only forbids interactions there.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { canInsert } from '../src/page/insertRules';
import { schema } from '../src/page/schema';
import { nodeType } from '../src/page/schemaAccess';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const wrap = (
  body: string,
): string => `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>
  <qti-template-declaration identifier="SHOW_a" cardinality="single" base-type="boolean"/>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;
const FB = (inner: string) =>
  `<qti-feedback-block outcome-identifier="FEEDBACK" identifier="x" show-hide="show"><qti-content-body>${inner}</qti-content-body></qti-feedback-block>`;
const TB = (inner: string) =>
  `<qti-template-block identifier="t1" template-identifier="SHOW_a" show-hide="show"><qti-content-body>${inner}</qti-content-body></qti-template-block>`;

function textPos(state: EditorState, text: string): number {
  let found = -1;
  state.doc.descendants((n, pos) => {
    if (n.isText && n.text === text && found < 0) found = pos;
    return found < 0;
  });
  if (found < 0) throw new Error(`no text ${text}`);
  return found;
}

const feedbackAttrs = {
  'outcome-identifier': 'FEEDBACK',
  identifier: 'inner',
  'show-hide': 'hide',
};

async function insertAfterParagraph(body: string, text: string): Promise<string> {
  const item = parseItem(wrap(body));
  const state = EditorState.create({ doc: initialDoc(item), schema });
  const $in = state.doc.resolve(textPos(state, text));
  expect(canInsert('feedbackBlock', $in)).toEqual({ ok: true });
  const at = $in.after($in.depth);
  const node = nodeType('feedback_block').create(feedbackAttrs, nodeType('paragraph').create());
  const next = state.apply(state.tr.insert(at, node));
  const xml = serializeItem(writeItem(item, next.doc), { asiVersion: 'preserve' });
  const result = (await validateXsd({ item: xml }))['item'];
  expect({ errors: result?.errors }).toEqual({ errors: [] });
  return xml;
}

describe(`info§5.43, info§5.145: a feedback block goes inside a feedback block and a template block`, () => {
  it('[asi-3.0.1:qti-feedback-block[FeedbackBlockDType] | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType] | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@outcome-identifier | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@show-hide | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@identifier] inside a template block: written in its content body, XSD-valid', async () => {
    const xml = await insertAfterParagraph(TB('<p>tpl</p>'), 'tpl');
    expect(xml).toMatch(
      /<qti-template-block[^>]*>\s*<qti-content-body>\s*<p>tpl<\/p>\s*<qti-feedback-block[^>]*identifier="inner"[^>]*show-hide="hide"[^>]*>\s*<qti-content-body>\s*<p\/>/,
    );
    expect(xml).toMatch(/<qti-feedback-block[^>]*outcome-identifier="FEEDBACK"/);
  });

  it('[asi-3.0.1:qti-feedback-block[FeedbackBlockDType] | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType] | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@outcome-identifier | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@show-hide | asi-3.0.1:qti-feedback-block[TemplateBlockFeedbackBlockDType]/@identifier] inside a feedback block: written in its content body, XSD-valid', async () => {
    const xml = await insertAfterParagraph(FB('<p>fb</p>'), 'fb');
    expect(xml).toMatch(
      /<qti-feedback-block[^>]*>\s*<qti-content-body>\s*<p>fb<\/p>\s*<qti-feedback-block[^>]*identifier="inner"/,
    );
  });

  it('an item that has them reads them as feedback blocks and writes them back unchanged', async () => {
    const item = parseItem(wrap(FB(`<p>a</p>${FB('<p>b</p>')}`) + TB(`<p>c</p>${FB('<p>d</p>')}`)));
    const doc = initialDoc(item);
    const kinds: string[] = [];
    doc.descendants((n) => {
      kinds.push(n.type.name);
      return true;
    });
    expect(kinds.filter((k) => k === 'feedback_block')).toHaveLength(3);
    expect(kinds).not.toContain('opaque_block');
    const xml = serializeItem(writeItem(item, doc), { asiVersion: 'preserve' });
    expect((xml.match(/<qti-feedback-block/g) ?? []).length).toBe(3);
    const result = (await validateXsd({ item: xml }))['item'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
  });

  it('interactions stay refused in feedback and template content (SHOW-02)', () => {
    const state = EditorState.create({
      doc: initialDoc(parseItem(wrap(FB('<p>fb</p>')))),
      schema,
    });
    const $in = state.doc.resolve(textPos(state, 'fb'));
    expect(canInsert('blockInteraction', $in)).toMatchObject({ ok: false, ruleId: 'SHOW-02' });
    expect(canInsert('inlineInteraction', $in)).toMatchObject({ ok: false, ruleId: 'SHOW-02' });
  });

  it('feedback stays refused in a rubric block, also inside a template block in it (RUBRIC-01)', () => {
    const state = EditorState.create({
      doc: initialDoc(
        parseItem(
          wrap(
            `<qti-rubric-block use="instructions" view="scorer"><qti-content-body>${TB('<p>r</p>')}</qti-content-body></qti-rubric-block>`,
          ),
        ),
      ),
      schema,
    });
    const $in = state.doc.resolve(textPos(state, 'r'));
    expect(canInsert('feedbackBlock', $in)).toMatchObject({ ok: false, ruleId: 'RUBRIC-01' });
  });
});
