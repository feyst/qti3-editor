import { parseXml, serializeXml, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { interactionName } from './nodeViews';
import { toggleMark } from '@tiptap/pm/commands';
import { closeHistory } from '@tiptap/pm/history';
import { type Fragment, type Node as PMNode, type NodeType } from '@tiptap/pm/model';
import {
  type EditorState,
  NodeSelection,
  TextSelection,
  type Transaction,
  Selection,
} from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import {
  blockLabel,
  deleteBlock,
  enterBlock,
  moveBlock,
  selectBlock,
  topBlock,
} from '../page/blockModel';
import { parseMathML } from '../page/formula';
import {
  collapsibleCheck,
  insertCollapsible,
  isMoreMark,
  markCheck,
  MARK_ASKS,
  rubyCheck,
  setRuby,
  toggleMoreMark,
  marksAtSelection,
} from '../format/more';
import { type InsertCheck, type InsertKind, canInsert, canHoldBlock } from '../page/insertRules';
import { flowOutcomesOf, flowUseOf } from './flowPlugin';
import { printedVariable } from '../template/variables';
import { createMathNode } from '../page/formula';
import { headingShift } from '../page/schema';
import { elementOf, markType, nodeType } from '../page/schemaAccess';
import { freeResponseIdentifier } from './choice';
import { createObject } from './interactions/embeddedObject';
import { linkCheck } from './link';
import { tableCheck } from './table';
import { type TableEditId } from './tableEdit';
import { tableSpanOrEditCheck, type TableSpanId } from './tableSpan';
import { listCheck } from './lists';
import { plainBlock } from './blockStyles';
import { answerTarget, putPictureInAnswer } from './interactions/answerPictureCommand';
import { commandOf, kindById } from './interactions/registry';
import { selectedWord, takenIdentifiers } from './interactions/textShared';
import './interactions';
import { pasteTextOnlyFromClipboard, undoPaste } from './pastePlugin';
import type { CommandResult, PageCommandId, PageEditorCallbacks, Translate } from './types';

export interface CommandEnv {
  t: Translate;
  callbacks: PageEditorCallbacks;
  /** The item as Save would write it now (for Try it and the preview score). */
  item?: () => ItemDocument;
  /** Where the cards of the text are, when they are not in `item` (a shared text, a pop-up). */
  catalogItem?: () => ItemDocument;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

const OK: InsertCheck = { ok: true };

/** `<xi:include href="…"/>` as the model reads it. */
export const includeElement = (href: string): XmlElement =>
  parseXml(
    `<xi:include xmlns:xi="http://www.w3.org/2001/XInclude" href="${href.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')}"/>`,
  ).root;

/** The insert rule of a command; an include is a block or in the text by its `mode`. */
function insertKindOf(id: PageCommandId, args: Record<string, unknown>): InsertKind | undefined {
  if (id === 'insert.include') {
    if (args['mode'] === 'inline') return 'includeInline';
    return args['mode'] === 'block' ? 'includeBlock' : 'include';
  }
  if (id === 'insert.interaction' && INLINE_KINDS.has(str(args['kind'])))
    return 'inlineInteraction';
  return INSERT_KIND[id];
}

const INSERT_KIND: Partial<Record<PageCommandId, InsertKind>> = {
  'insert.choice': 'blockInteraction',
  'insert.interaction': 'blockInteraction',
  'insert.formula': 'formula',
  'insert.horizontalLine': 'horizontalLine',
  'insert.image': 'image',
  'insert.object': 'image',
  'insert.feedbackBlock': 'feedbackBlock',
  'insert.feedbackInline': 'feedbackBlock',
  'insert.rubricBlock': 'rubricBlock',
};

const MARK_OF: Record<string, string> = {
  'mark.strong': 'strong',
  'mark.em': 'em',
  'mark.underline': 'underline',
  'mark.sub': 'sub',
  'mark.sup': 'sup',
  'mark.link': 'link',
};

// ---- 3c endattempt ----
const INLINE_KINDS = new Set(['inline-choice', 'text-entry', 'end-attempt']);
const FROM_TEXT_KINDS = new Set(['gap-match', 'hottext']);

/** Whether a text block with words in it comes before `pos` (the question is already typed). */
function hasTextAbove(doc: PMNode, pos: number): boolean {
  let found = false;
  doc.nodesBetween(0, pos, (n) => {
    if (n.isTextblock && n.textContent.trim() !== '') found = true;
    return !found;
  });
  return found;
}

const refused = (reasonKey: string): CommandResult => ({ ok: false, reasonKey });

/**
 * Whether a command is allowed at the selection, without running it. For `insert.interaction`
 * `args.kind` says which kind: a gap match or hottext needs a selected word (or an empty
 * paragraph for the placeholder sentence), and nothing goes into a sentence that already holds
 * a dropdown or an answer box (NEST-01). The `make.*` commands need a selected word.
 */
export function canRunCommand(
  state: EditorState,
  id: PageCommandId,
  args: Record<string, unknown> = {},
): CommandResult {
  const kind = insertKindOf(id, args);
  const sel = state.selection;
  if (id === 'insert.interaction') {
    const which = str(args['kind']);
    const check = canInsert(kind ?? 'blockInteraction', sel.$from, { flow: flowUseOf(state) });
    if (!check.ok) return check;
    // Where the page itself takes no object in the line (preformatted text).
    const { $from } = sel;
    if (
      INLINE_KINDS.has(which) &&
      $from.parent.inlineContent &&
      !$from.parent.canReplaceWith($from.index(), $from.index(), nodeType('interaction_inline'))
    )
      return refused('editor.page.insert.reason.inQuestionPart');
    if (FROM_TEXT_KINDS.has(which)) return textKindCheck(state);
    return OK;
  }
  if (id === 'link.edit') return linkCheck(state);
  if (id === 'insert.table') return tableCheck(state);
  if (id.startsWith('table.')) return tableSpanOrEditCheck(state, id as TableEditId | TableSpanId);
  if (id.startsWith('list.')) return listCheck(state, id as Parameters<typeof listCheck>[1]);
  if (id === 'insert.collapsible') return collapsibleCheck(state);
  if (id === 'insert.ruby') return rubyCheck(state);
  if (id.startsWith('mark.') && isMoreMark(id.slice('mark.'.length)))
    return markCheck(state, id.slice('mark.'.length) as Parameters<typeof markCheck>[1]);
  if (id === 'insert.printedVariable') return printedCheck(state, str(args['identifier']));
  if (id === 'make.gap' || id === 'make.hottext') {
    const check = canInsert('inlineInteraction', sel.$from, {
      flow: flowUseOf(state),
      inTextQuestionOk: true,
    });
    return check.ok ? textKindCheck(state) : check;
  }
  if (id === 'make.dropdown' || id === 'make.answerBox') {
    const check = canInsert('inlineInteraction', sel.$from, {
      flow: flowUseOf(state),
      inTextQuestionOk: true,
    });
    if (!check.ok) return check;
    return selectedWord(state) === 'empty' ? refused('editor.interaction.insert.notFromText') : OK;
  }
  if (kind) return canInsert(kind, sel.$from, { flow: flowUseOf(state) });
  return OK;
}

/**
 * A printed variable shows an outcome of the test in the text of instructions or test feedback
 * (impl§4.8.4), always inside a paragraph (never directly in the content body, info§5.161). The
 * choices are the outcomes the page was given; a shared text has no variables.
 */
function printedCheck(state: EditorState, identifier: string): CommandResult {
  const use = flowUseOf(state);
  if (use === null || use === 'stimulus' || !state.selection.$from.parent.inlineContent)
    return refused('editor.page.insert.reason.printedNotHere');
  const outcomes = flowOutcomesOf(state);
  if (outcomes.length === 0 || (identifier !== '' && !outcomes.includes(identifier)))
    return refused('editor.page.insert.reason.printedNoOutcome');
  return OK;
}

/** A gap or selectable word is made from a selected word (or in an empty paragraph, a placeholder). */
function textKindCheck(state: EditorState): CommandResult {
  const { $from } = state.selection;
  const inside = ['gm_paragraph', 'ht_paragraph'].includes($from.parent.type.name);
  const word = selectedWord(state);
  if (word !== 'empty' && word !== 'notText') {
    if ($from.parent.content.content.some((c) => c.type.name === 'interaction_inline'))
      return refused('editor.interaction.insert.sentenceHasInline');
    return OK;
  }
  if (word === 'notText') return refused('editor.interaction.insert.plainWord');
  if (!inside && $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0)
    return OK;
  return refused('editor.interaction.insert.selectWord');
}

// ---- placing nodes -----------------------------------------------------------------------------

/**
 * Puts a block at the cursor: an empty paragraph is replaced, otherwise it goes after the nearest
 * block (at any depth) whose parent accepts it. Returns its position, or `null` when nothing fits.
 * A block that ends up last in the document gets an empty paragraph behind it to type in.
 */
function placeBlock(tr: Transaction, node: PMNode, after?: number): number | null {
  const sel = tr.selection;
  const { $from } = sel;
  let at: number | null = null;
  if (after !== undefined) {
    const $a = tr.doc.resolve(after);
    if ($a.parent.canReplaceWith($a.index(), $a.index(), node.type)) {
      tr.insert(after, node);
      at = after;
    }
  } else if (sel instanceof NodeSelection && !sel.node.isInline) {
    if ($from.parent.canReplaceWith($from.index() + 1, $from.index() + 1, node.type)) {
      tr.insert(sel.to, node);
      at = sel.to;
    }
  } else if (
    $from.parent.isTextblock &&
    $from.parent.content.size === 0 &&
    $from.depth >= 1 &&
    $from
      .node($from.depth - 1)
      .canReplaceWith($from.index($from.depth - 1), $from.index($from.depth - 1) + 1, node.type)
  ) {
    at = $from.before();
    tr.replaceWith(at, $from.after(), node);
  } else {
    for (let d = $from.depth; d >= 1 && at === null; d -= 1) {
      const index = $from.indexAfter(d - 1);
      if ($from.node(d - 1).canReplaceWith(index, index, node.type)) {
        at = $from.after(d);
        tr.insert(at, node);
      }
    }
  }
  if (at === null) return null;
  const $at = tr.doc.resolve(at);
  if ($at.parent.type.name === 'doc' && $at.index() === tr.doc.childCount - 1) {
    tr.insert(at + node.nodeSize, nodeType('paragraph').create());
  }
  return at;
}

/** Puts an inline atom at the cursor; where text cannot go, in a new paragraph after the block. */
function placeInline(tr: Transaction, node: PMNode, after?: number): number {
  const { $from, $to } = tr.selection;
  if (
    after === undefined &&
    $from.parent.inlineContent &&
    $from.parent.canReplaceWith($from.index(), $to.index(), node.type)
  ) {
    const at = $from.pos;
    tr.replaceSelectionWith(node, false);
    return at;
  }
  const para = nodeType('paragraph').create(null, node);
  const at = placeBlock(tr, para, after);
  return at === null ? tr.selection.from : at + 1;
}

// ---- insert commands ---------------------------------------------------------------------------

function refusal(check: Extract<InsertCheck, { ok: false }>, env: CommandEnv): CommandResult {
  const text = env.t(check.reasonKey);
  env.callbacks.status(text);
  env.callbacks.announce(text);
  return check;
}

function insertCommand(
  view: EditorView,
  id: PageCommandId,
  env: CommandEnv,
  args: Record<string, unknown>,
  after?: number,
): CommandResult {
  const { state } = view;
  const kind = insertKindOf(id, args);
  // An explicit place (`at`, from the Add feedback dialog) is chosen by the author: the cursor does not count.
  if (kind && after === undefined && typeof args['at'] !== 'number') {
    const check = canInsert(kind, state.selection.$from, { flow: flowUseOf(state) });
    if (!check.ok) return refusal(check, env);
  }
  const tr = state.tr;
  const said = (key: string) => {
    env.callbacks.announce(env.t(key));
  };

  switch (id) {
    case 'insert.choice':
    case 'insert.interaction': {
      const kindId = id === 'insert.choice' ? 'choice' : str(args['kind']) || 'choice';
      const made = kindById(kindId);
      if (!made) return OK;
      // Every response identifier in the item, also on the nodes that keep it in `xmlAttrs` (gap match,
      // inline objects): two interactions must never share one (ASI 3.0.1, 5.x response-identifier).
      const taken = new Set<string>(takenIdentifiers(state.doc).responses);
      state.doc.descendants((n) => {
        const rid = elementOf(n)?.attributes['response-identifier'];
        if (rid) taken.add(rid);
      });
      if (made.insert) return made.insert(view, env, freeResponseIdentifier(taken), args);
      if (made.inline) return OK;
      // ---- 3c media ----
      const ask = made.dialog?.(args);
      if (ask) {
        env.callbacks.requestDialog(ask);
        return OK;
      }
      const { xml, key } = made.create(freeResponseIdentifier(taken), args);
      const at = placeBlock(tr, nodeType('interaction').create({ xml, key }), after);
      if (at === null) return OK;
      tr.setSelection(NodeSelection.create(tr.doc, at));
      // The focus goes to the first control of the new object (the prompt, interacties.md 4.2); when
      // the question is already typed above, to the first answer instead.
      const textAbove = hasTextAbove(tr.doc, at);
      // Only a question with rows of answers has a first answer to go to; the sentence says where
      // the cursor is (walkthrough 2026-12-26).
      env.callbacks.announce(
        env.t(
          !made.afterTextControl
            ? 'editor.page.cmd.questionAdded'
            : textAbove
              ? 'editor.page.cmd.questionAddedAtAnswer'
              : 'editor.page.cmd.questionAddedWithAnswers',
          { kind: interactionName(env.t, xml) },
        ),
      );
      view.dispatch(closeHistory(tr).scrollIntoView());
      const control = textAbove ? (made.afterTextControl ?? made.firstControl) : made.firstControl;
      const dom = view.nodeDOM(at);
      if (dom instanceof HTMLElement) dom.querySelector<HTMLElement>(control)?.focus();
      return OK;
    }
    case 'insert.feedbackBlock': {
      // The block shows for a right answer to the (first) question, so that it has a rule that
      // sets it (ADR 0029 section 2b); the rule is written on save. Without a question: plain.
      let question: string | undefined;
      state.doc.descendants((n) => {
        const rid = elementOf(n)?.attributes['response-identifier'];
        if (rid && question === undefined) question = rid;
        return true;
      });
      const mark = question === undefined ? 'correct' : `${question}_RIGHT`;
      const node = nodeType('feedback_block').create(
        {
          'outcome-identifier': (args['outcomeIdentifier'] as string | undefined) ?? 'FEEDBACK',
          identifier: (args['identifier'] as string | undefined) ?? mark,
          'show-hide': (args['showHide'] as string | undefined) ?? 'show',
        },
        nodeType('paragraph').create(),
      );
      const target = typeof args['at'] === 'number' ? args['at'] : after;
      const at = placeBlock(tr, node, target);
      if (at === null) return OK;
      tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1), 1));
      said('editor.page.cmd.feedbackInserted');
      break;
    }
    case 'insert.feedbackInline': {
      // Feedback inside a sentence (ADR 0042): the selected words become the feedback, or an empty
      // one is put at the cursor. It shows for a right answer to the first question, like the block.
      let question: string | undefined;
      state.doc.descendants((n) => {
        const rid = elementOf(n)?.attributes['response-identifier'];
        if (rid && question === undefined) question = rid;
        return true;
      });
      const attrs = {
        'outcome-identifier': (args['outcomeIdentifier'] as string | undefined) ?? 'FEEDBACK',
        identifier:
          (args['identifier'] as string | undefined) ??
          (question === undefined ? 'correct' : `${question}_RIGHT`),
        'show-hide': (args['showHide'] as string | undefined) ?? 'show',
      };
      const type = nodeType('feedback_inline');
      // The selected words keep their marks and inline objects (bold, formulas, ...). A selection
      // over more than one block, or one the feedback cannot hold, is refused: nothing is dropped.
      const { $from, $to } = tr.selection;
      let content: Fragment | undefined;
      if (!tr.selection.empty) {
        const inOne = $from.sameParent($to) && $from.parent.inlineContent;
        const cut = inOne ? $from.parent.content.cut($from.parentOffset, $to.parentOffset) : null;
        if (!cut || !type.validContent(cut)) {
          const reasonKey = 'editor.page.cmd.feedbackInlineSelection';
          env.callbacks.status(env.t(reasonKey));
          env.callbacks.announce(env.t(reasonKey));
          return { ok: false, reasonKey };
        }
        content = cut;
      }
      const node = type.create(attrs, content);
      const at = placeInline(tr, node, after);
      tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1), 1));
      said('editor.page.cmd.feedbackInserted');
      break;
    }
    case 'insert.include': {
      // An include of a fragment of the package (ADR 0019, addition of 2026-12-05): the page keeps
      // the `xi:include` as it is; `href` is relative to this document. No `parse`, no `xpointer`.
      const href = str(args['href']);
      if (href === '') return OK;
      const xml = includeElement(href);
      const inline = args['mode'] === 'inline';
      const node = nodeType(inline ? 'xinclude_inline' : 'xinclude_block').create({ xml });
      const at = inline ? placeInline(tr, node, after) : placeBlock(tr, node, after);
      if (at === null) return OK;
      tr.setSelection(NodeSelection.create(tr.doc, at));
      said('editor.page.cmd.includeInserted');
      break;
    }
    case 'insert.rubricBlock': {
      // `use` is required (info§5.120.1): scoring rubrics for a scorer, otherwise instructions.
      // Without a choice the instructions are for the students (walkthrough instructies H2).
      const view = (args['view'] as string | undefined) ?? 'candidate';
      const node = nodeType('rubric_block').create(
        {
          view,
          use:
            (args['use'] as string | undefined) ?? (view === 'scorer' ? 'scoring' : 'instructions'),
        },
        nodeType('paragraph').create(),
      );
      const at = placeBlock(tr, node, after);
      if (at === null) return OK;
      tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1), 1));
      said('editor.page.cmd.rubricInserted');
      break;
    }
    case 'insert.printedVariable': {
      const identifier = str(args['identifier']);
      const check =
        identifier === ''
          ? refused('editor.page.insert.reason.printedNoOutcome')
          : printedCheck(state, identifier);
      if (!check.ok) {
        const text = env.t(check.reasonKey);
        env.callbacks.status(text);
        env.callbacks.announce(text);
        return check;
      }
      const node = nodeType('printed_variable').create({ xml: printedVariable(identifier) });
      const at = placeInline(tr, node, after);
      tr.setSelection(NodeSelection.create(tr.doc, at));
      said('editor.page.cmd.printedInserted');
      break;
    }
    case 'insert.horizontalLine': {
      const line = nodeType('horizontal_rule').create();
      const at = placeBlock(tr, line, after);
      if (at === null) return refused('editor.page.insert.reason.notHere');
      const next = at + line.nodeSize;
      // The cursor goes on under the line, in a new paragraph when text cannot follow it directly.
      if (!tr.doc.resolve(next).nodeAfter?.isTextblock)
        tr.insert(next, nodeType('paragraph').create());
      tr.setSelection(Selection.near(tr.doc.resolve(next + 1), 1));
      view.dispatch(closeHistory(tr).scrollIntoView());
      said('editor.page.cmd.horizontalLineInserted');
      return OK;
    }
    case 'insert.formula': {
      const parsed = parseMathML(str(args['mathml']));
      if (!parsed.ok) {
        env.callbacks.status(env.t(parsed.reasonKey));
        return { ok: false, reasonKey: parsed.reasonKey };
      }
      const spoken = (args['spoken'] as string | undefined)?.trim() || null;
      const node = createMathNode(parsed.element, spoken);
      const pos = args['pos'];
      let done: string;
      if (typeof pos === 'number' && state.doc.nodeAt(pos)?.type.name === 'math') {
        tr.replaceWith(pos, pos + 1, node);
        tr.setSelection(TextSelection.near(tr.doc.resolve(pos + 1)));
        done = 'editor.page.cmd.formulaChanged';
      } else {
        const at = placeInline(tr, node, after);
        tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1)));
        done = 'editor.page.cmd.formulaInserted';
      }
      env.callbacks.announce(
        parsed.removed.length === 0
          ? env.t(done)
          : `${env.t(done)} ${env.t('editor.page.cmd.formulaCleaned')}`,
      );
      break;
    }
    case 'insert.image': {
      const alt = str(args['alt']);
      const decorative = args['decorative'] === true;
      const described = alt.trim() !== '';
      const attrs = {
        src: str(args['src']),
        alt: described ? alt.trim() : '',
        needsDescription: !described && !decorative,
        // A size in pixels the author chose; `null` is the picture's own size. Without the keys the
        // size the picture has stays.
        ...('width' in args ? { width: sizeValue(args['width']) } : {}),
        ...('height' in args ? { height: sizeValue(args['height']) } : {}),
      };
      const pos = args['pos'];
      const existing = typeof pos === 'number' ? state.doc.nodeAt(pos) : null;
      if (typeof pos === 'number' && existing?.type.name === 'image') {
        tr.setNodeMarkup(pos, undefined, { ...existing.attrs, ...attrs, missingData: false });
        said('editor.page.cmd.imageChanged');
      } else {
        const at = placeInline(tr, nodeType('image').create(attrs), after);
        tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1)));
        env.callbacks.announce(
          env.t(
            attrs.needsDescription
              ? 'editor.page.cmd.imageNotDescribed'
              : 'editor.page.cmd.imageInserted',
          ),
        );
      }
      break;
    }
    case 'insert.object': {
      if (str(args['data']).trim() === '') {
        env.callbacks.requestDialog({ kind: 'objectInsert' });
        return OK;
      }
      const xml = createObject({
        data: str(args['data']),
        type: str(args['type']),
        width: str(args['width']),
        height: str(args['height']),
        fallback: str(args['fallback']),
      });
      const at = placeInline(tr, nodeType('opaque_inline').create({ xml }), after);
      tr.setSelection(NodeSelection.create(tr.doc, at));
      said('editor.page.cmd.objectInserted');
      break;
    }
    default:
      return OK;
  }
  view.dispatch(closeHistory(tr).scrollIntoView());
  // A block with text goes with the caret in it: the DOM selection is only written for a focused
  // view, and the command may run from a menu or a dialog.
  if (
    id === 'insert.feedbackBlock' ||
    id === 'insert.feedbackInline' ||
    id === 'insert.rubricBlock'
  )
    view.focus();
  return OK;
}

