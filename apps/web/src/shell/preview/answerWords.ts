import type { ItemDocument, XmlElement, XmlNode } from '@qti3-editor/qti-model';

/** The longest answer text said in the margin; a longer one is cut at a word. */
const LONGEST = 48;

const textOf = (n: XmlNode): string =>
  n.kind === 'text'
    ? n.value
    : n.kind === 'element'
      ? n.name === 'img'
        ? (n.attributes['alt'] ?? '')
        : n.children.map(textOf).join('')
      : '';

const clean = (text: string): string => {
  const one = text.replace(/\s+/g, ' ').trim();
  if (one.length <= LONGEST) return one;
  const cut = one.slice(0, LONGEST);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1))}…`;
};

/** The identifiers of the choices of an interaction, with the words a student reads for each. */
function choiceTexts(root: XmlElement, responseId: string): Map<string, string> {
  const out = new Map<string, string>();
  const collect = (el: XmlElement): void => {
    const id = el.attributes['identifier'];
    if (
      id !== undefined &&
      /^qti-(simple-choice|inline-choice|hottext|gap-text|gap-img|simple-associable-choice|simple-match-set)$/.test(
        el.name,
      )
    ) {
      const text = clean(el.children.map(textOf).join(''));
      if (text !== '') out.set(id, text);
    }
    for (const c of el.children) if (c.kind === 'element') collect(c);
  };
  const find = (el: XmlElement): boolean => {
    if (el.attributes['response-identifier'] === responseId && el.name.endsWith('-interaction')) {
      collect(el);
      return true;
    }
    return el.children.some((c) => c.kind === 'element' && find(c));
  };
  find(root);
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
