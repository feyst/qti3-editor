import { createElement, rp, type XmlElement, parseXsBoolean } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { canInsert } from '../../page/insertRules';
import { flowUseOf } from '../flowPlugin';
import { elementOf, nodeType } from '../../page/schemaAccess';
import type { CommandEnv } from '../commands';
import type { CommandResult, Translate } from '../types';
import { closeHistory } from '@tiptap/pm/history';
import { h, setAttr, setText, setValue } from './dom';
import { openChipAt } from './inlineView';
import type { Binding, InteractionKind, RenderContext } from './kind';
import { elementsOf, withAttr } from './model';
import { CLOSE_POPOVER } from './popover';
import {
  defineSentence,
  makeInput,
  makeSelect,
  renderSentence,
  sentenceField,
  setOptions,
} from './sentence';

/**
 * End attempt, the hint button (`qti-end-attempt-interaction`, overige.md 2.5, ADR 0029 section
 * 2a, ADR 0032 punt 3). An inline atom in a paragraph; it is a button the student presses to ask
 * for a hint. The hint is a `qti-feedback-block` `HINT_<response identifier>` under the paragraph.
 *
 * Editor state of the button: `{ adaptive }`, read from the item when it opens. The item is
 * adaptive when its buttons say so (`hintAdaptive`); `writeItem` writes that to the root, and
 * `scoring.ts` writes the adaptive-safe response processing. "Shows a hint" or "finishes the
 * question" is not state: it is whether the feedback block is in the document.
 */

export const END_ATTEMPT = 'qti-end-attempt-interaction';
const BLOCK_PREFIX = 'HINT_';
const hintBlock = (id: string): string => `${BLOCK_PREFIX}${id}`;
/** The feedback after the attempt the button ended (B3): a feedback block `END_<id>`. */
const endBlock = (id: string): string => `END_${id}`;

// ---- what the document says ---------------------------------------------------------------------

/** Identifiers of the feedback blocks of the page. */
export function feedbackIdsOfDoc(doc: PMNode): Set<string> {
  const out = new Set<string>();
  doc.descendants((n) => {
    if (n.type.name === 'feedback_block') out.add((n.attrs['identifier'] as string | null) ?? '');
    return true;
  });
  return out;
}

/** Identifiers of the `qti-feedback-block`s of an item body that was read. */
export function feedbackIdsOfBody(body: XmlElement | undefined): Set<string> {
  const out = new Set<string>();
  const walk = (el: XmlElement) => {
    if (el.name === 'qti-feedback-block') out.add(el.attributes['identifier'] ?? '');
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  if (body) walk(body);
  return out;
}

const buttonsIn = (doc: PMNode): { node: PMNode; pos: number }[] => {
  const out: { node: PMNode; pos: number }[] = [];
  doc.descendants((n, pos) => {
    if (
      n.type.name === 'interaction_inline' &&
      (n.attrs['xml'] as XmlElement | null)?.name === END_ATTEMPT
    )
      out.push({ node: n, pos });
    return true;
  });
  return out;
};

/**
 * What the hint buttons say about `adaptive`: `true` when one of them wants an adaptive item,
 * `false` when all say no, `null` when there is no button (or none has an opinion).
 */
export function hintAdaptive(doc: PMNode): boolean | null {
  const votes = buttonsIn(doc)
    .map(({ node }) => (node.attrs['editor'] as Record<string, unknown> | undefined)?.['adaptive'])
    .filter((v): v is boolean => typeof v === 'boolean');
  return votes.length === 0 ? null : votes.some(Boolean);
}

/** True when the document has a hint button. */
export const hasHintButton = (doc: PMNode): boolean => buttonsIn(doc).length > 0;

/**
 * A signature of the hint buttons: id, count-attempt, whether a hint block follows and whether
 * there is feedback after pressing (`END_<id>`, B3).
 */
export function hintSignature(
  list: readonly (readonly [string, XmlElement, boolean, boolean?])[],
): string {
  return list
    .filter(([, xml]) => xml.name === END_ATTEMPT)
    .map(
      ([id, xml, hint, end]) =>
        `${id}|${xml.attributes['count-attempt'] ?? ''}|${String(hint)}|${String(end === true)}`,
    )
    .sort()
    .join(';');
}

/** `setNodeMarkup` on an atom turns its node selection into a text selection; select it again (Properties keeps it). */
function keepSelected(view: EditorView, tr: Transaction, positions: readonly number[]): void {
  const sel = view.state.selection;
  if (sel instanceof NodeSelection && positions.includes(sel.from))
    tr.setSelection(NodeSelection.create(tr.doc, tr.mapping.map(sel.from)));
}

/** Sets "students can answer again" on every hint button (one transaction); false when unchanged. */
export function setAdaptiveOnButtons(view: EditorView, on: boolean): boolean {
  const { tr } = view.state;
  let changed = false;
  for (const { node, pos } of buttonsIn(view.state.doc)) {
    const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
    if (state['adaptive'] === on) continue;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, editor: { ...state, adaptive: on } });
    changed = true;
  }
  if (changed) {
    keepSelected(
      view,
      tr,
      buttonsIn(view.state.doc).map((b) => b.pos),
    );
    view.dispatch(closeHistory(tr));
  }
  return changed;
}

