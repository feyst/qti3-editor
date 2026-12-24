import {
  createElement,
  text as xmlText,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { schema, type SentenceWrap } from '../../page/schema';
import { nodeType } from '../../page/schemaAccess';
import { freeResponseIdentifier } from '../choice';
import type { Translate } from '../types';
import { type AnswerPicture, rowPicture } from './answerPicture';
import type { Binding, InteractionKind, RenderContext } from './kind';
import { elementsOf, textOf } from './model';
import {
  ancestor,
  announcer,
  applyOp,
  atomsOfType,
  childrenOfType,
  editorStateOf,
  keyOf,
  numbered,
  plainParagraphs,
  refuse,
  selectedWord,
  takenIdentifiers,
  xmlAttrsOf,
  xmlAttrsOfParagraph,
  type Located,
  type Op,
} from './textShared';

/**
 * Gap match, "Drag words into gaps" (interacties.md 2.5, ADR 0020, ADR 0026). The sentence is
 * editable text in the page; a gap is an inline atom in it. The key lives in the object as
 * `"{word} {gap}"` pairs (directedPair). Every operation is one transaction and ends in
 * {@link normalize}, which keeps the match-max of the words and `max-associations` in step.
 */

export const GAP_MATCH = 'gap_match_interaction';

export const pairOf = (v: string): [string, string] => {
  const [w = '', g = ''] = v.trim().split(/\s+/);
  return [w, g];
};

/** The words of the word bank: words (`gap_text`) and pictures (`gap_img`, info§5.56). */
export const WORDS = ['gap_text', 'gap_img'] as const;

/** The text a word puts back in the sentence when its gap goes (a picture: none). */
const wordText = (w: PMNode): string => (w.type.name === 'gap_img' ? '' : w.textContent);

/** The picture of a picture word: its `img`, or its `object` with the label of the word. */
export function gapImgPicture(w: PMNode): AnswerPicture | null {
  if (w.type.name !== 'gap_img') return null;
  const content = (w.attrs['content'] as XmlNode[] | undefined) ?? [];
  const img = rowPicture(
    createElement('qti-gap-img', { identifier: '', 'match-max': '0' }, [
      ...content,
    ] as QtiChild<'qti-gap-img'>[]),
  );
  if (img) return img;
  const object = content.find((n): n is XmlElement => n.kind === 'element');
  if (!object) return null;
  return {
    src: object.attributes['data'] ?? '',
    alt: xmlAttrsOf(w)['object-label'] ?? '',
  };
}

/** What a word is called in the page and the announcements: its text, or its picture's description. */
export function wordLabel(w: PMNode): string {
  if (w.type.name !== 'gap_img') return w.textContent;
  const picture = gapImgPicture(w);
  return picture?.alt || (picture?.src.split('/').at(-1) ?? '');
}

export interface GapMatchData {
  ix: Located;
  words: ReturnType<typeof childrenOfType>;
  gaps: ReturnType<typeof atomsOfType>;
  /** gap id -> word id of the correct pair */
  correct: Map<string, string>;
}

export function dataOf(ix: Located): GapMatchData {
  const words = childrenOfType(ix, WORDS);
  const gaps = atomsOfType(ix, 'gap');
  const correct = new Map<string, string>();
  for (const v of keyOf(ix.node)) {
    const [w, g] = pairOf(v);
    if (!correct.has(g)) correct.set(g, w);
  }
  return { ix, words, gaps, correct };
}

/** `max-associations` follows the number of gaps until the author sets it (ADR 0026). */
function followsGaps(ix: PMNode, gapCount: number): boolean {
  const state = editorStateOf(ix);
  if (state['maxSource'] === 'author') return false;
  if (state['maxSource'] === 'auto') return true;
  const raw = xmlAttrsOf(ix)['max-associations'];
  return raw === undefined || Number.parseInt(raw, 10) === gapCount;
}

/** Brings key, match-max of the words and max-associations in step with the content (after any change). */
export function normalize(tr: Transaction, ixPos: number): void {
  const node = tr.doc.nodeAt(ixPos);
  if (node?.type.name !== GAP_MATCH) return;
  const data = dataOf({ pos: ixPos, node });
  const wordIds = new Set(data.words.map((w) => w.id));
  const seenGap = new Set<string>();
  const key: string[] = [];
  const order = data.gaps.map((g) => g.id);
  const pairs = keyOf(node)
    .map(pairOf)
    .filter(([w, g]) => wordIds.has(w) && order.includes(g));
  for (const g of order) {
    const p = pairs.find(([, gap]) => gap === g);
    if (p && !seenGap.has(g)) {
      seenGap.add(g);
      key.push(`${p[0]} ${p[1]}`);
    }
  }
  const counts = new Map<string, number>();
  for (const v of key) counts.set(pairOf(v)[0], (counts.get(pairOf(v)[0]) ?? 0) + 1);
  const reuse = editorStateOf(node)['reuse'] === true;
  for (const w of data.words) {
    const wanted = reuse ? '0' : String(Math.max(1, counts.get(w.id) ?? 0));
    const attrs = xmlAttrsOf(w.node);
    if (attrs['match-max'] !== wanted)
      tr.setNodeMarkup(w.pos, undefined, {
        ...w.node.attrs,
        xmlAttrs: { ...attrs, 'match-max': wanted },
      });
  }
  const attrs = { ...xmlAttrsOf(node) };
  if (followsGaps(node, data.gaps.length)) attrs['max-associations'] = String(data.gaps.length);
  const state = editorStateOf(node);
  tr.setNodeMarkup(ixPos, undefined, {
    ...node.attrs,
    key,
    xmlAttrs: attrs,
    editor: { ...state, maxSource: followsGaps(node, data.gaps.length) ? 'auto' : 'author' },
  });
}

// ---- operations ---------------------------------------------------------------------------------

const gapNode = (id: string, required?: boolean): PMNode =>
  nodeType('gap').create({
    xmlAttrs: { identifier: id, ...(required ? { required: 'true' } : {}) },
  });

const wordNode = (id: string, value: string): PMNode =>
  nodeType('gap_text').create(
    { xmlAttrs: { identifier: id, 'match-max': '1' } },
    value ? [schema.text(value)] : [],
  );

/** The sentence put in an empty paragraph by the gallery. */
export const PLACEHOLDER_BEFORE = 'Type your sentence; the word ';
export const PLACEHOLDER_AFTER = ' is the gap.';
export const PLACEHOLDER_WORD = 'answer';

/**
 * A gap stands in a `p` only (HTMLTextDType; not in a `div`, `li` or cell, info§5.57): a sentence
 * written as `div` or `li` becomes a `p` inside that element, which keeps the attributes. The bare
 * text of a cell is written as a `p` by the writer as soon as it holds a gap.
 */
function asGapSentence(tr: Transaction, pos: number, container: PMNode): void {
  const sentence = tr.doc.nodeAt(pos);
  const tag = sentence?.attrs['tag'] as string | undefined;
  if (!sentence || (tag !== 'div' && tag !== 'li')) return;
  let max = 0;
  container.forEach((child) => {
    for (const w of (child.attrs['wrap'] as SentenceWrap[] | null) ?? []) {
      const n = /^w(\d+)$/.exec(w.group);
      if (n) max = Math.max(max, Number(n[1]));
    }
  });
  const wrap = [
    ...((sentence.attrs['wrap'] as SentenceWrap[] | null) ?? []),
    { group: `w${String(max + 1)}`, name: tag, attributes: xmlAttrsOf(sentence) },
  ];
  tr.setNodeMarkup(pos, undefined, { ...sentence.attrs, xmlAttrs: {}, tag: 'p', wrap });
}

/**
 * Make gap (Ctrl+G): a selected word in a plain paragraph makes a gap match of that paragraph; a
 * selected word in the text of a gap match makes the next gap. `placeholder` is the gallery in an
 * empty paragraph.
 */
export function makeGap(
  state: EditorState,
  responseIdentifier: string,
  placeholder = false,
): Op & { created?: boolean; gapId?: string } {
  const { $from } = state.selection;
  const inGm = $from.parent.type.name === 'gm_paragraph';
  const { identifiers } = takenIdentifiers(state.doc);

  if (inGm) {
    const word = selectedWord(state);
    if (word === 'empty') return refuse('editor.interaction.insert.selectWord');
    if (word === 'notText') return refuse('editor.interaction.insert.plainWord');
    const ix = ancestor(state.doc, state.selection.from, GAP_MATCH);
    if (!ix) return refuse('editor.interaction.insert.notHere');
    const wordId = numbered('GT', identifiers);
    const gapId = numbered('G', new Set([...identifiers, wordId]));
    const tr = state.tr;
    tr.replaceWith(word.from, word.to, gapNode(gapId));
    asGapSentence(tr, $from.before(), $from.node(-1));
    const last = childrenOfType(ix, WORDS).at(-1);
    const at = last ? last.pos + last.node.nodeSize : ix.pos + 1;
    tr.insert(at, wordNode(wordId, word.word));
    tr.setNodeMarkup(ix.pos, undefined, {
      ...ix.node.attrs,
      key: [...keyOf(ix.node), `${wordId} ${gapId}`],
    });
    normalize(tr, ix.pos);
    const after = dataOf({ pos: ix.pos, node: tr.doc.nodeAt(ix.pos) as PMNode });
    const n = after.gaps.length;
    const gap = after.gaps.find((g) => g.id === gapId);
    return {
      tr,
      gapId,
      ...(gap ? { focusAt: gap.pos } : {}),
      announce: `gap.made|${JSON.stringify({ k: n, w: word.word, n, max: n })}`,
    };
  }

  if (!(state.selection.$from.depth === 1 && $from.parent.type.name === 'paragraph'))
    return refuse('editor.interaction.insert.notHere');
  const para = $from.parent;
  if (para.content.content.some((c) => c.type.name === 'interaction_inline'))
    return refuse('editor.interaction.insert.sentenceHasInline');

  const wordId = numbered('GT', identifiers);
  const gapId = numbered('G', new Set([...identifiers, wordId]));
  let content: Fragment;
  let wordValue: string;
  if (placeholder) {
    if (para.content.size > 0) return refuse('editor.interaction.insert.selectWord');
    wordValue = PLACEHOLDER_WORD;
    content = Fragment.fromArray([
      schema.text(PLACEHOLDER_BEFORE),
      gapNode(gapId),
      schema.text(PLACEHOLDER_AFTER),
    ]);
  } else {
    const word = selectedWord(state);
    if (word === 'empty') return refuse('editor.interaction.insert.selectWord');
    if (word === 'notText') return refuse('editor.interaction.insert.plainWord');
    wordValue = word.word;
    const start = word.paraPos + 1;
    content = para.content
      .cut(0, word.from - start)
      .append(Fragment.from(gapNode(gapId)))
      .append(para.content.cut(word.to - start));
  }
  const { responses } = takenIdentifiers(state.doc);
  const rid = responseIdentifier || freeResponseIdentifier(responses);
  const ix = nodeType(GAP_MATCH).create(
    {
      xmlAttrs: { 'response-identifier': rid, shuffle: 'true', 'max-associations': '1' },
      key: [`${wordId} ${gapId}`],
    },
    [
      wordNode(wordId, wordValue),
      nodeType('gm_paragraph').create({ xmlAttrs: xmlAttrsOfParagraph(para) }, content),
    ],
  );
  const pos = $from.before(1);
  const tr = state.tr.replaceWith(pos, pos + para.nodeSize, ix);
  normalize(tr, pos);
  const gap = atomsOfType({ pos, node: tr.doc.nodeAt(pos) as PMNode }, 'gap')[0];
  return {
    tr,
    created: true,
    gapId,
    ...(gap ? { focusAt: gap.pos } : {}),
    announce: `gap.firstMade|${JSON.stringify({ w: wordValue })}`,
  };
}

/** The interaction as plain paragraphs again (the last gap went). One transaction with the caller's. */
function toPlainText(tr: Transaction, ix: Located, restore: (gap: PMNode) => string): void {
  const paragraphs = plainParagraphs(ix.node, restore);
  tr.replaceWith(ix.pos, ix.pos + ix.node.nodeSize, paragraphs);
  const end = ix.pos + paragraphs.reduce((n, p) => n + p.nodeSize, 0) - 1;
  // The text ends in a paragraph or, after a table, in its last cell.
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.max(1, end)), -1));
}