/** The alternative of a refused insertion: put it right after the quote, list, table or section. */
function insertAfterBlock(
  view: EditorView,
  env: CommandEnv,
  args: Record<string, unknown>,
): CommandResult {
  const target = args['kind'] as PageCommandId | undefined;
  const kind = target ? insertKindOf(target, args) : undefined;
  if (!target || !kind) return OK;
  const check = canInsert(kind, view.state.selection.$from, { flow: flowUseOf(view.state) });
  if (check.ok) return insertCommand(view, target, env, args);
  const alt = check.alternative;
  if (!alt) return refusal(check, env);
  const after = view.state.selection.$from.after(alt.depth);
  return insertCommand(view, target, env, args, after);
}

// ---- blocks, headings, marks -------------------------------------------------------------------

function setTextblockType(view: EditorView, type: NodeType, level?: number): boolean {
  const { state } = view;
  const tr = state.tr;
  const hits: number[] = [];
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
    if (!node.isTextblock || node.type.name === 'code_block') return true;
    const $pos = state.doc.resolve(pos);
    // A term or a caption keeps its own kind: a paragraph or heading cannot take its place.
    if (!$pos.parent.canReplaceWith($pos.index(), $pos.index() + 1, type)) return false;
    if (node.type !== type || (level !== undefined && node.attrs['level'] !== level)) {
      tr.setNodeMarkup(pos, type, level === undefined ? node.attrs : { ...node.attrs, level });
      hits.push(pos);
    }
    return false;
  });
  if (hits.length > 0) view.dispatch(closeHistory(tr).scrollIntoView());
  return hits.length > 0;
}