// ---- the object ---------------------------------------------------------------------------------

export function createHintButton(
  responseIdentifier: string,
  title: string,
): { xml: XmlElement; key: string[]; state: Record<string, unknown> } {
  return {
    xml: createElement(END_ATTEMPT, {
      'response-identifier': responseIdentifier,
      title,
      'count-attempt': 'false',
    } as never),
    key: [],
    state: { adaptive: true },
  };
}

/** The schema gives no default: without the attribute the attempt counts (ADR 0033). */
const counts = (xml: XmlElement): boolean =>
  parseXsBoolean(xml.attributes['count-attempt']) !== false;
const titleOf = (xml: XmlElement): string => xml.attributes['title'] ?? '';
const idOf = (xml: XmlElement): string => xml.attributes['response-identifier'] ?? '';
const adaptiveOf = (state: Readonly<Record<string, unknown>>): boolean =>
  state['adaptive'] === true;

const declare = (): Binding => ({ baseType: 'boolean', cardinality: 'single' });

function chip(
  t: Translate,
  xml: XmlElement,
  _key: readonly string[],
  state: Readonly<Record<string, unknown>>,
) {
  const title = titleOf(xml);
  return {
    text: title || t('editor.ix.endAttempt.chipEmpty'),
    label: t('editor.ix.endAttempt.chipLabel', {
      title,
      counts: t(`editor.ix.endAttempt.chipCounts.${counts(xml) ? 'yes' : 'no'}`),
      adaptive: t(`editor.ix.endAttempt.chipAdaptive.${adaptiveOf(state) ? 'yes' : 'no'}`),
    }),
  };
}

const summary = (t: Translate, xml: XmlElement): string =>
  t('editor.ix.endAttempt.summary', {
    title: titleOf(xml),
    counts: t(`editor.ix.endAttempt.chipCounts.${counts(xml) ? 'yes' : 'no'}`),
  });

// ---- the feedback block next to the button -------------------------------------------------------

/** Where a block can go after the textblock at `pos`: the position after its closest valid container. */
function blockPlace(tr: Transaction, pos: number): number | null {
  const type = nodeType('feedback_block');
  const $p = tr.doc.resolve(pos);
  for (let d = $p.depth; d > 0; d -= 1) {
    const container = $p.node(d - 1);
    const index = $p.indexAfter(d - 1);
    if (container.canReplaceWith(index, index, type)) return $p.after(d);
  }
  return null;
}

function newBlock(id: string, identifier = hintBlock(id)): PMNode {
  return nodeType('feedback_block').create(
    { 'outcome-identifier': 'FEEDBACK', identifier, 'show-hide': 'show' },
    nodeType('paragraph').create(),
  );
}

/** The feedback block of the hint button `id` (or another of its blocks): its position and node. */
function findBlock(
  doc: PMNode,
  id: string,
  identifier = hintBlock(id),
): { pos: number; node: PMNode } | null {
  let found: { pos: number; node: PMNode } | null = null;
  doc.descendants((n, pos) => {
    if (found) return false;
    if (n.type.name === 'feedback_block' && n.attrs['identifier'] === identifier)
      found = { pos, node: n };
    return found === null;
  });
  return found;
}

/**
 * The feedback after pressing (B3): the block `END_<id>` under the paragraph of the button, after
 * its hint. Already there: nothing is added. Returns the position inside its first paragraph.
 */