/** Remove gap (Delete on a gap, gap menu): the correct word is back in the sentence. */
export function removeGap(state: EditorState, gapPos: number): Op {
  const ix = ancestor(state.doc, gapPos, GAP_MATCH);
  const gap = state.doc.nodeAt(gapPos);
  if (!ix || gap?.type.name !== 'gap') return refuse('editor.interaction.insert.notHere');
  const data = dataOf(ix);
  const gapId = xmlAttrsOf(gap)['identifier'] ?? '';
  const wordId = data.correct.get(gapId);
  const word = data.words.find((w) => w.id === wordId);
  const value = word ? wordText(word.node) : '';
  const tr = state.tr;
  if (data.gaps.length <= 1) {
    toPlainText(tr, ix, (g) => {
      const id = xmlAttrsOf(g)['identifier'] ?? '';
      const w = data.words.find((x) => x.id === data.correct.get(id));
      return w ? wordText(w.node) : '';
    });
    return {
      tr,
      announce: `gap.lastRemoved|${JSON.stringify({ w: value })}`,
    };
  }
  if (value) tr.replaceWith(gapPos, gapPos + 1, schema.text(value));
  else tr.delete(gapPos, gapPos + 1);
  const rest = keyOf(ix.node).filter((v) => pairOf(v)[1] !== gapId);
  // A word that belonged to this gap only goes from the bank, unless it is the last one. A
  // picture was put in the bank on purpose: it stays.
  const stillUsed = rest.some((v) => pairOf(v)[0] === wordId);
  const picture = word?.node.type.name === 'gap_img';
  if (word && !picture && !stillUsed && data.words.length > 1)
    tr.delete(word.pos, word.pos + word.node.nodeSize);
  const here = tr.mapping.map(ix.pos);
  tr.setNodeMarkup(here, undefined, { ...tr.doc.nodeAt(here)?.attrs, key: rest });
  normalize(tr, here);
  return {
    tr,
    announce: picture
      ? `gap.removedPicture|${JSON.stringify({ n: data.gaps.length - 1 })}`
      : `gap.removed|${JSON.stringify({ w: value, n: data.gaps.length - 1 })}`,
  };
}