function headingCommand(view: EditorView, env: CommandEnv, ui: 1 | 2 | 3): void {
  const level = ui + headingShift.value;
  const { $from } = view.state.selection;
  const current = $from.parent;
  if (current.type.name === 'heading' && current.attrs['level'] === level) {
    setTextblockType(view, nodeType('paragraph'));
    env.callbacks.announce(env.t('editor.page.cmd.paragraph'));
    return;
  }
  if (setTextblockType(view, nodeType('heading'), level))
    env.callbacks.announce(env.t('editor.page.cmd.heading', { level: ui, tag: level }));
}

/** A picture size in whole pixels as the XML holds it, or `null` for none. */
function sizeValue(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^\d+$/.test(text) && Number(text) > 0 ? String(Number(text)) : null;
}

function markCommand(
  view: EditorView,
  env: CommandEnv,
  id: string,
  args: Record<string, unknown>,
): void {
  const more = id.slice('mark.'.length);
  if (isMoreMark(more)) {
    moreMarkCommand(view, env, more, args);
    return;
  }
  const name = MARK_OF[id];
  if (!name) return;
  const type = markType(name);
  const { from, to, empty, $from } = view.state.selection;
  const isOn = () =>
    empty
      ? !!type.isInSet(view.state.storedMarks ?? $from.marks())
      : view.state.doc.rangeHasMark(from, to, type);
  const was = isOn();
  if (name === 'link') {
    const href = typeof args['href'] === 'string' ? args['href'] : '';
    if (href === '' && !was) return;
    if (href === '' || was) toggleMark(type)(view.state, view.dispatch);
    if (href !== '') toggleMark(type, { href })(view.state, view.dispatch);
  } else {
    toggleMark(type)(view.state, view.dispatch);
  }
  env.callbacks.announce(env.t(`editor.page.cmd.mark.${name}.${isOn() ? 'on' : 'off'}`));
}

