import { allowsChild, parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { toggleMark } from '@tiptap/pm/commands';
import { closeHistory } from '@tiptap/pm/history';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, TextSelection, type EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { elementNameOf } from '../page/sharedAttributes';
import { markType, nodeType } from '../page/schemaAccess';
import type { CommandResult } from '../view/types';

/**
 * Format › More formatting (ADR 0055 part 3 to 5): the text marks the standard has besides bold, italic and
 * the like, the collapsible text and the ruby annotation. The rules come from the XSD through
 * `allowsChild`; this file keeps no list of what may go where.
 */

/** The marks of the main list, then the old HTML ones of the submenu (the XML element is the mark's). */
export const MORE_MARKS = [
  'abbr',
  'dfn',
  'cite',
  'q',
  'kbd',
  'samp',
  'var',
  'bdi',
  'bdo',
  'small',
  'b',
  'i',
  'html_label',
] as const;
export const OLD_MARKS = ['big', 'tt', 'acronym'] as const;
export type MoreMark = (typeof MORE_MARKS)[number] | (typeof OLD_MARKS)[number];

/** The marks that ask for a value first (a dialog), and the attribute that value is. */
export const MARK_ASKS: Readonly<Partial<Record<MoreMark, 'title' | 'cite' | 'dir'>>> = {
  q: 'cite',
  bdo: 'dir',
};

export const isMoreMark = (name: string): name is MoreMark =>
  (MORE_MARKS as readonly string[]).includes(name) ||
  (OLD_MARKS as readonly string[]).includes(name);

const OK: CommandResult = { ok: true };
const refused = (reasonKey: string): CommandResult => ({ ok: false, reasonKey });

/** Names of the marks on the selection (all of it for a range, the stored or surrounding marks for a caret). */
export function marksAtSelection(state: EditorState): string[] {
  const { from, to, empty, $from } = state.selection;
  const names: string[] = [];
  for (const type of Object.values(state.schema.marks)) {
    const on = empty
      ? !!type.isInSet(state.storedMarks ?? $from.marks())
      : state.doc.rangeHasMark(from, to, type);
    if (on) names.push(type.name);
  }
  return names;
}

/** Whether the mark may be put on the selection: every textblock it touches takes that mark. */
export function markCheck(state: EditorState, name: MoreMark): CommandResult {
  const type = markType(name);
  if (marksAtSelection(state).includes(name)) return OK; // taking it off is always fine
  const { from, to, empty, $from } = state.selection;
  if (state.selection instanceof NodeSelection) return refused('editor.page.more.reason.notText');
  let ok = true;
  if (empty) ok = $from.parent.inlineContent && $from.parent.type.allowsMarkType(type);
  else
    state.doc.nodesBetween(from, to, (node) => {
      if (node.isTextblock && !node.type.allowsMarkType(type)) ok = false;
      return true;
    });
  return ok ? OK : refused('editor.page.more.reason.markNotHere');
}

/** Puts the mark on the selection, or takes it off when it is there; `attrs` fill the dialog's value. */
export function toggleMoreMark(
  view: EditorView,
  name: MoreMark,
  attrs: Readonly<Record<string, string>> = {},
): boolean {
  const type = markType(name);
  const own: Record<string, unknown> = {};
  const extra: Record<string, string> = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (v === '') continue;
    if (k === 'dir') own['dir'] = v;
    else if (k === 'cite') own['cite'] = v;
    else extra[k] = v;
  }
  if (Object.keys(extra).length > 0) own['extra'] = extra;
  const { dispatch, state } = view;
  const on = marksAtSelection(state).includes(name);
  if (on) return toggleMark(type)(state, dispatch);
  return toggleMark(type, own)(state, dispatch);
}

// ---- collapsible text ---------------------------------------------------------------------------------

/** The XML element a page node is written as (`qti-item-body` for the page itself). */
const elementOf = (node: PMNode, root: boolean): string | undefined =>
  root ? 'qti-item-body' : elementNameOf({ type: node.type, attrs: node.attrs });

export interface CollapsiblePlace {
  /** Position to put the block at. */
  readonly at: number;
  /** True when the block goes into a new `div`, because the container does not take `details` itself. */
  readonly wrap: boolean;
}

/**
 * Where a collapsible block can go from the cursor: after the block the cursor is in, at the nearest
 * level whose container takes `details`, or a `div` that holds it (XSD: `details` is not allowed directly
 * in the item body, in a paragraph or in feedback). `null` when no level takes either.
 */
