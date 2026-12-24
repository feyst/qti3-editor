// @vitest-environment jsdom
// Inserting a block while the cursor is in a part of a question (prompt, choice, gap text, the text of a gap match or
// hottext question) never splits the question: it is refused, or it goes after the question (info§5.58.1, §5.65,
// §5.30; editor rule NEST-01). A split question has two interactions with one response-identifier, which info§2.2.2.2
// forbids ("Each response variable declared may be bound to one and only one interaction"); the XSD does not check it
// (response-identifier is an NCName, there is no xs:unique). No interaction is ever put inside another (impl§3.3: "an
// interaction MUST NOT be nested or contained within any other interaction").
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { buildTable } from '../src/view/table';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditor, PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects = noRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();
Element.prototype.getClientRects = noRects;

const START = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="p" title="P" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <p>Start of the item</p>
  </qti-item-body>
</qti-assessment-item>`;

const QUESTIONS = new Set(['interaction', 'gap_match_interaction', 'hottext_interaction']);
const KINDS = [
  'choice',
  'order',
  'match',
  'associate',
  'gap-match',
  'hottext',
  'extended-text',
  'slider',
];
const PASTES = [
  '<p>Pasted <b>bold</b></p>',
  '<ul><li>one</li><li>two</li></ul>',
  '<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>',
  '<h2>Heading</h2><p>text</p>',
];

function open(): PageEditor {
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: noop,
    status: noop,
    onChange: noop,
    onSelection: noop,
    onPasteReport: noop,
    requestDialog: noop,
    requestBlockMenu: noop,
    requestLeave: noop,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(START),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

function withQuestion(kind: string): PageEditor {
  const page = open();
  const { view } = page;
  // In an empty paragraph after the first: a gap match or hottext question made there needs no selected word.
  const tr = view.state.tr.split(18);
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, 20)));
  if (kind === 'choice') page.run('insert.choice');
  else page.run('insert.interaction', { kind });
  if (questions(page) !== 1) throw new Error(`no ${kind} question`);
  return page;
}

/** Every interaction that has another interaction around it (impl§3.3), as `inner in outer`. */
function nested(page: PageEditor): string[] {
  const out: string[] = [];
  const { doc } = page.view.state;
  doc.descendants((node, pos) => {
    if (!node.type.name.includes('interaction')) return true;
    const $pos = doc.resolve(pos);
    for (let d = $pos.depth; d > 0; d -= 1)
      if ($pos.node(d).type.name.includes('interaction'))
        out.push(`${node.type.name} in ${$pos.node(d).type.name}`);
    return true;
  });
  return out;
}

function questions(page: PageEditor): number {
  let n = 0;
  page.view.state.doc.descendants((node) => {
    if (QUESTIONS.has(node.type.name)) n += 1;
    return !QUESTIONS.has(node.type.name);
  });
  return n;
}

/** The start of every text block inside the question: one cursor per part. */
function partsOf(page: PageEditor): { pos: number; part: string }[] {
  const out: { pos: number; part: string }[] = [];
  page.view.state.doc.descendants((node, pos, parent) => {
    if (node.inlineContent && parent && parent.type.name !== 'doc')
      out.push({ pos: pos + 1, part: `${parent.type.name}>${node.type.name}` });
    return true;
  });
  return out;
}

type Action = { name: string; adds: boolean; run: (page: PageEditor) => void };
const ACTIONS: Action[] = [
  {
    name: 'table',
    adds: false,
    run: (p) =>
      p.run('insert.table', { rows: 2, columns: 2, header: true, caption: '', bordered: false }),
  },
  { name: 'choice question', adds: true, run: (p) => p.run('insert.choice') },
  // Inline questions and feedback, at the cursor and on a selected word (the commands that make a gap,
  // a hottext or a text entry from a word).
  ...['text-entry', 'inline-choice', 'gap-match', 'hottext'].flatMap((kind) => [
    {
      name: `${kind} at the cursor`,
      adds: true,
      run: (p: PageEditor) => p.run('insert.interaction', { kind }),
    },
    {
      name: `${kind} on a word`,
      adds: true,
      run: (p: PageEditor) => {
        const { $from } = p.view.state.selection;
        const end = Math.min($from.end(), $from.pos + 4);
        if (end > $from.pos)
          p.view.dispatch(
            p.view.state.tr.setSelection(TextSelection.create(p.view.state.doc, $from.pos, end)),
          );
        p.run('insert.interaction', { kind });
      },
    },
  ]),
  { name: 'feedback inline', adds: false, run: (p) => p.run('insert.feedbackInline') },
  ...['gap-match', 'hottext', 'extended-text'].map((kind) => ({
    name: `${kind} question`,
    adds: true,
    run: (p: PageEditor) => p.run('insert.interaction', { kind }),
  })),
  {
    name: 'picture',
    adds: false,
    run: (p) => p.run('insert.image', { src: 'media/a.png', alt: 'A', decorative: false }),
  },
  { name: 'feedback block', adds: false, run: (p) => p.run('insert.feedbackBlock') },
  { name: 'collapsible', adds: false, run: (p) => p.run('insert.collapsible') },
  ...PASTES.map((html, i) => ({
    name: `paste ${String(i)}`,
    adds: false,
    run: (p: PageEditor) => {
      const event = {
        clipboardData: { getData: (t: string) => (t === 'text/html' ? html : '') },
        preventDefault: () => undefined,
      } as unknown as ClipboardEvent;
      for (const plugin of p.view.state.plugins)
        plugin.props.handlePaste?.call(plugin, p.view, event, null as never);
    },
  })),
];

describe('a block inserted in a part of a question does not split it, and no question goes inside another [info§2.2.2.2 | info§5.58.1 | info§5.65 | impl§3.3 | NEST-01]', () => {
  it('table, questions, picture, feedback, collapsible and paste in every part of every kind of question', () => {
    const split: string[] = [];
    for (const kind of KINDS) {
      const parts = partsOf(withQuestion(kind));
      for (const { pos, part } of parts)
        for (const action of ACTIONS) {
          const page = withQuestion(kind);
          const before = questions(page);
          const { view } = page;
          view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos)));
          try {
            action.run(page);
          } catch (e) {
            split.push(`${kind} ${part} ${action.name}: threw ${String(e)}`);
            page.destroy();
            continue;
          }
          for (const n of nested(page)) split.push(`${kind} ${part} ${action.name}: ${n}`);
          const after = questions(page);
          if (after > before + (action.adds ? 1 : 0))
            split.push(
              `${kind} ${part} ${action.name}: ${String(before)} -> ${String(after)} questions`,
            );
          page.destroy();
        }
    }
    expect(split).toEqual([]);
  }, 300_000);

  it('[info§5.58.1] a table with the cursor in a gap text goes after the question and Save is XSD-valid', async () => {
    const page = withQuestion('gap-match');
    const gapText = partsOf(page).find((p) => p.part.endsWith('>gap_text'));
    if (!gapText) throw new Error('no gap text');
    const { view } = page;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, gapText.pos)));
    expect(
      page.run('insert.table', { rows: 2, columns: 2, header: true, caption: '', bordered: false }),
    ).toEqual({ ok: true });
    const names: string[] = [];
    view.state.doc.forEach((n) => names.push(n.type.name));
    expect(names.slice(1, 3)).toEqual(['gap_match_interaction', 'table']);
    const saved = serializeItem(page.currentItem());
    const result = (await validateXsd({ x: saved }))['x'];
    expect(result?.errors ?? []).toEqual([]);
  }, 120_000);

  it('[info§5.58.1] a change that would split a question is not made, whatever made it', () => {
    const page = withQuestion('gap-match');
    const { view } = page;
    let word = -1;
    let sentence = -1;
    view.state.doc.descendants((node, pos) => {
      if (node.type.name === 'gap_text' && word < 0) word = pos;
      if (node.type.name === 'gm_paragraph' && sentence < 0) sentence = pos;
      return sentence < 0;
    });
    const before = view.state.doc;
    // Straight into the word bank, before its first word: no command chooses a place. (Between the
    // words and the sentence a table is a sentence, ADR 0070.)
    view.dispatch(view.state.tr.insert(word, buildTable(2, 2, false, '')));
    expect(view.state.doc.eq(before)).toBe(true);
    // A block that the question takes is still fine: a paragraph after the sentence.
    view.dispatch(view.state.tr.insertText('more', sentence + 1));
    expect(view.state.doc.eq(before)).toBe(false);
  });

  it('[impl§3.3] a question put inside another one by a change that no command makes is not made', () => {
    const page = withQuestion('gap-match');
    const { view } = page;
    let inSentence = -1;
    view.state.doc.descendants((node, pos) => {
      if (node.type.name === 'gm_paragraph' && inSentence < 0) inSentence = pos + 1;
      return inSentence < 0;
    });
    const before = view.state.doc;
    const textEntry = view.state.schema.nodes['interaction_inline']?.create({
      xml: {
        kind: 'element',
        name: 'qti-text-entry-interaction',
        attributes: { 'response-identifier': 'RESPONSE_NEW' },
        children: [],
        namespaces: {},
      },
    });
    if (!textEntry) throw new Error('no inline interaction');
    view.dispatch(view.state.tr.insert(inSentence, textEntry));
    expect(nested(page)).toEqual([]);
    expect(view.state.doc.eq(before)).toBe(true);
  });
});