function collapsibleCommand(
  view: EditorView,
  env: CommandEnv,
  args: Record<string, unknown>,
): CommandResult {
  const result = insertCollapsible(view, str(args['title']));
  if (result.ok) env.callbacks.announce(env.t('editor.page.cmd.collapsibleInserted'));
  else env.callbacks.status(env.t(result.reasonKey));
  return result;
}

function rubyCommand(
  view: EditorView,
  env: CommandEnv,
  args: Record<string, unknown>,
): CommandResult {
  const check = rubyCheck(view.state);
  if (!check.ok) {
    env.callbacks.status(env.t(check.reasonKey));
    return check;
  }
  const sel = view.state.selection;
  const onRuby = sel instanceof NodeSelection && sel.node.type.name === 'ruby';
  const pos = typeof args['pos'] === 'number' ? args['pos'] : onRuby ? sel.from : undefined;
  if (typeof args['reading'] !== 'string') {
    const base = view.state.doc.textBetween(sel.from, sel.to, ' ');
    env.callbacks.requestDialog({ kind: 'ruby', pos: pos ?? null, base });
    return OK;
  }
  const result = setRuby(
    view,
    {
      base: str(args['base']),
      reading: args['reading'],
      brackets: args['brackets'] === true,
      rtc: str(args['rtc']),
    },
    pos,
  );
  env.callbacks.announce(env.t('editor.page.cmd.rubyInserted'));
  return result;
}

