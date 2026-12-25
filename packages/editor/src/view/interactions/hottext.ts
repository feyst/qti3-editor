import {
  createElement,
  text as xmlText,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { schema } from '../../page/schema';
import { nodeType } from '../../page/schemaAccess';
import { freeResponseIdentifier } from '../choice';
import type { Translate } from '../types';
import { type AnswerPicture, rowPicture, withRowPicture } from './answerPicture';
import { maxChoices, toggleCorrect, type MarkResult } from './choice';
import type { Binding, InteractionKind, RenderContext } from './kind';
import { elementsOf, textOf } from './model';
import {
  ancestor,
  announcer,
  applyOp,
  asXml,
  atomsOfType,
  editorStateOf,
  keyOf,
  numbered,
  plainParagraphs,
  refuse,
  selectedWord,
  takenIdentifiers,
  textOfNodes,
  xmlAttrsOf,
  xmlAttrsOfParagraph,
  type Located,
  type Op,
} from './textShared';

/**
 * Hottext, "Select words in a text" (interacties.md 2.7). The text is editable text in the page; a
 * selectable word is an inline atom in it (attribute `content`: its inline content, lossless).
 * The key is the list of the identifiers of the correct words. Every operation is one transaction.
 */

export const HOTTEXT = 'hottext_interaction';

const wordText = (n: PMNode): string =>
  textOfNodes((n.attrs['content'] as never[] | undefined) ?? []);

const wordElement = (content: readonly XmlNode[]): XmlElement =>
  createElement('qti-hottext', { identifier: '' }, [...content] as QtiChild<'qti-hottext'>[]);

/**
 * The picture of a selectable word: an `img` in the `qti-hottext` (HotTextDType holds inline content
 * with `img`, info§7.19). It stands after the words, like the picture of an answer.
 */
export const wordPicture = (word: PMNode): AnswerPicture | null =>
  rowPicture(wordElement((word.attrs['content'] as XmlNode[] | undefined) ?? []));

/** Puts a picture in the selectable word `id` of the question at `ixPos`, or takes it away (`null`). */
export function setWordPicture(
  state: EditorState,
  ixPos: number,
  id: string,
  picture: AnswerPicture | null,
): Op {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== HOTTEXT) return refuse('editor.interaction.picture.gone');
  const word = atomsOfType({ pos: ixPos, node }, 'hottext').find((w) => w.id === id);
  if (!word) return refuse('editor.interaction.picture.gone');
  const content = withRowPicture(
    wordElement((word.node.attrs['content'] as XmlNode[] | undefined) ?? []),
    picture,
  ).children;
  return {
    tr: state.tr.setNodeMarkup(word.pos, undefined, { ...word.node.attrs, content }),
    announce:
      picture === null
        ? `hot.pictureDeleted|${JSON.stringify({ w: wordText(word.node) })}`
        : `hot.pictureSet|${JSON.stringify({ w: wordText(word.node), alt: picture.alt })}`,
  };
}

/** Opens the Picture dialog for the selectable word `id` of the question at `ixPos`. */
export function requestWordPicture(
  state: EditorState,
  ixPos: number,
  id: string,
  request: (r: {
    kind: 'image';
    mode: 'insert' | 'edit';
    pos: null;
    src: string;
    alt: string;
    decorative: boolean;
    width: string;
    height: string;
    into: { pos: number; id: string };
  }) => void,
): void {
  const node = state.doc.nodeAt(ixPos);
  const word = node
    ? atomsOfType({ pos: ixPos, node }, 'hottext').find((w) => w.id === id)
    : undefined;
  const picture = word ? wordPicture(word.node) : null;
  request({
    kind: 'image',
    mode: picture ? 'edit' : 'insert',
    pos: null,
    src: picture?.src ?? '',
    alt: picture?.alt ?? '',
    decorative: picture !== null && picture.alt === '',
    width: picture?.width ?? '',
    height: picture?.height ?? '',
    into: { pos: ixPos, id },
  });
}

const hottextNode = (id: string, value: string): PMNode =>
  nodeType('hottext').create({
    xmlAttrs: { identifier: id },
    content: value ? [{ kind: 'text', value }] : [],
  });

export const PLACEHOLDER_BEFORE = 'Type your text; this ';
export const PLACEHOLDER_WORD = 'word';
export const PLACEHOLDER_AFTER = ' is selectable.';

