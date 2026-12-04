import type { Mark, Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { schema } from '../page/schema';
import { readSsml, SSML_ATTR, writeSsml, type SsmlObject } from './speechSsml';
import { readSuppress, SUPPRESS_ATTR, type SuppressChoice } from './speechSuppress';

/**
 * Edits of the text of the page for pronunciation, "don't read aloud", key-word emphasis and
 * language (ADR 0043). All of them are span marks (`span_attrs`, `keyword`) so they are plain
 * ProseMirror transactions: one undo step, also for "the same for the other places".
 */

export interface TextRange {
  from: number;
  to: number;
}

const WORD = /[\p{L}\p{N}_'’-]/u;
const LEAF = '￼';

/** The words (or the formula) the speech entries work on: the selection, else the word at the caret. */
export function speechRange(
  state: EditorState,
): (TextRange & { text: string; formula: boolean }) | null {
  const sel = state.selection;
  if (sel instanceof NodeSelection) {
    return sel.node.type.name === 'math'
      ? { from: sel.from, to: sel.to, text: '', formula: true }
      : null;
  }
  if (!sel.empty) {
    // Selections inside one text block only: a span mark does not cross blocks.
    if (!sel.$from.sameParent(sel.$to) || !sel.$from.parent.isTextblock) return null;
    const text = state.doc.textBetween(sel.from, sel.to, '', LEAF);
    const lead = text.length - text.trimStart().length;
    const trimmed = text.trim();
    if (trimmed === '' || trimmed.includes(LEAF)) return null;
    return {
      from: sel.from + lead,
      to: sel.from + lead + trimmed.length,
      text: trimmed,
      formula: false,
    };
  }
  const $pos = sel.$from;
  if (!$pos.parent.isTextblock) return null;
  const block = $pos.parent.textBetween(0, $pos.parent.content.size, '', LEAF);
  let a = $pos.parentOffset;
  let b = a;
  while (a > 0 && WORD.test(block.charAt(a - 1))) a--;
  while (b < block.length && WORD.test(block.charAt(b))) b++;
  if (a === b) return null;
  const start = $pos.start();
  return { from: start + a, to: start + b, text: block.slice(a, b), formula: false };
}

/** The other places in the item where the same word or phrase stands (whole words, same case). */
export function otherPlaces(doc: PMNode, text: string, own: TextRange): TextRange[] {
  const out: TextRange[] = [];
  if (text === '') return out;
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    const block = node.textBetween(0, node.content.size, '', LEAF);
    const start = pos + 1;
    let i = block.indexOf(text);
    while (i !== -1) {
      const before = i > 0 ? block.charAt(i - 1) : '';
      const after = block.charAt(i + text.length);
      const whole = !(before && WORD.test(before)) && !(after && WORD.test(after));
      const range = { from: start + i, to: start + i + text.length };
      if (whole && !(range.from === own.from && range.to === own.to)) out.push(range);
      i = block.indexOf(text, i + text.length);
    }
    return false;
  });
  return out;
}

const spanType = () => {
  const t = schema.marks['span_attrs'];
  if (!t) throw new Error('span_attrs mark missing');
  return t;
};

const isPlainSpan = (m: Mark): boolean => m.type === spanType();

/** What a span mark carries besides what the editor sets here; used to drop a mark that is empty. */
function emptyMark(m: Mark): boolean {
  const a = m.attrs as Record<string, unknown>;
  const empty = (v: unknown) => v === null || v === undefined || v === '';
  const none = (o: unknown) => o === null || o === undefined || Object.keys(o).length === 0;
  return (
    empty(a['id']) &&
    ((a['classes'] as string[] | undefined) ?? []).length === 0 &&
    empty(a['lang']) &&
    empty(a['xmlLang']) &&
    empty(a['dir']) &&
    empty(a['label']) &&
    empty(a['role']) &&
    none(a['aria']) &&
    none(a['data']) &&
    none(a['extra'])
  );
}

export interface SpanPatch {
  /** `data-*` attributes by full name; `null` removes. */
  data?: Record<string, string | null>;
  /** `lang`; `null` removes. */
  lang?: string | null;
}

const patchTouches = (m: Mark, patch: SpanPatch): boolean => {
  const data = (m.attrs['data'] as Record<string, string> | undefined) ?? {};
  if (patch.data && Object.keys(patch.data).some((k) => k in data)) return true;
  const lang = m.attrs['lang'] as string | null | undefined;
  return patch.lang !== undefined && lang !== null && lang !== undefined;
};