/** ADR 0055: the marks of *Format › More formatting*. Some ask for a value first (the dialog). */
function moreMarkCommand(
  view: EditorView,
  env: CommandEnv,
  name: Parameters<typeof toggleMoreMark>[1],
  args: Record<string, unknown>,
): void {
  const check = markCheck(view.state, name);
  if (!check.ok) {
    const text = env.t(check.reasonKey);
    env.callbacks.status(text);
    env.callbacks.announce(text);
    return;
  }
  const asks = MARK_ASKS[name];
  const was = marksAtSelection(view.state).includes(name);
  if (asks && !was && args[asks] === undefined && (name === 'q' || name === 'bdo')) {
    env.callbacks.requestDialog({ kind: 'markDetail', mark: name });
    return;
  }
  const attrs: Record<string, string> = {};
  if (asks && typeof args[asks] === 'string') attrs[asks] = args[asks];
  if (typeof args['title'] === 'string') attrs['title'] = args['title'];
  toggleMoreMark(view, name, attrs);
  env.callbacks.announce(
    env.t(
      `editor.page.cmd.mark.${name}.${marksAtSelection(view.state).includes(name) ? 'on' : 'off'}`,
    ),
  );
}

function selectedAnnouncement(state: EditorState, env: CommandEnv): string {
  const block = topBlock(state);
  if (!block) return '';
  const label = blockLabel(block.node);
  return env.t('editor.page.cmd.blockSelected', {
    label: env.t(label.key, label.params),
    n: block.index + 1,
    count: state.doc.childCount,
  });
}

