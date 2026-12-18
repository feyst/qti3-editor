import { getAttribute, isElement, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { i18n } from '../i18n';

/**
 * The name of an item for the teacher, the same everywhere (woordenlijst rule 4; lead 2026-12-12,
 * doorloop punten geven 4.3): the tree of the package, the test outline, Test score and Try the
 * test. In this order:
 * 1. its `title`, when that is not empty;
 * 2. else the first line of text the student sees in `qti-item-body`, cut at {@link MAX} characters;
 * 3. else "Untitled item", with its number when the caller has one ("Untitled item 2").
 * Identifiers and file names are not names: they show only with Show QTI names.
 */
export function itemName(doc: { readonly root: XmlElement }, n?: number): string {
  const title = getAttribute(doc.root, 'title')?.trim() ?? '';
  if (title) return title;
  const line = firstLine(doc.root);
  if (line) return line;
  const untitled = i18n.t('doc.untitledItem');
  return n === undefined ? untitled : `${untitled} ${String(n)}`;
}

/** The longest name from text, in characters, before it is cut with "…". */
export const MAX = 60;

/**
 * Not seen by the student, or not the question: answers to pick or drag (their text follows the
 * question), feedback, rubrics and template content (shown only to some, or only sometimes).
 */
const SKIP = new Set([
  'qti-simple-choice',
  'qti-inline-choice',
  'qti-gap-text',
  'qti-gap-img',
  'qti-simple-match-set',
  'qti-simple-associable-choice',
  'qti-hotspot-choice',
  'qti-associable-hotspot',
  'qti-feedback-block',
  'qti-feedback-inline',
  'qti-modal-feedback',
  'qti-rubric-block',
  'qti-template-block',
  'qti-template-inline',
  'qti-printed-variable',
  'qti-content-body',
]);

/** Elements that end a line: the first line stops at the first one that has text. */
const BLOCK = new Set([
  'p',
  'div',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'pre',
  'blockquote',
  'td',
  'th',
  'caption',
  'dt',
  'dd',
  'br',
  'qti-prompt',
]);

const HIDDEN = /(?:^|\s)(?:qti-hidden|qti-visually-hidden)(?:\s|$)/;

/**
 * Text hidden from sight is not part of the name. Speech is: an SSML element shows its content
 * and speaks its attributes (`alias`, `ph`), which are not text here.
 */
const hidden = (el: XmlElement): boolean =>
  SKIP.has(el.name) || HIDDEN.test(getAttribute(el, 'class') ?? '');

/** The first line of visible text in `qti-item-body`, or '' when there is none. */
export function firstLine(root: XmlElement): string {
  const body = root.children.find(
    (c): c is XmlElement => isElement(c) && c.name === 'qti-item-body',
  );
  if (!body) return '';
  // Text with a line break at every block: the first non-empty line is the name.
  let text = '';
  const walk = (node: XmlNode) => {
    if (node.kind === 'text') {
      text += node.value.replace(/\n/g, ' ');
      return;
    }
    if (!isElement(node) || hidden(node)) return;
    const block = BLOCK.has(node.name);
    if (block) text += '\n';
    for (const c of node.children) walk(c);
    if (block) text += '\n';
  };
  walk(body);
  const lines = text.split('\n');
  const line = lines.map((l) => l.replace(/\s+/g, ' ').trim()).find((l) => l !== '') ?? '';
  return cut(line);
}

/** Cuts at a word before {@link MAX} characters and adds "…"; a short text stays as it is. */
function cut(text: string): string {
  if (text.length <= MAX) return text;
  const head = text.slice(0, MAX - 1);
  const space = head.lastIndexOf(' ');
  return `${(space > MAX / 2 ? head.slice(0, space) : head).trimEnd()}…`;
}