function patched(m: Mark, patch: SpanPatch): Mark {
  const data = { ...((m.attrs['data'] as Record<string, string> | undefined) ?? {}) };
  for (const [k, v] of Object.entries(patch.data ?? {})) {
    if (v === null) Reflect.deleteProperty(data, k);
    else data[k] = v;
  }
  const attrs: Record<string, unknown> = { ...m.attrs, data };
  if (patch.lang !== undefined) attrs['lang'] = patch.lang;
  return spanType().create(attrs);
}

/**
 * Sets (or removes) attributes on a span around the range. An existing span that already carries
 * one of the attributes is changed; otherwise a span of its own is added. Spans left empty go away.
 */
export function patchSpan(tr: Transaction, range: TextRange, patch: SpanPatch): void {
  const fresh = patched(spanType().create(), patch);
  tr.doc.nodesBetween(range.from, range.to, (node, pos) => {
    if (!node.isInline) return true;
    const a = Math.max(range.from, pos);
    const b = Math.min(range.to, pos + node.nodeSize);
    if (a >= b) return false;
    const touched = node.marks.filter((m) => isPlainSpan(m) && patchTouches(m, patch));
    if (touched.length === 0) {
      if (!emptyMark(fresh)) tr.addMark(a, b, fresh);
      return false;
    }
    for (const m of touched) {
      tr.removeMark(a, b, m);
      const next = patched(m, patch);
      if (!emptyMark(next)) tr.addMark(a, b, next);
    }
    return false;
  });
}

/** What the range carries now (first value found). */
export interface SpeechState {
  ssml: SsmlObject;
  ssmlValid: boolean;
  suppress: SuppressChoice;
  suppressInvalid: string | null;
  keyword: boolean;
  lang: string | null;
}

export function speechStateOf(doc: PMNode, range: TextRange): SpeechState {
  let ssmlRaw: string | undefined;
  let suppressRaw: string | undefined;
  let keyword = false;
  let lang: string | null = null;
  doc.nodesBetween(range.from, Math.max(range.to, range.from + 1), (node) => {
    if (!node.isInline) return true;
    for (const m of node.marks) {
      if (m.type === schema.marks['keyword']) keyword = true;
      if (!isPlainSpan(m)) continue;
      const data = (m.attrs['data'] as Record<string, string> | undefined) ?? {};
      ssmlRaw ??= data[SSML_ATTR];
      suppressRaw ??= data[SUPPRESS_ATTR];
      const l = m.attrs['lang'] as string | null | undefined;
      if (l !== null && l !== undefined && lang === null) lang = l;
    }
    return false;
  });
  const s = readSsml(ssmlRaw);
  const sup = readSuppress(suppressRaw);
  return {
    ssml: s.data,
    ssmlValid: s.valid,
    suppress: sup.choice,
    suppressInvalid: sup.invalid,
    keyword,
    lang,
  };
}

const sortedDescending = (ranges: TextRange[]) => [...ranges].sort((x, y) => y.from - x.from);

/** Pronunciation on the range and, when given, on the other places: one transaction. */
export function applySsml(
  state: EditorState,
  range: TextRange,
  data: SsmlObject,
  others: TextRange[] = [],
): Transaction {
  const tr = state.tr;
  const value = writeSsml(data);
  for (const r of [range, ...sortedDescending(others)])
    patchSpan(tr, r, { data: { [SSML_ATTR]: value } });
  return tr;
}

/** `data-qti-suppress-tts` on the range (and the other places). `''` removes it. */
export function applySuppress(
  state: EditorState,
  range: TextRange,
  choice: SuppressChoice,
  others: TextRange[] = [],
): Transaction {
  const tr = state.tr;
  for (const r of [range, ...sortedDescending(others)])
    patchSpan(tr, r, { data: { [SUPPRESS_ATTR]: choice === '' ? null : choice } });
  return tr;
}

/** `lang` on the range (and the other places); `null` or `''` removes it. Never guessed. */
export function applyLanguage(
  state: EditorState,
  range: TextRange,
  lang: string | null,
  others: TextRange[] = [],
): Transaction {
  const tr = state.tr;
  for (const r of [range, ...sortedDescending(others)])
    patchSpan(tr, r, { lang: lang === null || lang === '' ? null : lang });
  return tr;
}

/** The `qti-keyword-emphasis` span on the range (and the other places). */
export function applyKeywordEmphasis(
  state: EditorState,
  range: TextRange,
  on: boolean,
  others: TextRange[] = [],
): Transaction {
  const tr = state.tr;
  const type = schema.marks['keyword'];
  if (!type) return tr;
  for (const r of [range, ...sortedDescending(others)]) {
    if (on) tr.addMark(r.from, r.to, type.create());
    else tr.removeMark(r.from, r.to, type);
  }
  return tr;
}