function blockCommand(view: EditorView, id: PageCommandId, env: CommandEnv): void {
  const { state } = view;
  switch (id) {
    case 'block.select': {
      const tr = selectBlock(state);
      if (!tr) return;
      view.dispatch(tr);
      env.callbacks.announce(selectedAnnouncement(view.state, env));
      return;
    }
    case 'block.enter': {
      const sel = state.selection;
      if (sel instanceof NodeSelection && sel.node.isInline) {
        const node = sel.node;
        if (node.type.name === 'math')
          env.callbacks.requestDialog({
            kind: 'formula',
            mode: 'edit',
            pos: sel.from,
            mathml: mathSource(node.attrs['xml'] as XmlElement),
            spoken: (node.attrs['spoken'] as string | null) ?? '',
          });
        else if (node.type.name === 'image')
          env.callbacks.requestDialog({
            kind: 'image',
            mode: 'edit',
            pos: sel.from,
            src: (node.attrs['src'] as string | null) ?? '',
            alt: (node.attrs['alt'] as string | null) ?? '',
            width: (node.attrs['width'] as string | null) ?? '',
            height: (node.attrs['height'] as string | null) ?? '',
            decorative: node.attrs['needsDescription'] !== true && !node.attrs['alt'],
          });
        return;
      }
      const tr = enterBlock(state);
      if (tr) view.dispatch(tr);
      return;
    }
    case 'block.moveUp':
    case 'block.moveDown': {
      const up = id === 'block.moveUp';
      const result = moveBlock(state, up ? -1 : 1);
      if (!result) return;
      if (!result.moved) {
        env.callbacks.announce(
          env.t(
            result.edge === 'top' ? 'editor.page.cmd.alreadyTop' : 'editor.page.cmd.alreadyBottom',
          ),
        );
        return;
      }
      view.dispatch(closeHistory(result.tr));
      env.callbacks.announce(
        env.t(up ? 'editor.page.cmd.movedUp' : 'editor.page.cmd.movedDown', {
          n: result.index + 1,
          count: result.count,
        }),
      );
      return;
    }
    case 'block.delete': {
      const sel = state.selection;
      let node: PMNode;
      if (sel instanceof NodeSelection && sel.node.isInline) {
        node = sel.node;
        view.dispatch(closeHistory(state.tr).deleteSelection().scrollIntoView());
      } else {
        const result = deleteBlock(state);
        if (result) {
          node = result.node;
          view.dispatch(closeHistory(result.tr));
        } else if (sel instanceof NodeSelection && state.doc.childCount === 1) {
          // The item body keeps one block: the last block becomes an empty paragraph.
          node = sel.node;
          const tr = state.tr.replaceWith(sel.from, sel.to, nodeType('paragraph').create());
          view.dispatch(closeHistory(tr).setSelection(TextSelection.create(tr.doc, 1)));
        } else return;
      }
      const label = blockLabel(node);
      env.callbacks.announce(
        env.t('editor.page.cmd.removed', { label: env.t(label.key, label.params) }),
      );
      return;
    }
    default:
  }
}

