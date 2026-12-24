import type { Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { canInsert, INSERT_REASONS, type InsertKind } from '../src/page/insertRules';
import { schema } from '../src/page/schema';
import { markType, nodeType } from '../src/page/schemaAccess';

const para = (text = 'x') => nodeType('paragraph').create(null, schema.text(text));
const doc = (...content: PMNode[]) => nodeType('doc').create(null, content);

/** Position inside the first text node of the document (a cursor in that text). */
function inText(root: PMNode, which = 0): number {
  let seen = 0;
  let found = -1;
  root.descendants((node, pos) => {
    if (node.isText && found < 0 && seen++ === which) found = pos + 1;
    return found < 0;
  });
  if (found < 0) throw new Error('no text');
  return found;
}
const check = (kind: InsertKind, root: PMNode, which = 0) =>
  canInsert(kind, root.resolve(inText(root, which)));
const ok = { ok: true };

const KINDS: InsertKind[] = [
  'blockInteraction',
  'inlineInteraction',
  'feedbackBlock',
  'rubricBlock',
  'formula',
  'image',
];

describe('top level, paragraphs and headings', () => {
  const d = doc(para('a'), nodeType('heading').create({ level: 2 }, schema.text('h')));
  it('allows everything', () => {
    for (const kind of KINDS) {
      expect(check(kind, d), kind).toEqual(ok);
      expect(check(kind, d, 1), kind).toEqual(ok);
    }
  });
});

describe('li, td/th, dd, div', () => {
  const list = doc(
    nodeType('bullet_list').create(null, nodeType('list_item').create(null, para('item'))),
  );
  const table = doc(
    nodeType('table').create(
      null,
      nodeType('table_body').create(
        null,
        nodeType('table_row').create(null, nodeType('table_cell').create(null, para('cell'))),
      ),
    ),
  );
  const section = doc(nodeType('section_block').create(null, para('in div')));
  it('allows questions, feedback, formula and picture', () => {
    for (const d of [list, table, section]) {
      for (const kind of [
        'blockInteraction',
        'inlineInteraction',
        'feedbackBlock',
        'formula',
        'image',
      ] as InsertKind[]) {
        expect(check(kind, d), kind).toEqual(ok);
      }
    }
  });
  it('refuses a rubric with RUBRIC-01 and offers to insert after the container', () => {
    const r = check('rubricBlock', list);
    expect(r).toMatchObject({
      ok: false,
      ruleId: 'RUBRIC-01',
      alternative: { kind: 'afterBlock', block: 'bullet_list' },
    });
    expect(check('rubricBlock', table)).toMatchObject({
      ok: false,
      ruleId: 'RUBRIC-01',
      alternative: { block: 'table' },
    });
    expect(check('rubricBlock', section)).toMatchObject({ ok: false, ruleId: 'RUBRIC-01' });
  });
});

describe('blockquote, figure, details, bdi', () => {
  const quote = doc(nodeType('blockquote').create(null, para('quote')));
  const figure = doc(nodeType('figure').create(null, para('fig')));
  const details = doc(
    nodeType('details').create(null, [
      nodeType('summary').create(null, schema.text('s')),
      para('body'),
    ]),
  );
  it('refuses questions and feedback with NEST-01 and offers "after the quote"', () => {
    for (const kind of ['blockInteraction', 'feedbackBlock', 'rubricBlock'] as InsertKind[]) {
      expect(check(kind, quote), kind).toMatchObject({ ok: false });
    }
    // The schema lets a paragraph in a quote hold an inline interaction (checked with the XSD).
    expect(check('inlineInteraction', quote)).toEqual(ok);
    expect(check('blockInteraction', quote)).toEqual({
      ok: false,
      ruleId: 'NEST-01',
      reasonKey: 'editor.page.insert.reason.inQuote',
      alternative: {
        kind: 'afterBlock',
        reasonKey: 'editor.page.insert.alternative.afterQuote',
        block: 'blockquote',
        depth: 1,
      },
    });
    expect(check('blockInteraction', figure)).toMatchObject({
      ok: false,
      alternative: { block: 'figure' },
    });
    expect(check('feedbackBlock', details, 1)).toMatchObject({
      ok: false,
      alternative: { block: 'details' },
    });
  });
  it('allows a formula and a picture inside a paragraph there', () => {
    expect(check('formula', quote)).toEqual(ok);
    expect(check('image', quote)).toEqual(ok);
    expect(check('formula', figure)).toEqual(ok);
  });
  it('refuses inside bdi text', () => {
    const bdi = markType('bdi').create();
    const d = doc(nodeType('paragraph').create(null, schema.text('abc', [bdi])));
    // a cursor inside marked text carries the mark
    expect(canInsert('blockInteraction', d.resolve(3))).toMatchObject({
      ok: false,
      ruleId: 'NEST-01',
    });
    expect(canInsert('formula', d.resolve(3))).toMatchObject({ ok: false });
    expect(canInsert('image', d.resolve(3))).toEqual(ok);
  });
});

describe('prompt and choices (design step 3)', () => {
  const d = doc(para('a'));
  it('refuses with NEST-01, allows formula and picture', () => {
    for (const flag of [{ inPrompt: true }, { inChoice: true }]) {
      for (const kind of [
        'blockInteraction',
        'inlineInteraction',
        'feedbackBlock',
      ] as InsertKind[]) {
        // The schema lets an answer hold feedback (qti-feedback-block in qti-simple-choice).
        if (kind === 'feedbackBlock' && 'inChoice' in flag) {
          expect(canInsert(kind, d.resolve(2), flag)).toEqual(ok);
          continue;
        }
        expect(canInsert(kind, d.resolve(2), flag)).toMatchObject({
          ok: false,
          ruleId: 'NEST-01',
          alternative: { reasonKey: 'editor.page.insert.alternative.afterQuestion' },
        });
      }
      expect(canInsert('rubricBlock', d.resolve(2), flag)).toMatchObject({
        ok: false,
        ruleId: 'RUBRIC-01',
      });
      expect(canInsert('formula', d.resolve(2), flag)).toEqual(ok);
      expect(canInsert('image', d.resolve(2), flag)).toEqual(ok);
    }
  });
});

describe('feedback, template and rubric content', () => {
  const feedback = doc(nodeType('feedback_block').create(null, para('fb')));
  const template = doc(nodeType('template_block').create(null, para('tpl')));
  const rubric = doc(nodeType('rubric_block').create(null, para('rb')));
  const inlineFeedback = doc(
    nodeType('paragraph').create(
      null,
      nodeType('feedback_inline').create(null, schema.text('inl')),
    ),
  );
  it('feedback and template: feedback, formula and picture; no questions (SHOW-02)', () => {
    for (const d of [feedback, template]) {
      for (const kind of ['blockInteraction', 'inlineInteraction'] as InsertKind[]) {
        expect(check(kind, d), kind).toMatchObject({ ok: false, ruleId: 'SHOW-02' });
      }
      // Feedback may stand in feedback and in template content (ASI 3.0.1 FeedbackContentBodyDType,
      // TemplateBlockContentBodyDType); SHOW-02 is about interactions.
      expect(check('feedbackBlock', d), 'feedbackBlock').toEqual(ok);
      expect(check('rubricBlock', d)).toMatchObject({ ok: false, ruleId: 'RUBRIC-01' });
      expect(check('formula', d)).toEqual(ok);
      expect(check('image', d)).toEqual(ok);
    }
    expect(check('inlineInteraction', inlineFeedback)).toMatchObject({
      ok: false,
      ruleId: 'SHOW-02',
    });
    // Inside feedback words (inline) a block of feedback has no place.
    expect(check('feedbackBlock', inlineFeedback)).toMatchObject({ ok: false, ruleId: 'SHOW-02' });
    expect(check('formula', inlineFeedback)).toEqual(ok);
  });
  it('rubric: RUBRIC-01 for everything except formula and picture', () => {
    for (const kind of [
      'blockInteraction',
      'inlineInteraction',
      'feedbackBlock',
      'rubricBlock',
    ] as InsertKind[]) {
      expect(check(kind, rubric), kind).toMatchObject({ ok: false, ruleId: 'RUBRIC-01' });
    }
    expect(check('formula', rubric)).toEqual(ok);
    expect(check('image', rubric)).toEqual(ok);
  });
});

describe('caption, figcaption, summary', () => {
  const table = doc(
    nodeType('table').create(null, [
      nodeType('table_caption').create(null, para('cap')),
      nodeType('table_body').create(
        null,
        nodeType('table_row').create(null, nodeType('table_cell').create(null, para('c'))),
      ),
    ]),
  );
  const details = doc(
    nodeType('details').create(null, [
      nodeType('summary').create(null, schema.text('sum')),
      para('b'),
    ]),
  );
  const figure = doc(
    nodeType('figure').create(null, [para('f'), nodeType('figcaption').create(null, para('fc'))]),
  );
  // ADR 0068: caption and figcaption hold flow content (the XSD gives them what a `td` has); only a summary is text.
  it('a summary allows only text, a picture and no formula; a caption and a figcaption take blocks', () => {
    expect(check('blockInteraction', table)).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.insert.reason.questionInCaption',
    });
    expect(check('inlineInteraction', figure, 1)).toMatchObject({
      ok: false,
      reasonKey: 'editor.page.insert.reason.questionInCaption',
    });
    expect(check('feedbackBlock', figure, 1)).toEqual(ok);
    expect(check('rubricBlock', details)).toMatchObject({ ok: false });
    expect(check('formula', table)).toEqual(ok);
    expect(check('formula', figure, 1)).toEqual(ok);
    expect(check('formula', details)).toMatchObject({ ok: false });
    expect(check('image', details)).toEqual(ok);
  });
});