export function ensureEndFeedback(tr: Transaction, pos: number, id: string): number | null {
  const existing = findBlock(tr.doc, id, endBlock(id));
  if (existing) return existing.pos + 2;
  const hint = findBlock(tr.doc, id);
  const at = hint ? hint.pos + hint.node.nodeSize : blockPlace(tr, pos);
  if (at === null) return null;
  tr.insert(at, newBlock(id, endBlock(id)));
  return at + 2;
}

/** Is there feedback after pressing the button `id` (a block `END_<id>`)? */
export const buttonHasEndFeedback = (doc: PMNode, id: string): boolean =>
  feedbackIdsOfDoc(doc).has(endBlock(id));

/** "Shows a hint" (the feedback block is under the paragraph) or "finishes the question" (it is not). */
export function applyPurpose(tr: Transaction, pos: number, id: string, hint: boolean): void {
  // A hint costs no attempt; finishing the question is an attempt that counts (info§5.45.3).
  const button = tr.doc.nodeAt(pos);
  const xml = button?.attrs['xml'] as XmlElement | undefined;
  if (button && xml?.name === END_ATTEMPT && counts(xml) === hint)
    tr.setNodeMarkup(pos, undefined, {
      ...button.attrs,
      xml: withAttr(xml, 'count-attempt', String(!hint)),
    });
  const block = findBlock(tr.doc, id);
  if (!hint && block) tr.delete(block.pos, block.pos + block.node.nodeSize);
  if (hint && !block) {
    const at = blockPlace(tr, pos);
    if (at !== null) tr.insert(at, newBlock(id));
  }
}

/** Properties: the purpose of the button at `pos`, one undo step. */
export function setHintPurpose(view: EditorView, pos: number, hint: boolean): void {
  const node = view.state.doc.nodeAt(pos);
  if (!node) return;
  const tr = closeHistory(view.state.tr);
  applyPurpose(tr, pos, idOf(node.attrs['xml'] as XmlElement), hint);
  // The button keeps the selection; a new node object makes its popover and Properties redraw.
  tr.setNodeMarkup(pos, undefined, { ...(tr.doc.nodeAt(pos) ?? node).attrs });
  keepSelected(view, tr, [pos]);
  view.dispatch(tr);
}

/** Does a feedback block `HINT_<id>` exist in the page? (Properties: the purpose of the button.) */
export const buttonShowsHint = (doc: PMNode, id: string): boolean =>
  feedbackIdsOfDoc(doc).has(hintBlock(id));

// ---- insertion ----------------------------------------------------------------------------------

function takenIdentifiers(doc: PMNode): Set<string> {
  const taken = new Set<string>();
  doc.descendants((n) => {
    const rid = elementOf(n)?.attributes['response-identifier'];
    if (rid) taken.add(rid);
    return true;
  });
  return taken;
}

function freeHintId(taken: ReadonlySet<string>): string {
  if (!taken.has('HINTREQUEST')) return 'HINTREQUEST';
  for (let n = 2; ; n += 1) {
    const id = `HINTREQUEST_${String(n)}`;
    if (!taken.has(id)) return id;
  }
}

const refuse = (env: CommandEnv, reasonKey: string): CommandResult => {
  env.callbacks.status(env.t(reasonKey));
  env.callbacks.announce(env.t(reasonKey));
  return { ok: false, reasonKey };
};

/**
 * One step, one undo point: the button at the cursor, the feedback block under its paragraph, and
 * (through `state.adaptive`) the adaptive item with the adaptive-safe scoring.
 */