/** Remove a word from the bank: refused for the last one; gaps that used it lose their word. */
export function removeWord(state: EditorState, wordPos: number): Op {
  const ix = ancestor(state.doc, wordPos, GAP_MATCH);
  const node = state.doc.nodeAt(wordPos);
  if (!ix || (node?.type.name !== 'gap_text' && node?.type.name !== 'gap_img'))
    return refuse('editor.interaction.insert.notHere');
  const data = dataOf(ix);
  if (data.words.length <= 1) return refuse('editor.interaction.gap.lastWord');
  const id = xmlAttrsOf(node)['identifier'] ?? '';
  const lost = keyOf(ix.node).filter((v) => pairOf(v)[0] === id).length;
  const tr = state.tr.delete(wordPos, wordPos + node.nodeSize);
  const here = tr.mapping.map(ix.pos);
  normalize(tr, here);
  return {
    tr,
    announce: `gap.wordRemoved|${JSON.stringify({ w: wordLabel(node), count: lost })}`,
  };
}

/** + Extra word: an empty word in the bank (a distractor); the cursor goes into it. */
export function addWord(state: EditorState, ixPos: number): Op {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== GAP_MATCH) return refuse('editor.interaction.insert.notHere');
  const ix = { pos: ixPos, node };
  const words = childrenOfType(ix, WORDS);
  const { identifiers } = takenIdentifiers(state.doc);
  const id = numbered('GT', identifiers);
  const last = words.at(-1);
  const at = last ? last.pos + last.node.nodeSize : ixPos + 1;
  const tr = state.tr.insert(at, wordNode(id, ''));
  normalize(tr, ixPos);
  tr.setSelection(TextSelection.create(tr.doc, at + 1));
  return { tr, focusAt: at + 1, announce: 'gap.newWord|{}' };
}