export function collapsiblePlace(state: EditorState): CollapsiblePlace | null {
  const { $from } = state.selection;
  for (let d = $from.depth - 1; d >= 0; d -= 1) {
    const container = elementOf($from.node(d), d === 0);
    if (container === undefined) continue;
    // The XSD lets a caption hold `details`, but the caption of this editor holds text only: the block
    // goes after the figure, not between its parts.
    if ($from.node(d + 1).type.name === 'figcaption') continue;
    const at = $from.after(d + 1);
    // The page has to take it there too: inside a gap match question the XSD allows blocks after
    // the gaps, but on the page a block there would split the question in two (see `tablePlace`).
    const index = $from.index(d) + 1;
    const fits = (name: string) => $from.node(d).canReplaceWith(index, index, nodeType(name));
    if (allowsChild(container, 'details') && fits('details')) return { at, wrap: false };
    if (allowsChild(container, 'div') && fits('section_block')) return { at, wrap: true };
  }
  return null;
}

export function collapsibleCheck(state: EditorState): CommandResult {
  return collapsiblePlace(state) ? OK : refused('editor.page.more.reason.collapsibleNotHere');
}

/** Inserts *Collapsible text*: a summary and an empty paragraph, in one undo step. */
export function insertCollapsible(view: EditorView, title: string): CommandResult {
  const place = collapsiblePlace(view.state);
  if (!place) return refused('editor.page.more.reason.collapsibleNotHere');
  const summary = nodeType('summary').create(
    null,
    title === '' ? null : view.state.schema.text(title),
  );
  const details = nodeType('details').create(null, [summary, nodeType('paragraph').create()]);
  const node = place.wrap ? nodeType('section_block').create(null, details) : details;
  const tr = view.state.tr.insert(place.at, Fragment.from(node));
  // The cursor goes to the summary, so the author can type the title right away.
  const summaryStart = place.at + (place.wrap ? 2 : 1);
  tr.setSelection(TextSelection.create(tr.doc, summaryStart + (title === '' ? 0 : title.length)));
  view.dispatch(closeHistory(tr).scrollIntoView());
  return OK;
}

// ---- ruby --------------------------------------------------------------------------------------------

export interface RubyValues {
  readonly base: string;
  readonly reading: string;
  /** Brackets (`rp`) for browsers without ruby support. */
  readonly brackets: boolean;
  /** Optional `rtc` (a second annotation row); empty for none. */
  readonly rtc: string;
}

const esc = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const QTI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

/** `<ruby>base<rp>(</rp><rt>reading</rt><rp>)</rp></ruby>`, the HTML5 form (ADR 0055 part 4). */
export function rubyElement(v: RubyValues): XmlElement {
  const rp = (b: string) => (v.brackets ? `<rp>${b}</rp>` : '');
  // With a second row of reading the base is an `rb` (the complex form of the XSD); else plain text.
  const base = v.rtc === '' ? esc(v.base) : `<rb>${esc(v.base)}</rb>`;
  const rtc = v.rtc === '' ? '' : `<rtc><rt>${esc(v.rtc)}</rt></rtc>`;
  const root = parseXml(
    `<ruby xmlns="${QTI_NS}">${base}${rp('(')}<rt>${esc(v.reading)}</rt>${rp(')')}${rtc}</ruby>`,
  ).root;
  // The namespace is the page's own: written once on the item, not again on the element.
  const strip = (el: XmlElement): void => {
    el.namespaces = {};
    for (const c of el.children) if (c.kind === 'element') strip(c);
  };
  strip(root);
  return root;
}

const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : ''))
    .join('');

/** The values of an existing ruby element, for the dialog. */
export function rubyValues(xml: XmlElement): RubyValues {
  const own = xml.children;
  const rt = own.find((c): c is XmlElement => c.kind === 'element' && c.name === 'rt');
  const rtc = own.find((c): c is XmlElement => c.kind === 'element' && c.name === 'rtc');
  return {
    base: own
      .map((c) =>
        c.kind === 'text' ? c.value : c.kind === 'element' && c.name === 'rb' ? textOf(c) : '',
      )
      .join(''),
    reading: rt ? textOf(rt) : '',
    brackets: own.some((c) => c.kind === 'element' && c.name === 'rp'),
    rtc: rtc ? textOf(rtc) : '',
  };
}

export function rubyCheck(state: EditorState): CommandResult {
  const { $from } = state.selection;
  if (state.selection instanceof NodeSelection && state.selection.node.type.name === 'ruby')
    return OK;
  return $from.parent.inlineContent ? OK : refused('editor.page.more.reason.rubyNotHere');
}

/** Inserts a ruby annotation at the cursor (replacing the selection), or changes the one at `pos`. */
export function setRuby(view: EditorView, values: RubyValues, pos?: number): CommandResult {
  const node = nodeType('ruby').create({ xml: rubyElement(values) });
  const tr = view.state.tr;
  if (pos !== undefined) tr.replaceWith(pos, pos + 1, node);
  else tr.replaceSelectionWith(node, false);
  view.dispatch(closeHistory(tr).scrollIntoView());
  return OK;
}