export function insertHintButton(view: EditorView, env: CommandEnv): CommandResult {
  const { state } = view;
  const sel = state.selection;
  const check = canInsert('inlineInteraction', sel.$from, { flow: flowUseOf(state) });
  if (!check.ok) return refuse(env, check.reasonKey);
  if (!(sel instanceof TextSelection) || !sel.$from.parent.isTextblock)
    return refuse(env, 'editor.ix.endAttempt.notHere');
  const rid = freeHintId(takenIdentifiers(state.doc));
  const made = createHintButton(rid, env.t('editor.ix.endAttempt.defaultTitle'));
  const type = nodeType('interaction_inline');
  const $from = state.doc.resolve(sel.from);
  if (!$from.parent.canReplaceWith($from.index(), $from.index(), type))
    return refuse(env, 'editor.page.insert.reason.inQuestionPart');
  const others = takenIdentifiers(state.doc).size;
  const node = type.create({ xml: made.xml, key: made.key, editor: made.state });
  const tr = closeHistory(state.tr.replaceWith(sel.from, sel.to, node));
  const at = blockPlace(tr, sel.from);
  if (at !== null) tr.insert(at, newBlock(rid));
  tr.setSelection(NodeSelection.create(tr.doc, sel.from));
  view.dispatch(tr.scrollIntoView());
  env.callbacks.announce(
    env.t(others > 0 ? 'editor.ix.endAttempt.insertedOthers' : 'editor.ix.endAttempt.inserted'),
  );
  openChipAt(view.nodeDOM(sel.from), '[data-ix="buttonText"]');
  return { ok: true };
}

/** Delete on the chip: the feedback block goes with the button. Returns what to say. */
function removeBlock(tr: Transaction, _pos: number, node: PMNode, t: Translate): string {
  const id = idOf(node.attrs['xml'] as XmlElement);
  const block = findBlock(tr.doc, id);
  if (block) tr.delete(block.pos, block.pos + block.node.nodeSize);
  const end = findBlock(tr.doc, id, endBlock(id));
  if (end) tr.delete(end.pos, end.pos + end.node.nodeSize);
  const left = buttonsIn(tr.doc).length - 1;
  return t(left > 0 ? 'editor.ix.endAttempt.removed' : 'editor.ix.endAttempt.lastGone');
}

// ---- the popover --------------------------------------------------------------------------------

const live = new WeakMap<HTMLElement, RenderContext>();

const SENTENCE = defineSentence('editor.ix.endAttempt.sentence', [
  'buttonText',
  'purpose',
  'countsAsAttempt',
]);

const hasBlock = (ctx: RenderContext): boolean => {
  const doc = ctx.doc?.();
  return doc ? feedbackIdsOfDoc(doc).has(hintBlock(idOf(ctx.xml))) : true;
};