const imgOf = (picture: AnswerPicture): XmlElement =>
  createElement('img', {
    src: picture.src,
    alt: picture.alt,
    ...(picture.width ? { width: picture.width } : {}),
    ...(picture.height ? { height: picture.height } : {}),
  });

/**
 * + Picture: a picture word in the word bank (`qti-gap-img` with an `img`), or a new picture for
 * the picture word `id`. One transaction; the key and match-max follow ({@link normalize}).
 */
export function setPictureWord(
  state: EditorState,
  ixPos: number,
  id: string | null,
  picture: AnswerPicture,
): Op & { id?: string } {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== GAP_MATCH) return refuse('editor.interaction.picture.gone');
  const ix = { pos: ixPos, node };
  const content = [imgOf(picture)];
  if (id !== null) {
    const word = childrenOfType(ix, 'gap_img').find((w) => w.id === id);
    if (!word) return refuse('editor.interaction.picture.gone');
    return {
      tr: state.tr.setNodeMarkup(word.pos, undefined, { ...word.node.attrs, content }),
      id,
      announce: `gap.pictureChanged|${JSON.stringify({ alt: picture.alt })}`,
    };
  }
  const words = childrenOfType(ix, WORDS);
  const { identifiers } = takenIdentifiers(state.doc);
  const newId = numbered('GI', identifiers);
  const last = words.at(-1);
  const at = last ? last.pos + last.node.nodeSize : ixPos + 1;
  const tr = state.tr.insert(
    at,
    nodeType('gap_img').create({ xmlAttrs: { identifier: newId, 'match-max': '1' }, content }),
  );
  normalize(tr, ixPos);
  return {
    tr,
    id: newId,
    focusAt: at,
    announce: `gap.pictureAdded|${JSON.stringify({ alt: picture.alt, n: words.length + 1 })}`,
  };
}

