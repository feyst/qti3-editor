// @vitest-environment jsdom
// After a question is inserted the caret is where the teacher goes on typing (first-use walkthrough H3,
// interacties.md 4.2): in the first answer, gap, word to mark or field of the new question when the question
// is typed above, in the question field when the page has no text yet. Every kind of Insert › Question;
// e2e/insert-caret-all.spec.ts holds the same for three of them in a real browser.
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from './testing';

interface Kind {
  kind: string;
  /** What the dialog of the kind gives to the page. */
  args?: Record<string, unknown>;
  /** The question is made from a selected word of the text. */
  fromWord?: boolean;
  /** The class of the control that has the focus when the question is typed above. */
  above: string;
  /** The same when the page has no text yet; defaults to `above`. */
  empty?: string;
}

const PROMPT = 'qe-ix-prompt';
const PICTURE = { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 };
const graphic = (kind: string): Kind => ({ kind, args: PICTURE, above: 'qe-gx-prompt' });
const KINDS: Kind[] = [
  { kind: 'choice', above: 'qe-ix-text', empty: PROMPT },
  // On an empty page the question comes first: a line of the page above the answer box (H4).
  { kind: 'text-entry', above: 'qe-ix-text', empty: 'ProseMirror' },
  { kind: 'extended-text', above: PROMPT },
  { kind: 'inline-choice', above: 'qe-ix-text' },
  { kind: 'order', above: 'qe-ix-text', empty: PROMPT },
  { kind: 'match', above: 'qe-ix-text', empty: PROMPT },
  { kind: 'associate', above: 'qe-ix-text', empty: PROMPT },
  { kind: 'gap-match', fromWord: true, above: 'qe-gap' },
  { kind: 'hottext', fromWord: true, above: 'qe-hottext-word' },
  graphic('hotspot'),
  graphic('select-point'),
  graphic('position-object'),
  graphic('graphic-order'),
  graphic('graphic-associate'),
  graphic('graphic-gap-match'),
  { kind: 'pci', args: { module: 'mod/x.js', typeIdentifier: 'urn:x:y' }, above: PROMPT },
  { kind: 'drawing', args: PICTURE, above: PROMPT },
  { kind: 'upload', above: PROMPT },
  { kind: 'slider', above: PROMPT },
  { kind: 'end-attempt', above: 'qe-ix-sentence-input' },
];

const frames = async () => {
  for (let i = 0; i < 5; i += 1) await new Promise((r) => requestAnimationFrame(r));
};

afterEach(() => {
  document.body.replaceChildren();
});

async function insert(kind: Kind, text: string) {
  const { runtime } = createTestRuntime();
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const editor = runtime.controller.page.mount(id, host);
  if (!editor) throw new Error('no editor');
  const { view } = editor;
  if (text) {
    view.dispatch(view.state.tr.insertText(text, 1));
    const to = text.length + 1;
    const from = kind.fromWord ? to - 'green'.length : to;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
  }
  await frames();
  runtime.controller.page.run(id, 'insert.interaction', { kind: kind.kind, ...kind.args });
  await frames();
  const active = document.activeElement;
  return {
    className: active?.className ?? '',
    inPage: !!active?.closest('.ProseMirror, .qe-popover'),
  };
}

describe('the caret after Insert › Question', () => {
  for (const kind of KINDS) {
    it(`${kind.kind}: text above`, async () => {
      const at = await insert(kind, 'Which pigment makes a leaf green');
      expect(at.className).toContain(kind.above);
      expect(at.inPage).toBe(true);
    });
    if (kind.fromWord) continue; // made from a word: there is no empty-page case
    it(`${kind.kind}: empty page`, async () => {
      const at = await insert(kind, '');
      expect(at.className).toContain(kind.empty ?? kind.above);
    });
  }
});