function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix qe-ix-pop qe-ix-hintpop');
  const title = h('p', 'qe-ix-title');
  const sentence = h('div', '', { 'data-ix': 'sentence' });
  const adaptiveLabel = h('label', 'qe-ix-check');
  const adaptive = h('input', '', { type: 'checkbox', 'data-ix': 'adaptive' });
  const adaptiveText = h('span', '');
  adaptiveLabel.append(adaptive, adaptiveText);
  const note = h('p', 'qe-ix-hint', { 'data-ix': 'note' });
  const actions = h('div', 'qe-ix-actions');
  const go = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'go-hint' });
  const feedback = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'feedback' });
  const tryIt = h('button', 'qe-ix-add', {
    type: 'button',
    'data-ix': 'try',
    'aria-expanded': 'false',
  });
  const done = h('button', 'qe-ix-done', { type: 'button', 'data-ix': 'done' });
  actions.append(go, feedback, tryIt, done);
  const trying = h('div', 'qe-ix-try', { role: 'group', 'data-ix': 'try-group' });
  trying.hidden = true;
  const press = h('button', 'qe-ix-try-check', { type: 'button', 'data-ix': 'try-press' });
  const handIn = h('button', 'qe-ix-try-fill', { type: 'button', 'data-ix': 'try-handin' });
  const status = h('p', 'qe-ix-try-status', { role: 'status', 'data-ix': 'try-status' });
  trying.append(press, handIn, status);
  root.append(title, sentence, adaptiveLabel, note, actions, trying);
  host.replaceChildren(root);
  const ctx = () => live.get(root);

  adaptive.addEventListener('change', () => {
    const c = ctx();
    if (!c) return;
    const on = adaptive.checked;
    c.transact?.((tr) => {
      for (const { node, pos } of buttonsIn(tr.doc)) {
        const s = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, editor: { ...s, adaptive: on } });
      }
    });
    c.announce(c.t(on ? 'editor.ix.endAttempt.adaptiveOn' : 'editor.ix.endAttempt.adaptiveOff'));
  });
  go.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    const id = idOf(c.xml);
    c.transact?.((tr) => {
      const block = findBlock(tr.doc, id);
      if (block) tr.setSelection(TextSelection.near(tr.doc.resolve(block.pos + 2), 1));
    });
    root.dispatchEvent(new CustomEvent(CLOSE_POPOVER, { bubbles: true, detail: { keep: true } }));
    c.focusPage?.();
  });
  feedback.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    const id = idOf(c.xml);
    const doc = c.doc?.();
    const had = doc ? buttonHasEndFeedback(doc, id) : false;
    c.transact?.((tr, pos) => {
      const inside = ensureEndFeedback(tr, pos, id);
      if (inside !== null) tr.setSelection(TextSelection.near(tr.doc.resolve(inside), 1));
    });
    root.dispatchEvent(new CustomEvent(CLOSE_POPOVER, { bubbles: true, detail: { keep: true } }));
    c.focusPage?.();
    if (!had) c.announce(c.t('editor.ix.endAttempt.feedbackAdded'));
  });
  tryIt.addEventListener('click', () => {
    trying.hidden = !trying.hidden;
    tryIt.setAttribute('aria-expanded', String(!trying.hidden));
    if (!trying.hidden) press.focus();
  });
  done.addEventListener('click', () => {
    root.dispatchEvent(new CustomEvent(CLOSE_POPOVER, { bubbles: true }));
  });
  const run = (hint: boolean) => {
    const c = ctx();
    const item = c?.item?.();
    if (!c || !item) return;
    const response = idOf(c.xml);
    const adaptiveItem = parseXsBoolean(item.root.attributes['adaptive']) === true;
    let text: string;
    if (elementsOf(item.root, 'qti-response-processing').length === 0) {
      text = c.t('editor.ix.endAttempt.tryNoProcessing');
    } else {
      const session = rp.createItemSession(item.root);
      const result = session.submit(hint ? { [response]: rp.bool(true) } : {});
      const completed = session.completionStatus === 'completed';
      const scoreValue = result.outcomes['SCORE'];
      const score =
        scoreValue && scoreValue.cardinality === 'single' ? String(scoreValue.value) : '0';
      // B3: the feedback after pressing is shown when FEEDBACK holds its mark (info§5.52).
      const shown =
        hint && rp.scalars(result.outcomes['FEEDBACK'] ?? null).includes(endBlock(response));
      if (hint)
        text = adaptiveItem
          ? completed
            ? c.t('editor.ix.endAttempt.tryHandedIn', {
                score,
                max: maxOf(item.root, result.outcomes),
              })
            : c.t('editor.ix.endAttempt.tryPressed')
          : c.t('editor.ix.endAttempt.tryNotAdaptive');
      else
        text = c.t('editor.ix.endAttempt.tryHandedIn', {
          score,
          max: maxOf(item.root, result.outcomes),
        });
      if (shown) text = c.t('editor.ix.endAttempt.tryFeedbackShown', { rest: text });
    }
    setText(status, text);
    c.announce(text);
  };
  press.addEventListener('click', () => {
    run(true);
  });
  handIn.addEventListener('click', () => {
    run(false);
  });
  return root;
}

