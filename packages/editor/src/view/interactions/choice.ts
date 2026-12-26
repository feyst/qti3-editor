import { createElement, type QtiChild, type XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { quoted } from '../quoted';
import { rowPicture } from './answerPicture';
import { patchPictureControls, pictureClick, pictureControls } from './answerPictureRow';
import { h, setAttr, setText, setValue, syncList, setReadOnly } from './dom';
import type { Binding, EditChange, InteractionKind, RenderContext } from './kind';
import {
  feedbackOf,
  feedbackText,
  isEditableAnswer,
  ownText,
  withFeedbackText,
  withOwnText,
} from './choiceFeedback';
import {
  elementsOf,
  freeIdentifier,
  isPlainText,
  letter,
  mapChildren,
  sameList,
  textOf,
  withAttr,
  withChildren,
  withText,
} from './model';

/**
 * Multiple choice (`qti-choice-interaction`) and Put in order (`qti-order-interaction`):
 * interacties.md sections 2.1 and 2.2. They share their rows. The pure operations below are what
 * both the rows on the page and the Properties panel call; each returns an {@link EditChange}.
 */

type ChoiceElement = 'qti-choice-interaction' | 'qti-order-interaction';

export const choicesOf = (xml: XmlElement): XmlElement[] => elementsOf(xml, 'qti-simple-choice');
const idOf = (c: XmlElement): string => c.attributes['identifier'] ?? '';

/** `max-choices` as a number; absent means the spec default 1, `0` is any number. */
export function maxChoices(xml: XmlElement): number {
  const raw = xml.attributes['max-choices'];
  return raw === undefined ? 1 : Number.parseInt(raw, 10) || 0;
}

export function createChoiceKind(order: boolean): { xml: XmlElement; key: string[] } {
  const choices = ['A', 'B', 'C'].map((l) =>
    createElement('qti-simple-choice', { identifier: `Choice${l}` }, []),
  );
  const prompt = createElement('qti-prompt', {}, []);
  const xml = createElement(
    order ? 'qti-order-interaction' : 'qti-choice-interaction',
    order
      ? { 'response-identifier': 'RESPONSE', shuffle: 'true' }
      : { 'response-identifier': 'RESPONSE', shuffle: 'false', 'max-choices': '1' },
    [prompt, ...choices] as QtiChild<ChoiceElement>[],
  );
  return { xml, key: order ? choices.map(idOf) : [] };
}

// ---- operations ---------------------------------------------------------------------------------

const isOrder = (xml: XmlElement) => xml.name === 'qti-order-interaction';

/**
 * The rows as the page shows them. For Put in order the page shows the order of the key (the
 * order on the page is the answer, interacties.md 2.2): the key first, then rows that are not in
 * it (distractors of "Only some"). Opening an item changes nothing in its XML; the document
 * order of an imported item may differ from its key and is kept until the author reorders.
 */
export function displayRows(xml: XmlElement, key: readonly string[]): XmlElement[] {
  const rows = choicesOf(xml);
  if (!isOrder(xml)) return rows;
  const byId = new Map(rows.map((r) => [idOf(r), r]));
  const first: XmlElement[] = [];
  for (const k of key) {
    const row = byId.get(k);
    if (row && !first.includes(row)) first.push(row);
  }
  return [...first, ...rows.filter((r) => !first.includes(r))];
}

const displayIds = (xml: XmlElement, key: readonly string[]): string[] =>
  displayRows(xml, key).map(idOf);

/**
 * The key of an order interaction: the displayed order; with "Only some" (`max-choices` = b) the
 * first b rows, the rest are distractors (ADR 0026, interacties.md 1.4).
 */
export function orderKeyFor(xml: XmlElement, key: readonly string[]): string[] {
  const ids = displayIds(xml, key);
  const max = Number.parseInt(xml.attributes['max-choices'] ?? '0', 10) || 0;
  return max > 0 ? ids.slice(0, max) : ids;
}

/** The XML with its choices in the order of `ids` (other children stay where they are). */
function reorderXml(xml: XmlElement, ids: readonly string[]): XmlElement {
  const byId = new Map(choicesOf(xml).map((c) => [idOf(c), c]));
  let n = 0;
  return mapChildren(xml, () => byId.get(ids[n++] ?? '') ?? null, 'qti-simple-choice');
}

/**
 * The change for a new displayed order of an order interaction. The XML order follows the
 * displayed order only when it was the same before (a new item); an imported item keeps its own
 * start order until the author reorders it.
 */
function orderChange(
  before: XmlElement,
  key: readonly string[],
  after: XmlElement,
  next: readonly string[],
): EditChange {
  const followed = sameList(choicesOf(before).map(idOf), displayIds(before, key));
  const xml = followed ? reorderXml(after, next) : after;
  return { xml, key: orderKeyFor(xml, next), step: true };
}

const keyAfter = (xml: XmlElement, key: readonly string[]): string[] =>
  key.filter((k) => choicesOf(xml).some((c) => idOf(c) === k));

export function setPrompt(xml: XmlElement, value: string): XmlElement {
  const prompt = elementsOf(xml, 'qti-prompt')[0];
  if (prompt) {
    return isPlainText(prompt) ? mapChildren(xml, (c) => withText(c, value), 'qti-prompt') : xml;
  }
  if (value === '') return xml;
  return withChildren(xml, [withText(createElement('qti-prompt', {}, []), value), ...xml.children]);
}

export function setChoiceText(xml: XmlElement, id: string, value: string): XmlElement {
  return mapChildren(
    xml,
    (c) => (idOf(c) === id && isEditableAnswer(c) ? withOwnText(c, value) : c),
    'qti-simple-choice',
  );
}

/** The feedback of an answer (ADR 0042) with other text. */
export function setChoiceFeedbackText(xml: XmlElement, id: string, value: string): XmlElement {
  return mapChildren(
    xml,
    (c) => (idOf(c) === id ? withFeedbackText(c, value) : c),
    'qti-simple-choice',
  );
}

export function addChoice(
  xml: XmlElement,
  key: readonly string[],
  afterId: string | null,
): { change: EditChange; id: string } {
  const taken = new Set(choicesOf(xml).map(idOf));
  const id = freeIdentifier('Choice', taken);
  const fresh = createElement('qti-simple-choice', { identifier: id }, []);
  const out: XmlElement['children'] = [];
  let placed = false;
  for (const c of xml.children) {
    out.push(c);
    if (c.kind === 'element' && c.name === 'qti-simple-choice' && idOf(c) === afterId) {
      out.push(fresh);
      placed = true;
    }
  }
  if (!placed) out.push(fresh);
  const next = withChildren(xml, out);
  if (isOrder(xml)) {
    const ids = displayIds(xml, key);
    const at = afterId === null ? -1 : ids.indexOf(afterId);
    const shown = [...ids];
    shown.splice(at < 0 ? shown.length : at + 1, 0, id);
    return { change: orderChange(xml, key, next, shown), id };
  }
  return { change: { xml: next, key: keyAfter(next, key), step: true }, id };
}

export function removeChoice(
  xml: XmlElement,
  key: readonly string[],
  id: string,
): EditChange | null {
  if (choicesOf(xml).length <= 1) return null;
  const next = mapChildren(xml, (c) => (idOf(c) === id ? null : c), 'qti-simple-choice');
  if (isOrder(xml)) {
    return orderChange(
      xml,
      key,
      next,
      displayIds(xml, key).filter((k) => k !== id),
    );
  }
  return { xml: next, key: keyAfter(next, key), step: true };
}

export function moveChoice(
  xml: XmlElement,
  key: readonly string[],
  id: string,
  direction: -1 | 1,
): EditChange | null {
  const rows = displayRows(xml, key);
  const from = rows.findIndex((c) => idOf(c) === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= rows.length) return null;
  const swapped = [...rows];
  const moved = swapped.splice(from, 1)[0];
  if (!moved) return null;
  swapped.splice(to, 0, moved);
  if (isOrder(xml))
    return { ...orderChange(xml, key, xml, swapped.map(idOf)), state: { checkOrder: false } };
  let n = 0;
  const next = mapChildren(xml, () => swapped[n++] ?? null, 'qti-simple-choice');
  return { xml: next, key: keyAfter(next, key), step: true };
}

export type MarkResult =
  | { kind: 'changed'; change: EditChange; on: boolean }
  | { kind: 'ask'; id: string; wanted: number }
  | { kind: 'refused'; max: number };

/** Mark correct (interacties.md 1.4): never silently replaces; asks, or refuses when the author set the maximum. */
export function toggleCorrect(
  xml: XmlElement,
  key: readonly string[],
  id: string,
  maxSource: unknown,
): MarkResult {
  if (key.includes(id)) {
    return {
      kind: 'changed',
      on: false,
      change: { key: key.filter((k) => k !== id), step: true },
    };
  }
  const max = maxChoices(xml);
  if (max === 0 || key.length < max) {
    return { kind: 'changed', on: true, change: { key: [...key, id], step: true } };
  }
  if (maxSource === 'author') return { kind: 'refused', max };
  return { kind: 'ask', id, wanted: key.length + 1 };
}

/** "Let students pick up to n": raise the maximum and mark the answer. */
export function letPickUpTo(
  xml: XmlElement,
  key: readonly string[],
  id: string,
  n: number,
): EditChange {
  return { xml: withAttr(xml, 'max-choices', String(n)), key: [...key, id], step: true };
}

/** "No, replace the correct answer". */
export const replaceCorrect = (id: string): EditChange => ({ key: [id], step: true });

/** Students pick: one / up to n / any number; keeps min <= max (interacties.md 1.4). */
export function setPick(xml: XmlElement, max: number, min?: number): XmlElement {
  let next = withAttr(xml, 'max-choices', String(max));
  const lo = min ?? Number.parseInt(next.attributes['min-choices'] ?? '0', 10);
  if (max !== 0 && lo > max) next = withAttr(next, 'max-choices', String(lo));
  return withAttr(next, 'min-choices', lo > 0 ? String(lo) : null);
}

export function setShuffle(xml: XmlElement, on: boolean): XmlElement {
  return withAttr(xml, 'shuffle', on ? 'true' : 'false');
}

// ---- declaration ------------------------------------------------------------------------------

function declare(xml: XmlElement): Binding {
  if (isOrder(xml)) return { baseType: 'identifier', cardinality: 'ordered' };
  return {
    baseType: 'identifier',
    cardinality: maxChoices(xml) === 1 ? 'single' : 'multiple',
  };
}

// ---- summary ----------------------------------------------------------------------------------

function summary(t: Translate, xml: XmlElement, key: readonly string[]): string {
  if (isOrder(xml)) {
    const max = Number.parseInt(xml.attributes['max-choices'] ?? '0', 10) || 0;
    return max > 0
      ? t('editor.interaction.order.summaryFirst', { count: choicesOf(xml).length, b: max })
      : t('editor.interaction.order.summary', { count: choicesOf(xml).length });
  }
  const max = maxChoices(xml);
  const pick =
    max === 1
      ? t('editor.interaction.choice.pickOne')
      : max === 0
        ? t('editor.interaction.choice.pickAny')
        : t('editor.interaction.choice.pickUpTo', { count: max });
  return t('editor.interaction.choice.answerSummary', { count: key.length, pick });
}

// ---- rendering ----------------------------------------------------------------------------------

const live = new WeakMap<HTMLElement, RenderContext>();
const offers = new WeakMap<HTMLElement, { id: string; wanted: number } | null>();

const rowLabel = (t: Translate, xml: XmlElement, i: number): string =>
  isOrder(xml)
    ? t('editor.interaction.order.position', { n: i + 1 })
    : t('editor.interaction.choice.answerName', { letter: letter(i) });

/** The name of a row in messages: its text between quotes, or its placeholder name (E2). */
export function rowName(t: Translate, xml: XmlElement, c: XmlElement): string {
  const i = choicesOf(xml).indexOf(c);
  const text = ownText(c).trim() || (rowPicture(c)?.alt ?? '').trim();
  return text ? quoted(t, text) : t('editor.interaction.choice.answerName', { letter: letter(i) });
}

function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix');
  const prompt = h('input', 'qe-ix-prompt', { type: 'text', 'data-ix': 'prompt' });
  const list = h('ol', 'qe-ix-rows');
  const offer = h('div', 'qe-ix-offer', { role: 'group' });
  const foot = h('div', 'qe-ix-foot');
  const sum = h('span', 'qe-ix-summary', { 'aria-hidden': 'true' });
  const add = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add' });
  foot.append(sum, add);
  root.append(prompt, list, offer, foot);
  host.replaceChildren(root);

  const ctx = () => live.get(root);
  const rows = () => Array.from(list.querySelectorAll<HTMLElement>('.qe-ix-row'));
  const inputs = () =>
    [prompt, ...rows().map((r) => r.querySelector('input'))].filter(
      (i): i is HTMLInputElement => i !== null,
    );
  const focusRow = (id: string) => `[data-id="${CSS.escape(id)}"] input`;

  prompt.addEventListener('input', () => {
    const c = ctx();
    if (c) c.edit({ xml: setPrompt(c.xml, prompt.value) });
  });
  add.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    const last = displayRows(c.xml, c.key).at(-1);
    const { change, id } = addChoice(c.xml, c.key, last ? idOf(last) : null);
    c.edit({
      ...change,
      focus: focusRow(id),
      announce: c.t('editor.interaction.choice.newAnswer', {
        letter: letter(choicesOf(c.xml).length),
      }),
    });
  });
  list.addEventListener('input', (e) => {
    const c = ctx();
    const input = e.target;
    if (!c || !(input instanceof HTMLInputElement)) return;
    const id = input.closest<HTMLElement>('.qe-ix-row')?.dataset['id'];
    if (!id) return;
    c.edit({
      xml: input.classList.contains('qe-ix-feedback')
        ? setChoiceFeedbackText(c.xml, id, input.value)
        : setChoiceText(c.xml, id, input.value),
    });
  });
  list.addEventListener('click', (e) => {
    const c = ctx();
    const target = e.target;
    if (!c || !(target instanceof HTMLElement)) return;
    const nameOf = (id: string) => {
      const row = choicesOf(c.xml).find((x) => idOf(x) === id);
      return row ? rowName(c.t, c.xml, row) : id;
    };
    if (pictureClick(target, c, nameOf)) return;
    const button = target.closest<HTMLButtonElement>('button[data-ix="mark"]');
    const id = button?.closest<HTMLElement>('.qe-ix-row')?.dataset['id'];
    if (id) mark(c, id, `[data-id="${CSS.escape(id)}"] button[data-ix="mark"]`);
  });

  const mark = (c: RenderContext, id: string, focus: string) => {
    const result = toggleCorrect(c.xml, c.key, id, c.state['maxSource']);
    const row = choicesOf(c.xml).find((x) => idOf(x) === id);
    const name = row ? rowName(c.t, c.xml, row) : id;
    if (result.kind === 'changed') {
      offers.set(root, null);
      c.edit({
        ...result.change,
        focus,
        announce: c.t(
          result.on ? 'editor.interaction.markCorrect.on' : 'editor.interaction.markCorrect.off',
          { name, count: result.change.key?.length ?? 0 },
        ),
      });
    } else if (result.kind === 'ask') {
      offers.set(root, { id: result.id, wanted: result.wanted });
      c.edit({
        focus: '[data-ix="offer-yes"]',
        announce: c.t('editor.interaction.markCorrect.ask', { count: result.wanted }),
      });
    } else {
      c.announce(c.t('editor.interaction.markCorrect.refused', { max: result.max }));
    }
  };

  offer.addEventListener('click', (e) => {
    const c = ctx();
    const pending = offers.get(root);
    const target = e.target;
    if (!c || !pending || !(target instanceof HTMLElement)) return;
    const which = target.closest('button')?.dataset['ix'];
    offers.set(root, null);
    const focus = `[data-id="${CSS.escape(pending.id)}"] button[data-ix="mark"]`;
    if (which === 'offer-yes')
      c.edit({
        ...letPickUpTo(c.xml, c.key, pending.id, pending.wanted),
        focus,
        announce: c.t('editor.interaction.max.raised', { count: pending.wanted }),
      });
    else if (which === 'offer-no') c.edit({ ...replaceCorrect(pending.id), focus });
  });

  root.addEventListener('keydown', (e) => {
    const c = ctx();
    const target = e.target;
    if (!c || !(target instanceof HTMLElement)) return;
    const row = target.closest<HTMLElement>('.qe-ix-row');
    const id = row?.dataset['id'];
    const isInput = target instanceof HTMLInputElement;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (offers.get(root)) {
        offers.set(root, null);
        c.edit({});
      }
      c.selectObject();
      return;
    }
    if (e.key === 'F10' && e.shiftKey) {
      e.preventDefault();
      c.openMenu(target);
      return;
    }
    if (!isInput) return;
    // The feedback field of an answer is reached with Tab; Enter and the arrows stay with the rows.
    if (target.classList.contains('qe-ix-feedback')) return;
    const all = inputs();
    const at = all.indexOf(target);
    if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && id) {
      e.preventDefault();
      const change = moveChoice(c.xml, c.key, id, e.key === 'ArrowUp' ? -1 : 1);
      const rows = displayRows(c.xml, c.key);
      const index = rows.findIndex((x) => idOf(x) === id);
      if (!change) {
        c.announce(
          c.t(e.key === 'ArrowUp' ? 'editor.page.cmd.alreadyTop' : 'editor.page.cmd.alreadyBottom'),
        );
        return;
      }
      const to = index + (e.key === 'ArrowUp' ? -1 : 1);
      const moved = rows[index];
      c.edit({
        ...change,
        focus: focusRow(id),
        announce: isOrder(c.xml)
          ? c.t('editor.interaction.order.moved', {
              name: moved ? rowName(c.t, c.xml, moved) : id,
              i: to + 1,
              n: rows.length,
            })
          : c.t('editor.interaction.choice.moved', { i: to + 1, n: rows.length }),
      });
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && id && !isOrder(c.xml)) {
      e.preventDefault();
      mark(c, id, focusRow(id));
      return;
    }
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!id) {
        all[1]?.focus();
        return;
      }
      const rows = displayRows(c.xml, c.key);
      const index = rows.findIndex((x) => idOf(x) === id);
      const next = rows[index + 1];
      const current = rows[index];
      if (
        index === rows.length - 1 &&
        current &&
        ownText(current).trim() === '' &&
        !rowPicture(current) &&
        !feedbackOf(current) &&
        rows.length >= 3
      ) {
        const change = removeChoice(c.xml, c.key, id);
        if (change) {
          c.edit({
            ...change,
            announce: c.t('editor.interaction.choice.emptyRemoved', { count: rows.length - 1 }),
          });
          c.leaveAfter();
        }
        return;
      }
      if (next) {
        all[at + 1]?.focus();
        return;
      }
      const { change, id: fresh } = addChoice(c.xml, c.key, id);
      c.edit({
        ...change,
        focus: focusRow(fresh),
        announce: c.t('editor.interaction.choice.newAnswer', { letter: letter(rows.length) }),
      });
      return;
    }
    if (e.key === 'Backspace' && id && target.value === '' && !e.ctrlKey && !e.altKey) {
      // An answer that holds a picture is not empty: Delete picture takes it away first.
      const held = choicesOf(c.xml).find((x) => idOf(x) === id);
      if (held && rowPicture(held)) return;
      const change = removeChoice(c.xml, c.key, id);
      if (!change) return;
      e.preventDefault();
      const rows = displayRows(c.xml, c.key);
      const index = rows.findIndex((x) => idOf(x) === id);
      const near = rows[index - 1] ?? rows[index + 1];
      c.edit({
        ...change,
        ...(near ? { focus: focusRow(idOf(near)) } : {}),
        announce: c.t('editor.interaction.choice.emptyRemoved', { count: rows.length - 1 }),
      });
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey && !e.shiftKey) {
      const to = all[at + (e.key === 'ArrowDown' ? 1 : -1)];
      if (to) {
        e.preventDefault();
        to.focus();
      }
    }
  });
  return root;
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix') ?? build(host);
  live.set(root, ctx);
  const { t, xml } = ctx;
  const order = isOrder(xml);
  const rows = displayRows(xml, ctx.key);
  const prompt = root.querySelector<HTMLInputElement>('.qe-ix-prompt');
  const list = root.querySelector<HTMLElement>('.qe-ix-rows');
  const offer = root.querySelector<HTMLElement>('.qe-ix-offer');
  const sum = root.querySelector<HTMLElement>('.qe-ix-summary');
  const add = root.querySelector<HTMLButtonElement>('.qe-ix-add');
  if (!prompt || !list || !offer || !sum || !add) return;

  const promptEl = elementsOf(xml, 'qti-prompt')[0];
  setValue(prompt, promptEl ? textOf(promptEl) : '');
  setAttr(prompt, 'aria-label', t('editor.interaction.promptLabel'));
  setAttr(prompt, 'placeholder', t('editor.interaction.promptPlaceholder'));
  setReadOnly(prompt, promptEl !== undefined && !isPlainText(promptEl), t);

  syncList(
    list,
    rows,
    idOf,
    () => {
      const li = h('li', 'qe-ix-row');
      const gutter = h('span', 'qe-ix-gutter', { 'aria-hidden': 'true' });
      const input = h('input', 'qe-ix-text', { type: 'text' });
      li.append(gutter, input, ...pictureControls());
      return li;
    },
    (li, c, i) => {
      const gutter = li.querySelector<HTMLElement>('.qe-ix-gutter');
      const input = li.querySelector<HTMLInputElement>('input');
      if (!gutter || !input) return;
      setText(gutter, order ? String(i + 1) : letter(i));
      setValue(input, ownText(c));
      setReadOnly(input, !isEditableAnswer(c), t);
      setAttr(input, 'aria-label', rowLabel(t, xml, i));
      patchPictureControls(li, t, c, rowLabel(t, xml, i), 'answer.picture');
      setAttr(input, 'placeholder', t('editor.interaction.choice.answerPlaceholder'));
      // Feedback inside the answer (ADR 0042): a second field in the row, only when it has one.
      const feedback = feedbackOf(c);
      let fb = li.querySelector<HTMLInputElement>('input.qe-ix-feedback');
      if (feedback && !fb) {
        fb = h('input', 'qe-ix-feedback', { type: 'text' });
        input.after(fb);
      } else if (!feedback && fb) {
        fb.remove();
        fb = null;
      }
      if (fb) {
        setValue(fb, feedbackText(c));
        setReadOnly(fb, !isEditableAnswer(c), t);
        setAttr(
          fb,
          'aria-label',
          t('editor.interaction.choice.feedbackLabel', { letter: letter(i) }),
        );
        setAttr(fb, 'placeholder', t('editor.interaction.choice.feedbackPlaceholder'));
      }
      li.classList.toggle('qe-ix-correct', !order && ctx.key.includes(idOf(c)));
      if (order) return;
      let button = li.querySelector<HTMLButtonElement>('button[data-ix="mark"]');
      if (!button) {
        button = h('button', 'qe-ix-mark', { type: 'button', 'data-ix': 'mark' });
        // The tick keeps its room when it is hidden, so the row does not change width when an
        // answer is marked correct (walkthrough 2026-12-25c, L5).
        button.append(
          h('span', 'qe-ix-mark-tick', { 'aria-hidden': 'true' }),
          h('span', 'qe-ix-mark-text'),
        );
        li.append(button);
      }
      const on = ctx.key.includes(idOf(c));
      setAttr(
        button,
        'aria-label',
        t('editor.interaction.choice.markLabel', { letter: letter(i) }),
      );
      setAttr(button, 'aria-pressed', on ? 'true' : 'false');
      const [tick, text] = Array.from(button.children);
      if (tick) setText(tick, '✓');
      if (text) setText(text, t('editor.interaction.choice.mark'));
    },
  );

  // The question after Mark correct went over the maximum.
  const pending = offers.get(root) ?? null;
  if (pending) {
    setAttr(offer, 'aria-label', t('editor.interaction.markCorrect.offerLabel'));
    offer.hidden = false;
    if (offer.children.length === 0) {
      const text = h('span', 'qe-ix-offer-text');
      const yes = h('button', 'qe-ix-offer-yes', { type: 'button', 'data-ix': 'offer-yes' });
      const no = h('button', 'qe-ix-offer-no', { type: 'button', 'data-ix': 'offer-no' });
      offer.append(text, yes, no);
    }
    const [text, yes, no] = Array.from(offer.children);
    if (text && yes && no) {
      setText(text, t('editor.interaction.markCorrect.askText', { count: pending.wanted }));
      setText(yes, t('editor.interaction.markCorrect.letPick', { count: pending.wanted }));
      setText(no, t('editor.interaction.markCorrect.replace'));
    }
  } else {
    offer.hidden = true;
    offer.replaceChildren();
  }

  // After a change from multiple choice the order is only a guess: ask the author to check it.
  let check = root.querySelector<HTMLElement>(':scope > .qe-ix-check');
  if (order && ctx.state['checkOrder'] === true && !pending) {
    if (!check) {
      check = h('div', 'qe-ix-check', { role: 'group', 'data-ix': 'check-order' });
      const text = h('span', 'qe-ix-check-text');
      const ok = h('button', 'qe-ix-check-ok', { type: 'button', 'data-ix': 'order-ok' });
      ok.addEventListener('click', () => {
        const c = live.get(root);
        if (c) c.edit({ state: { checkOrder: false }, focus: '.qe-ix-row input', step: true });
      });
      check.append(text, ok);
      offer.after(check);
    }
    setAttr(check, 'aria-label', t('editor.convert.checkOrderLabel'));
    const [text, ok] = Array.from(check.children);
    if (text && ok) {
      setText(text, t('editor.convert.checkOrder'));
      setText(ok, t('editor.convert.orderIsRight'));
    }
  } else check?.remove();

  setText(sum, summary(t, xml, ctx.key));
  setText(add, t('editor.interaction.choice.add'));
}

function makeKind(order: boolean): InteractionKind {
  return {
    element: order ? 'qti-order-interaction' : 'qti-choice-interaction',
    id: order ? 'order' : 'choice',
    inline: false,
    create: (responseIdentifier) => {
      const made = createChoiceKind(order);
      return { ...made, xml: withAttr(made.xml, 'response-identifier', responseIdentifier) };
    },
    declare: (xml) => declare(xml),
    summary,
    render,
    firstControl: '.qe-ix-prompt',
    afterTextControl: '.qe-ix-row .qe-ix-text',
  };
}

export const choiceKind = makeKind(false);
export const orderKind = makeKind(true);