/** The correct word of a gap (`null`: none). */
export function setCorrectWord(state: EditorState, gapPos: number, wordId: string | null): Op {
  const ix = ancestor(state.doc, gapPos, GAP_MATCH);
  const gap = state.doc.nodeAt(gapPos);
  if (!ix || gap?.type.name !== 'gap') return refuse('editor.interaction.insert.notHere');
  const gapId = xmlAttrsOf(gap)['identifier'] ?? '';
  const data = dataOf(ix);
  const rest = keyOf(ix.node).filter((v) => pairOf(v)[1] !== gapId);
  const key = wordId ? [...rest, `${wordId} ${gapId}`] : rest;
  const tr = state.tr.setNodeMarkup(ix.pos, undefined, { ...ix.node.attrs, key });
  normalize(tr, ix.pos);
  const k = data.gaps.findIndex((g) => g.id === gapId) + 1;
  const word = data.words.find((w) => w.id === wordId);
  return {
    tr,
    announce: `gap.correctWord|${JSON.stringify({ k, w: word ? wordLabel(word.node) : '' })}`,
  };
}

export function setGapRequired(state: EditorState, gapPos: number, required: boolean): Op {
  const gap = state.doc.nodeAt(gapPos);
  if (gap?.type.name !== 'gap') return refuse('editor.interaction.insert.notHere');
  const attrs = { ...xmlAttrsOf(gap) };
  if (required) attrs['required'] = 'true';
  else Reflect.deleteProperty(attrs, 'required');
  return { tr: state.tr.setNodeMarkup(gapPos, undefined, { ...gap.attrs, xmlAttrs: attrs }) };
}

/** Properties: sets or clears (null) one attribute of a gap (`match-group`) or of a word (`match-min`). */
export function setPartAttr(
  state: EditorState,
  pos: number,
  type: 'gap' | 'gap_text' | 'gap_img',
  name: string,
  value: string | null,
): Op {
  const part = state.doc.nodeAt(pos);
  if (part?.type.name !== type) return refuse('editor.interaction.insert.notHere');
  const attrs = { ...xmlAttrsOf(part) };
  if (value === null) Reflect.deleteProperty(attrs, name);
  else attrs[name] = value;
  return { tr: state.tr.setNodeMarkup(pos, undefined, { ...part.attrs, xmlAttrs: attrs }) };
}

/** Properties: one attribute of the interaction; `max-associations` set by hand stops following the gaps. */
export function setIxAttr(
  state: EditorState,
  ixPos: number,
  name: string,
  value: string | null,
): Op {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== GAP_MATCH) return refuse('editor.interaction.insert.notHere');
  const attrs = { ...xmlAttrsOf(node) };
  if (value === null) Reflect.deleteProperty(attrs, name);
  else attrs[name] = value;
  const editor =
    name === 'max-associations'
      ? { ...editorStateOf(node), maxSource: 'author' }
      : editorStateOf(node);
  const tr = state.tr.setNodeMarkup(ixPos, undefined, { ...node.attrs, xmlAttrs: attrs, editor });
  normalize(tr, ixPos);
  return { tr };
}