function maxOf(_root: XmlElement, outcomes: Record<string, rp.Value>): string {
  const value = outcomes['MAXSCORE'];
  return value && value.cardinality === 'single' ? String(value.value) : '1';
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix') ?? build(host);
  live.set(root, ctx);
  const { t, xml } = ctx;
  const q = (sel: string) => root.querySelector<HTMLElement>(sel);
  const title = q('.qe-ix-title');
  const sentence = q('[data-ix="sentence"]');
  const adaptiveEl = q('[data-ix="adaptive"]');
  const adaptive = adaptiveEl instanceof HTMLInputElement ? adaptiveEl : null;
  const adaptiveText = q('.qe-ix-check span');
  const note = q('[data-ix="note"]');
  const go = q('[data-ix="go-hint"]');
  const feedback = q('[data-ix="feedback"]');
  const tryIt = q('[data-ix="try"]');
  const done = q('[data-ix="done"]');
  const trying = q('[data-ix="try-group"]');
  const press = q('[data-ix="try-press"]');
  const handIn = q('[data-ix="try-handin"]');
  if (
    !title ||
    !sentence ||
    !adaptive ||
    !adaptiveText ||
    !note ||
    !go ||
    !feedback ||
    !tryIt ||
    !done ||
    !trying ||
    !press ||
    !handIn
  )
    return;
  setText(title, t('editor.interaction.end-attempt.popoverLabel'));

  const hint = hasBlock(ctx);
  const text = sentenceField(sentence, 'buttonText', () =>
    makeInput({
      name: 'buttonText',
      kind: 'text',
      commit(value) {
        const c = live.get(root);
        if (!c) return true;
        if (value.trim() === '') {
          c.announce(c.t('editor.ix.endAttempt.titleRequired'));
          return false;
        }
        c.edit({ xml: withAttr(c.xml, 'title', value) });
        return true;
      },
    }),
  );
  setAttr(text, 'aria-label', t('editor.ix.endAttempt.field.buttonText'));
  setValue(text, titleOf(xml));
  const purpose = sentenceField(sentence, 'purpose', () =>
    makeSelect('purpose', (value) => {
      const c = live.get(root);
      if (!c) return;
      const id = idOf(c.xml);
      c.transact?.((tr, pos) => {
        applyPurpose(tr, pos, id, value === 'hint');
      });
      c.announce(
        c.t(
          value === 'hint'
            ? 'editor.ix.endAttempt.becameHint'
            : 'editor.ix.endAttempt.becameFinish',
        ),
      );
    }),
  );
  setAttr(purpose, 'aria-label', t('editor.ix.endAttempt.field.purpose'));
  setOptions(
    purpose,
    [
      { value: 'hint', label: t('editor.ix.endAttempt.purpose.hint') },
      { value: 'finish', label: t('editor.ix.endAttempt.purpose.finish') },
    ],
    hint ? 'hint' : 'finish',
  );
  const attempt = sentenceField(sentence, 'countsAsAttempt', () =>
    makeSelect('countsAsAttempt', (value) => {
      const c = live.get(root);
      if (c)
        c.edit({
          xml: withAttr(c.xml, 'count-attempt', value === 'yes' ? 'true' : 'false'),
          step: true,
        });
    }),
  );
  setAttr(attempt, 'aria-label', t('editor.ix.endAttempt.field.countsAsAttempt'));
  setOptions(
    attempt,
    [
      { value: 'no', label: t('editor.ix.endAttempt.counts.no') },
      { value: 'yes', label: t('editor.ix.endAttempt.counts.yes') },
    ],
    counts(xml) ? 'yes' : 'no',
  );
  renderSentence(sentence, {
    t,
    key: SENTENCE,
    groupLabel: t('editor.ix.sentence.group'),
    parts: { buttonText: text, purpose, countsAsAttempt: attempt },
  });
  adaptive.checked = adaptiveOf(ctx.state);
  // A finish button shows no hint: the setting says what it does for that button (walkthrough K5).
  setText(
    adaptiveText,
    t(hint ? 'editor.ix.endAttempt.adaptive' : 'editor.ix.endAttempt.adaptiveFinish'),
  );
  setText(note, t(hint ? 'editor.ix.endAttempt.hintNote' : 'editor.ix.endAttempt.finishNote'));
  setText(go, t('editor.ix.endAttempt.goToHint'));
  go.hidden = !hint;
  setText(
    feedback,
    t(
      buttonHasEndFeedback(ctx.doc?.() ?? nodeType('doc').create(), idOf(xml))
        ? 'editor.ix.endAttempt.goToFeedback'
        : 'editor.ix.endAttempt.feedback',
    ),
  );
  setText(tryIt, t('editor.ix.endAttempt.tryIt'));
  setText(done, t('editor.interaction.done'));
  setAttr(trying, 'aria-label', t('editor.ix.endAttempt.tryGroup'));
  setText(press, t('editor.ix.endAttempt.tryPress'));
  setText(handIn, t('editor.ix.endAttempt.tryHandIn'));
}

export const endAttemptKind: InteractionKind = {
  element: END_ATTEMPT,
  id: 'end-attempt',
  inline: true,
  create: (rid) => {
    const { xml, key } = createHintButton(rid, 'Show hint');
    return { xml, key };
  },
  declare,
  readState: (root) => ({ adaptive: parseXsBoolean(root.attributes['adaptive']) === true }),
  summary: (t, xml) => summary(t, xml),
  chip,
  popoverLabel: (t) => t('editor.interaction.end-attempt.popoverLabel'),
  render,
  remove: removeBlock,
  firstControl: '[data-ix="buttonText"]',
  insert: (view, env) => insertHintButton(view, env),
};