/** Make selectable: a word of a plain paragraph makes a hottext of it; a word in the text adds one. */
export function makeHottext(
  state: EditorState,
  responseIdentifier: string,
  placeholder = false,
): Op {
  const { $from } = state.selection;
  const { identifiers, responses } = takenIdentifiers(state.doc);
  const id = numbered('H', identifiers);

  if ($from.parent.type.name === 'ht_paragraph') {
    const word = selectedWord(state);
    if (word === 'empty') return refuse('editor.interaction.insert.selectWord');
    if (word === 'notText') return refuse('editor.interaction.insert.plainWord');
    const tr = state.tr.replaceWith(word.from, word.to, hottextNode(id, word.word));
    const n = atomsOfType(ancestor(tr.doc, word.from, HOTTEXT) as Located, 'hottext').length;
    return {
      tr,
      focusAt: word.from,
      announce: `hot.made|${JSON.stringify({ w: word.word, n })}`,
    };
  }
  if (!($from.depth === 1 && $from.parent.type.name === 'paragraph'))
    return refuse('editor.interaction.insert.notHere');
  const para = $from.parent;
  if (para.content.content.some((c) => c.type.name === 'interaction_inline'))
    return refuse('editor.interaction.insert.sentenceHasInline');

  let content: Fragment;
  let value: string;
  if (placeholder) {
    if (para.content.size > 0) return refuse('editor.interaction.insert.selectWord');
    value = PLACEHOLDER_WORD;
    content = Fragment.fromArray([
      schema.text(PLACEHOLDER_BEFORE),
      hottextNode(id, value),
      schema.text(PLACEHOLDER_AFTER),
    ]);
  } else {
    const word = selectedWord(state);
    if (word === 'empty') return refuse('editor.interaction.insert.selectWord');
    if (word === 'notText') return refuse('editor.interaction.insert.plainWord');
    value = word.word;
    const start = word.paraPos + 1;
    content = para.content
      .cut(0, word.from - start)
      .append(Fragment.from(hottextNode(id, value)))
      .append(para.content.cut(word.to - start));
  }
  const rid = responseIdentifier || freeResponseIdentifier(responses);
  const ix = nodeType(HOTTEXT).create(
    { xmlAttrs: { 'response-identifier': rid, 'max-choices': '1' }, key: [] },
    nodeType('ht_paragraph').create({ xmlAttrs: xmlAttrsOfParagraph(para) }, content),
  );
  const pos = $from.before(1);
  const tr = state.tr.replaceWith(pos, pos + para.nodeSize, ix);
  const atom = atomsOfType({ pos, node: tr.doc.nodeAt(pos) as PMNode }, 'hottext')[0];
  return {
    tr,
    ...(atom ? { focusAt: atom.pos } : {}),
    announce: `hot.made|${JSON.stringify({ w: value, n: 1 })}`,
  };
}

function toPlainText(tr: Transaction, ix: Located): void {
  const paragraphs = plainParagraphs(ix.node, wordText);
  tr.replaceWith(ix.pos, ix.pos + ix.node.nodeSize, paragraphs);
  const end = ix.pos + paragraphs.reduce((n, p) => n + p.nodeSize, 0) - 1;
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.max(1, end)), -1));
}

/** Delete on a selectable word: plain text again; the last word makes the whole object text. */
export function makePlain(state: EditorState, wordPos: number): Op {
  const ix = ancestor(state.doc, wordPos, HOTTEXT);
  const node = state.doc.nodeAt(wordPos);
  if (!ix || node?.type.name !== 'hottext') return refuse('editor.interaction.insert.notHere');
  if (wordPicture(node)) return refuse('editor.interaction.hottext.pictureFirst');
  const words = atomsOfType(ix, 'hottext');
  const id = xmlAttrsOf(node)['identifier'] ?? '';
  const value = wordText(node);
  const tr = state.tr;
  if (words.length <= 1) {
    toPlainText(tr, ix);
    return { tr, announce: `hot.lastPlain|${JSON.stringify({ w: value })}` };
  }
  if (value) tr.replaceWith(wordPos, wordPos + 1, schema.text(value));
  else tr.delete(wordPos, wordPos + 1);
  const here = tr.mapping.map(ix.pos);
  const at = tr.doc.nodeAt(here);
  if (at)
    tr.setNodeMarkup(here, undefined, { ...at.attrs, key: keyOf(ix.node).filter((k) => k !== id) });
  return { tr, announce: `hot.plain|${JSON.stringify({ w: value, n: words.length - 1 })}` };
}

export interface HottextMark {
  result: MarkResult;
  /** The transaction when the key changed. */
  op?: Op;
}

/** Mark correct on a word, with the same question and refusal as choice (interacties.md 1.4). */
export function markCorrect(state: EditorState, wordPos: number): HottextMark | null {
  const ix = ancestor(state.doc, wordPos, HOTTEXT);
  const node = state.doc.nodeAt(wordPos);
  if (!ix || node?.type.name !== 'hottext') return null;
  const id = xmlAttrsOf(node)['identifier'] ?? '';
  const xml = asXml('qti-hottext-interaction', xmlAttrsOf(ix.node));
  const result = toggleCorrect(xml, keyOf(ix.node), id, editorStateOf(ix.node)['maxSource']);
  if (result.kind !== 'changed') return { result };
  const tr = state.tr.setNodeMarkup(ix.pos, undefined, {
    ...ix.node.attrs,
    key: result.change.key,
  });
  return {
    result,
    op: {
      tr,
      announce: `${result.on ? 'hot.correctOn' : 'hot.correctOff'}|${JSON.stringify({
        w: wordText(node),
        count: result.change.key?.length ?? 0,
      })}`,
    },
  };
}