/**
 * Runs a command. A refused insertion changes nothing; the result has the rule and reason, and
 * the reason is also sent to the status bar and the live region.
 *
 * Arguments (`args`): `insert.formula`: `mathml` (source), `spoken`, `pos` (edit that formula);
 * `insert.image`: `src`, `alt`, `decorative`, `pos`; `insert.object`: `data`, `type`, `width`, `height`,
 * `fallback`; `insert.feedbackBlock`: `outcomeIdentifier`,
 * `identifier`, `showHide`, `at` (document position to put it at); `insert.rubricBlock`: `view`; `insert.printedVariable`: `identifier` (an
 * outcome of the page's `outcomes`); `insert.afterBlock`: `kind` (the
 * insert command that was refused) plus that command's arguments; `mark.link`: `href`.
 */
export function runCommand(
  view: EditorView,
  id: PageCommandId,
  env: CommandEnv,
  args: Record<string, unknown> = {},
): CommandResult {
  const custom = commandOf(id);
  if (custom) return custom(view, env, args);
  // Picture while the focus is in an answer or option: the picture goes into that row (ux-jury P1-1).
  if (id === 'insert.image' && typeof args['pos'] !== 'number') {
    const row = answerTarget(view);
    if (row) return putPictureInAnswer(view, env, { ...args, ...row });
  }
  if (id === 'insert.collapsible') return collapsibleCommand(view, env, args);
  if (id === 'insert.ruby') return rubyCommand(view, env, args);
  if (id.startsWith('insert.')) {
    return id === 'insert.afterBlock'
      ? insertAfterBlock(view, env, args)
      : insertCommand(view, id, env, args);
  }
  if (id.startsWith('block.')) {
    blockCommand(view, id, env);
    return OK;
  }
  if (id.startsWith('mark.')) {
    markCommand(view, env, id, args);
    return OK;
  }
  switch (id) {
    case 'heading.1':
      headingCommand(view, env, 1);
      break;
    case 'heading.2':
      headingCommand(view, env, 2);
      break;
    case 'heading.3':
      headingCommand(view, env, 3);
      break;
    case 'style.address': {
      const { $from } = view.state.selection;
      // Toggles, like a heading.
      if ($from.parent.type.name === 'address') {
        setTextblockType(view, nodeType('paragraph'));
        env.callbacks.announce(env.t('editor.page.cmd.paragraph'));
        break;
      }
      if (!canHoldBlock($from, Math.max(0, $from.depth - 1), 'address'))
        return refused('editor.page.insert.reason.notHere');
      if (setTextblockType(view, nodeType('address')))
        env.callbacks.announce(env.t('editor.page.cmd.address'));
      break;
    }
    case 'paragraph': {
      const changed = plainBlock(view);
      if (setTextblockType(view, nodeType('paragraph')) || changed)
        env.callbacks.announce(env.t('editor.page.cmd.paragraph'));
      break;
    }
    case 'paste.keepTextOnly':
      pasteTextOnlyFromClipboard(view);
      break;
    case 'paste.undo':
      undoPaste(view);
      break;
    default:
  }
  return OK;
}

/** The MathML source of a formula atom, for the edit dialog. */
function mathSource(element: XmlElement): string {
  try {
    return serializeXml(
      { declaration: null, prologue: [], root: element, epilogue: [] },
      { declaration: false },
    );
  } catch {
    return '';
  }
}