describe('reasons', () => {
  it('has English text for every reason key used', () => {
    for (const [key, text] of Object.entries(INSERT_REASONS)) {
      expect(key.startsWith('editor.page.insert.')).toBe(true);
      expect(text.length).toBeGreaterThan(5);
    }
  });
});

describe('an included file (xi:include, info§6.4.23)', () => {
  const quote = doc(nodeType('blockquote').create(null, para('quote')));
  const plain = doc(para('text'));

  it('cannot go as a block inside a quote; it offers to go after it', () => {
    const r = check('includeBlock', quote);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reasonKey).toBe('editor.page.insert.reason.includeNotHere');
    expect(!r.ok && r.alternative?.block).toBe('blockquote');
  });

  it('may stand in the text of a quote, and anywhere in a plain paragraph', () => {
    expect(check('includeInline', quote).ok).toBe(true);
    expect(check('includeBlock', plain).ok).toBe(true);
    expect(check('include', plain).ok).toBe(true);
    expect(check('include', quote).ok).toBe(true);
  });
});

describe('inside the text of a hottext or gap match question', () => {
  const hottext = doc(
    nodeType('hottext_interaction').create(
      { xml: { kind: 'element', name: 'qti-hottext-interaction', attributes: {}, children: [] } },
      para('some words'),
    ),
  );
  it('refuses an inline interaction, with the way out: after the question', () => {
    const r = check('inlineInteraction', hottext);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reasonKey).toBe('editor.page.insert.reason.inQuestionPart');
    expect(!r.ok && r.alternative?.block).toBe('hottext_interaction');
  });

  it('a block interaction is fine: it goes after the question', () => {
    expect(check('blockInteraction', hottext).ok).toBe(true);
  });
});