export function setReuse(state: EditorState, ixPos: number, reuse: boolean): Op {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== GAP_MATCH) return refuse('editor.interaction.insert.notHere');
  const tr = state.tr.setNodeMarkup(ixPos, undefined, {
    ...node.attrs,
    editor: { ...editorStateOf(node), reuse },
  });
  normalize(tr, ixPos);
  return { tr };
}

/** Follow the gaps again (Properties). */
export function followGaps(state: EditorState, ixPos: number): Op {
  const node = state.doc.nodeAt(ixPos);
  if (node?.type.name !== GAP_MATCH) return refuse('editor.interaction.insert.notHere');
  const tr = state.tr.setNodeMarkup(ixPos, undefined, {
    ...node.attrs,
    editor: { ...editorStateOf(node), maxSource: 'auto' },
  });
  normalize(tr, ixPos);
  return { tr };
}

// ---- kind (declaration, summary, fallback rendering) --------------------------------------------

const countGaps = (xml: XmlElement): number => {
  let n = 0;
  const walk = (el: XmlElement) => {
    for (const c of el.children)
      if (c.kind === 'element') {
        if (c.name === 'qti-gap') n += 1;
        else walk(c);
      }
  };
  walk(xml);
  return n;
};

/** ADR 0026 section 3: without `max-associations` the limit is the number of gaps. */
export function maxAssociations(xml: XmlElement): number {
  const raw = xml.attributes['max-associations'];
  return raw === undefined ? countGaps(xml) : Number.parseInt(raw, 10) || 0;
}

function declare(xml: XmlElement): Binding {
  const gaps = countGaps(xml);
  const max = maxAssociations(xml);
  return {
    baseType: 'directedPair',
    cardinality: gaps === 1 && max === 1 ? 'single' : 'multiple',
  };
}

function summary(t: Translate, xml: XmlElement, key: readonly string[]): string {
  return t('editor.interaction.gap.summary', {
    gaps: countGaps(xml),
    words: elementsOf(xml, 'qti-gap-text').length + elementsOf(xml, 'qti-gap-img').length,
    correct: key.length,
  });
}

/** Read-only drawing for the generic object (a gap match that does not fit the page as text). */
function renderGeneric(host: HTMLElement, ctx: RenderContext): void {
  const { xml, t } = ctx;
  host.replaceChildren();
  const prompt = elementsOf(xml, 'qti-prompt')[0];
  if (prompt) {
    const p = document.createElement('p');
    p.className = 'qe-prompt';
    p.textContent = textOf(prompt);
    host.append(p);
  }
  const words = document.createElement('p');
  words.className = 'qe-ix-summary';
  words.textContent = `${elementsOf(xml, 'qti-gap-text').map(textOf).join(' · ')} — ${t('editor.interaction.gap.keptAsIs')}`;
  host.append(words);
}

function create(responseIdentifier: string): { xml: XmlElement; key: string[] } {
  const word = createElement('qti-gap-text', { identifier: 'GT1', 'match-max': '1' }, [
    xmlText(PLACEHOLDER_WORD),
  ] as QtiChild<'qti-gap-text'>[]);
  const p = createElement('p', {}, [
    xmlText(PLACEHOLDER_BEFORE),
    createElement('qti-gap', { identifier: 'G1' }, []),
    xmlText(PLACEHOLDER_AFTER),
  ] as QtiChild<'p'>[]);
  const xml = createElement(
    'qti-gap-match-interaction',
    { 'response-identifier': responseIdentifier, shuffle: 'true', 'max-associations': '1' },
    [word, p] as QtiChild<'qti-gap-match-interaction'>[],
  );
  return { xml, key: ['GT1 G1'] };
}

export const gapMatchKind: InteractionKind = {
  element: 'qti-gap-match-interaction',
  id: 'gap-match',
  inline: false,
  create,
  declare,
  summary,
  render: renderGeneric,
  firstControl: '.qe-gap',
  insert: (view, env, responseIdentifier) => {
    const op = makeGap(view.state, responseIdentifier, view.state.selection.empty);
    return applyOp(view, env.t, announcer(env.callbacks), op);
  },
};
