import { answerOptionsOf } from '@qti3-editor/editor';
import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';

/** The longest answer text said in the margin; a longer one is cut at a word. */
const LONGEST = 48;

const clean = (text: string): string => {
  const one = text.replace(/\s+/g, ' ').trim();
  if (one.length <= LONGEST) return one;
  const cut = one.slice(0, LONGEST);
  const at = cut.lastIndexOf(' ');
  return `${cut.slice(0, at > 0 ? at : LONGEST)}…`;
};

/**
 * An order question has no points per answer, so the scoring has no list for it. Its answers are written
 * as those of the question named here.
 */
const LIKE: Readonly<Record<string, string>> = {
  'qti-order-interaction': 'qti-choice-interaction',
  'qti-graphic-order-interaction': 'qti-hotspot-interaction',
};

/** The identifiers of the answers of an interaction, with the words a student reads for each. */
function choiceTexts(root: XmlElement, responseId: string): Map<string, string> {
  const out = new Map<string, string>();
  const find = (el: XmlElement): XmlElement | undefined =>
    el.attributes['response-identifier'] === responseId && el.name.endsWith('-interaction')
      ? el
      : el.children.flatMap((c) => (c.kind === 'element' ? [find(c)] : [])).find((x) => x);
  const interaction = find(root);
  if (!interaction) return out;
  // The editor's own list of answers (scoring); a pair says its halves.
  for (const o of answerOptionsOf({
    ...interaction,
    name: LIKE[interaction.name] ?? interaction.name,
  }) ?? []) {
    const [a = '', b = ''] = o.key.split(' ');
    const text = clean(o.text);
    if (text !== '' && o.to === undefined && o.gap === undefined) out.set(o.key, text);
    else if (o.to !== undefined) {
      if (text !== '') out.set(a, text);
      if (clean(o.to) !== '') out.set(b, clean(o.to));
    }
  }
  return out;
}

/**
 * What a student answered, in the words of the question: the text of the chosen answer and not its
 * identifier (`B`). A value that is no identifier of this question (typed text, a point, a number)
 * stays as it is. With `showQtiNames` the identifier follows in brackets.
 */
export function answerWords(
  item: ItemDocument | null,
  responseId: string,
  values: readonly string[],
  showQtiNames: boolean,
): string[] {
  if (!item) return [...values];
  const texts = choiceTexts(item.root, responseId);
  if (texts.size === 0) return [...values];
  return values.map((v) => {
    // A pair is two identifiers (“A B”); an order is a list of them.
    const parts = v.split(/\s+/).filter((p) => p !== '');
    if (parts.length === 0 || !parts.every((p) => texts.has(p))) return v;
    return parts.map((p) => `${texts.get(p) ?? p}${showQtiNames ? ` (${p})` : ''}`).join(' – ');
  });
}

const FEEDBACK_ELEMENTS = new Set([
  'qti-feedback-block',
  'qti-feedback-inline',
  'qti-modal-feedback',
]);

/**
 * The first words of a feedback in the item, as the student reads them: the name of the feedback
 * in the margin when the editor has no word for its identifier (`HINT_HINTREQUEST`, an own
 * identifier; walkthrough adaptive K3). `position` counts the feedback elements of the item in
 * document order. Empty when there is no such feedback, or it has no text.
 */
export function feedbackWords(item: ItemDocument | null, position: number): string {
  if (!item) return '';
  const text = (el: XmlElement): string =>
    el.children
      .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? text(c) : ''))
      .join('');
  const all = (el: XmlElement): XmlElement[] =>
    el.children.flatMap((c) =>
      c.kind === 'element' ? [...(FEEDBACK_ELEMENTS.has(c.name) ? [c] : []), ...all(c)] : [],
    );
  const found = all(item.root)[position];
  return found ? clean(text(found)) : '';
}