/** "Let students pick up to n" / "No, replace the correct answer". */
export function answerOffer(
  state: EditorState,
  wordPos: number,
  choice: 'raise' | 'replace',
  wanted: number,
): Op {
  const ix = ancestor(state.doc, wordPos, HOTTEXT);
  const node = state.doc.nodeAt(wordPos);
  if (!ix || node?.type.name !== 'hottext') return refuse('editor.interaction.insert.notHere');
  const id = xmlAttrsOf(node)['identifier'] ?? '';
  const attrs = { ...xmlAttrsOf(ix.node) };
  let key = [id];
  if (choice === 'raise') {
    attrs['max-choices'] = String(wanted);
    key = [...keyOf(ix.node), id];
  }
  return {
    tr: state.tr.setNodeMarkup(ix.pos, undefined, { ...ix.node.attrs, xmlAttrs: attrs, key }),
    announce: choice === 'raise' ? `max.raised|${JSON.stringify({ count: wanted })}` : undefined,
  } as Op;
}

/** Properties: an attribute of the interaction (`max-choices` set by hand is the author's). */
export function setIxAttr(
  state: EditorState,
  ixPos: number,
  name: string,
  value: string | null,
): Op {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== HOTTEXT) return refuse('editor.interaction.insert.notHere');
  const attrs = { ...xmlAttrsOf(node) };
  if (value === null) Reflect.deleteProperty(attrs, name);
  else attrs[name] = value;
  const manual = name === 'max-choices' || name === 'min-choices';
  const editor = manual ? { ...editorStateOf(node), maxSource: 'author' } : editorStateOf(node);
  return {
    tr: state.tr.setNodeMarkup(ixPos, undefined, { ...node.attrs, xmlAttrs: attrs, editor }),
  };
}

/** Properties: the correct words as a list of identifiers. */
export function setKey(state: EditorState, ixPos: number, key: string[]): Op {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== HOTTEXT) return refuse('editor.interaction.insert.notHere');
  return { tr: state.tr.setNodeMarkup(ixPos, undefined, { ...node.attrs, key }) };
}

// ---- kind ---------------------------------------------------------------------------------------

function declare(xml: XmlElement): Binding {
  return {
    baseType: 'identifier',
    cardinality: maxChoices(xml) === 1 ? 'single' : 'multiple',
  };
}

const countWords = (xml: XmlElement): number => {
  let n = 0;
  const walk = (el: XmlElement) => {
    for (const c of el.children)
      if (c.kind === 'element') {
        if (c.name === 'qti-hottext') n += 1;
        else walk(c);
      }
  };
  walk(xml);
  return n;
};

function summary(t: Translate, xml: XmlElement, key: readonly string[]): string {
  const max = maxChoices(xml);
  const pick =
    max === 1
      ? t('editor.interaction.choice.pickOne')
      : max === 0
        ? t('editor.interaction.choice.pickAny')
        : t('editor.interaction.choice.pickUpTo', { count: max });
  return t('editor.interaction.hottext.textSummary', {
    words: countWords(xml),
    correct: key.length,
    pick,
  });
}

function renderGeneric(host: HTMLElement, ctx: RenderContext): void {
  host.replaceChildren();
  const prompt = elementsOf(ctx.xml, 'qti-prompt')[0];
  const p = document.createElement('p');
  p.className = 'qe-ix-summary';
  p.textContent = `${prompt ? `${textOf(prompt)} — ` : ''}${ctx.t('editor.interaction.gap.keptAsIs')}`;
  host.append(p);
}

function create(responseIdentifier: string): { xml: XmlElement; key: string[] } {
  const p = createElement('p', {}, [
    xmlText(PLACEHOLDER_BEFORE),
    createElement('qti-hottext', { identifier: 'H1' }, [
      xmlText(PLACEHOLDER_WORD),
    ] as QtiChild<'qti-hottext'>[]),
    xmlText(PLACEHOLDER_AFTER),
  ] as QtiChild<'p'>[]);
  const xml = createElement(
    'qti-hottext-interaction',
    { 'response-identifier': responseIdentifier, 'max-choices': '1' },
    [p] as QtiChild<'qti-hottext-interaction'>[],
  );
  return { xml, key: [] };
}

export const hottextKind: InteractionKind = {
  element: 'qti-hottext-interaction',
  id: 'hottext',
  inline: false,
  create,
  declare,
  summary,
  render: renderGeneric,
  firstControl: '.qe-hottext-word',
  insert: (view, env, responseIdentifier) => {
    const op = makeHottext(view.state, responseIdentifier, view.state.selection.empty);
    return applyOp(view, env.t, announcer(env.callbacks), op);
  },
};
