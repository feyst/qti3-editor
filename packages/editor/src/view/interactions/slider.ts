import {
  createElement,
  type QtiChild,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { setPrompt } from './choice';
import { h, setAttr, setText, setValue, setReadOnly } from './dom';
import type { Binding, InteractionKind, RenderContext, TryCtx, TryHandle } from './kind';
import { elementsOf, isPlainText, textOf } from './model';
import { scoringOf } from './scoringModel';
import {
  defineSentence,
  makeInput,
  makeSelect,
  renderSentence,
  sentenceField,
  setOptions,
} from './sentence';
import {
  applyIntent,
  fmt,
  isOutside,
  modelOf,
  readSliderState,
  SLIDER_ELEMENT,
  syncSliderDeclaration,
  type SliderIntent,
  type SliderModel,
} from './sliderModel';

/**
 * Slider (`qti-slider-interaction`, overige.md 2.1). The student view is the slider itself: one
 * thumb sets the correct value, "a range" adds two smaller thumbs and a green band. Below it the
 * sentence with fields (section 1). Numbers and rules live in `sliderModel.ts`.
 */

export * from './sliderModel';

const SENTENCE = defineSentence('editor.ix.slider.sentence', [
  'lowest',
  'highest',
  'step',
  'correct',
  'counts',
]);
const SENTENCE_RANGE = defineSentence(
  'editor.ix.slider.sentence.range',
  ['lowest', 'highest', 'step', 'correct', 'counts'],
  ['rangeFrom', 'rangeTo'],
);

export function createSlider(responseIdentifier: string): { xml: XmlElement; key: string[] } {
  return {
    xml: createElement(
      SLIDER_ELEMENT,
      { 'response-identifier': responseIdentifier, 'lower-bound': '0', 'upper-bound': '100' },
      [createElement('qti-prompt', {}, [])] as QtiChild<typeof SLIDER_ELEMENT>[],
    ),
    key: [],
  };
}

function declare(
  xml: XmlElement,
  key: readonly string[],
  state?: Readonly<Record<string, unknown>>,
): Binding {
  return { baseType: modelOf(xml, key, state ?? {}).baseType, cardinality: 'single' };
}

/** "From 0 to 100, step 5, correct from 80 to 90, scored automatically." (the facts of the name). */
export function sliderFacts(
  t: Translate,
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): string {
  const m = modelOf(xml, key, state);
  const base = {
    lowest: fmt(m.lo),
    highest: fmt(m.hi),
    step: fmt(m.step),
    scoring: t(`editor.ix.scoring.is.${scoringOf(xml, state)}`),
  };
  if (m.range)
    return t('editor.ix.slider.factList.range', {
      ...base,
      from: fmt(m.range[0]),
      to: fmt(m.range[1]),
    });
  if (m.key === null) return t('editor.ix.slider.factList.none', base);
  return t('editor.ix.slider.factList.exact', { ...base, correct: fmt(m.key) });
}

const live = new WeakMap<HTMLElement, RenderContext>();

type ThumbName = 'from' | 'to' | 'key';

const positive = (text: string): number | null => {
  const n = Number(text);
  return text.trim() !== '' && Number.isFinite(n) ? n : null;
};

function intentOf(root: HTMLElement, intent: SliderIntent, say = true, merge = false): void {
  const c = live.get(root);
  if (!c) return;
  c.edit(applyIntent(c.t, c.xml, c.key, c.state, intent, { step: !merge, quiet: !say }));
}

/** A horizontal slider runs the way of the text around it (the lowest value at the start). */
const isRtl = (el: Element): boolean => el.closest('[dir]')?.getAttribute('dir') === 'rtl';

/** Where `clientX/Y` falls on the track as a value; `null` when the track has no size (jsdom). */
function valueAt(track: HTMLElement, m: SliderModel, e: PointerEvent, vertical: boolean) {
  const rect = track.getBoundingClientRect();
  const size = vertical ? rect.height : rect.width;
  if (size <= 0) return null;
  let frac = vertical ? 1 - (e.clientY - rect.top) / size : (e.clientX - rect.left) / size;
  if (!vertical && isRtl(track)) frac = 1 - frac;
  if (track.dataset['reverse'] === 'true') frac = 1 - frac;
  return m.lo + Math.min(Math.max(frac, 0), 1) * (m.hi - m.lo);
}

function thumbIntent(name: ThumbName, m: SliderModel, v: number): SliderIntent {
  if (name === 'key') return { key: v };
  const r = m.range ?? [m.lo, m.hi];
  return name === 'from'
    ? { range: [Math.min(v, r[1]), r[1]] }
    : { range: [r[0], Math.max(v, r[0])] };
}

function thumbValue(name: ThumbName, m: SliderModel): number | null {
  return name === 'key' ? m.key : (m.range?.[name === 'from' ? 0 : 1] ?? null);
}

/**
 * The value a key of the slider pattern gives, for the thumb in the editor and the slider of Try it.
 * `reverse` turns the bounds around on the screen (info§5.134.6): the arrows along the track move the
 * thumb the way they point, also right to left, and on a vertical track so do the Page keys.
 * `now` is `null` for a thumb without a value. `undefined` for any other key.
 */
function valueForKey(
  key: string,
  now: number | null,
  m: SliderModel,
  view: { vertical: boolean; reverse: boolean; rtl: boolean },
  lowest: number,
  highest: number,
): number | undefined {
  if (key === 'Home') return lowest;
  if (key === 'End') return highest;
  const steps: Record<string, number> = {
    ArrowRight: 1,
    ArrowUp: 1,
    ArrowLeft: -1,
    ArrowDown: -1,
    PageUp: 10,
    PageDown: -10,
  };
  const by = steps[key];
  if (by === undefined) return undefined;
  const along = view.vertical
    ? key !== 'ArrowLeft' && key !== 'ArrowRight'
    : key === 'ArrowLeft' || key === 'ArrowRight';
  const turned = along && (view.vertical ? view.reverse : view.rtl !== view.reverse);
  const value =
    now === null && key.startsWith('Arrow') ? m.lo : (now ?? m.lo) + (turned ? -by : by) * m.step;
  return Math.min(Math.max(value, lowest), highest);
}

function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix qe-ix-slider');
  const prompt = h('input', 'qe-ix-prompt', { type: 'text', 'data-ix': 'prompt' });
  const wrap = h('div', 'qe-slider');
  const lower = h('span', 'qe-slider-end', { 'aria-hidden': 'true', 'data-end': 'lower' });
  const upper = h('span', 'qe-slider-end', { 'aria-hidden': 'true', 'data-end': 'upper' });
  const track = h('div', 'qe-slider-track', { 'data-ix': 'track' });
  const line = h('div', 'qe-slider-line', { 'aria-hidden': 'true' });
  const band = h('div', 'qe-slider-band', { 'aria-hidden': 'true' });
  const ticks = h('div', 'qe-slider-ticks', { 'aria-hidden': 'true' });
  track.append(line, band, ticks);
  for (const name of ['from', 'to', 'key'] as const) {
    const thumb = h('div', `qe-slider-thumb qe-slider-thumb-${name}`, {
      role: 'slider',
      tabindex: '0',
      'data-thumb': name,
    });
    track.append(thumb);
  }
  wrap.append(lower, track, upper);
  const sentence = h('div', 'qe-ix-sentence');
  root.append(prompt, wrap, sentence);
  host.replaceChildren(root);

  const ctx = () => live.get(root);
  prompt.addEventListener('input', () => {
    const c = ctx();
    if (c) c.edit({ xml: setPrompt(c.xml, prompt.value) });
  });
  root.addEventListener('keydown', (e) => {
    const c = ctx();
    if (!c) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      c.selectObject();
    } else if (e.key === 'F10' && e.shiftKey && e.target instanceof HTMLElement) {
      e.preventDefault();
      c.openMenu(e.target);
    } else if (e.key === 'Enter' && e.target === prompt) {
      e.preventDefault();
      c.leaveAfter();
    }
  });

  // ---- thumbs: keys ----
  track.addEventListener('keydown', (e) => {
    const c = ctx();
    const thumb = (e.target as HTMLElement).closest<HTMLElement>('[data-thumb]');
    if (!c || !thumb) return;
    const name = thumb.dataset['thumb'] as ThumbName;
    const m = modelOf(c.xml, c.key, c.state);
    const r = m.range ?? [m.lo, m.hi];
    if (e.key === 'Delete' && name === 'key') {
      e.preventDefault();
      e.stopPropagation();
      intentOf(root, { key: null });
      return;
    }
    const v = valueForKey(
      e.key,
      thumbValue(name, m),
      m,
      {
        vertical: track.dataset['orientation'] === 'vertical',
        reverse: track.dataset['reverse'] === 'true',
        rtl: isRtl(track),
      },
      name === 'to' ? r[0] : m.lo,
      name === 'from' ? r[1] : m.hi,
    );
    if (v === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    intentOf(root, thumbIntent(name, m, v), false, true);
  });

  // ---- thumbs and line: pointer ----
  let dragging: ThumbName | null = null;
  const move = (e: PointerEvent, name: ThumbName) => {
    const c = ctx();
    if (!c) return;
    const m = modelOf(c.xml, c.key, c.state);
    const v = valueAt(track, m, e, track.dataset['orientation'] === 'vertical');
    if (v !== null) intentOf(root, thumbIntent(name, m, v), false, true);
  };
  track.addEventListener('pointerdown', (e) => {
    const thumb = (e.target as HTMLElement).closest<HTMLElement>('[data-thumb]');
    const name = (thumb?.dataset['thumb'] as ThumbName | undefined) ?? 'key';
    dragging = name;
    try {
      track.setPointerCapture(e.pointerId);
    } catch {
      // no capture (jsdom, or the pointer is gone): the move events still reach the track
    }
    if (!thumb) {
      e.preventDefault();
      move(e, name);
    }
    root.querySelector<HTMLElement>(`[data-thumb="${name}"]`)?.focus();
  });
  // A selected object is draggable for ProseMirror; a drag of the thumb must stay ours.
  track.addEventListener('mousedown', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging) move(e, dragging);
  });
  const stop = () => {
    dragging = null;
  };
  track.addEventListener('pointerup', stop);
  track.addEventListener('pointercancel', stop);
  return root;
}

function placeThumb(
  thumb: HTMLElement,
  m: SliderModel,
  value: number | null,
  reverse: boolean,
  vertical: boolean,
): void {
  const span = m.hi - m.lo;
  const frac = value === null || span <= 0 ? 0 : (value - m.lo) / span;
  const p = (reverse ? 1 - frac : frac) * 100;
  thumb.style.setProperty('--p', `${String(Math.round(p * 1000) / 1000)}%`);
  thumb.classList.toggle('is-empty', value === null);
  setAttr(thumb, 'data-vertical', vertical ? 'true' : null);
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix-slider') ?? build(host);
  live.set(root, ctx);
  const { t, xml, key, state } = ctx;
  const m = modelOf(xml, key, state);
  const vertical = xml.attributes['orientation'] === 'vertical';
  const reverse = parseXsBoolean(xml.attributes['reverse']) === true;

  const prompt = root.querySelector<HTMLInputElement>('.qe-ix-prompt');
  const track = root.querySelector<HTMLElement>('.qe-slider-track');
  const wrap = root.querySelector<HTMLElement>('.qe-slider');
  const sentence = root.querySelector<HTMLElement>('.qe-ix-sentence');
  if (!prompt || !track || !wrap || !sentence) return;
  const promptEl = elementsOf(xml, 'qti-prompt')[0];
  setValue(prompt, promptEl ? textOf(promptEl) : '');
  setReadOnly(prompt, promptEl !== undefined && !isPlainText(promptEl), t);
  setAttr(prompt, 'aria-label', t('editor.interaction.promptLabel'));
  setAttr(prompt, 'placeholder', t('editor.interaction.promptPlaceholder'));

  setAttr(root, 'dir', xml.attributes['dir'] ?? null);
  setAttr(wrap, 'data-orientation', vertical ? 'vertical' : 'horizontal');
  setAttr(track, 'data-orientation', vertical ? 'vertical' : 'horizontal');
  setAttr(track, 'data-reverse', reverse ? 'true' : 'false');
  const ends = wrap.querySelectorAll<HTMLElement>('.qe-slider-end');
  setText(ends[0] ?? wrap, fmt(reverse ? m.hi : m.lo));
  setText(ends[1] ?? wrap, fmt(reverse ? m.lo : m.hi));

  // The band and the thumbs.
  const band = track.querySelector<HTMLElement>('.qe-slider-band');
  if (band) {
    band.hidden = m.range === null;
    if (m.range) {
      const span = m.hi - m.lo || 1;
      const a = ((m.range[0] - m.lo) / span) * 100;
      const b = ((m.range[1] - m.lo) / span) * 100;
      const from = reverse ? 100 - b : a;
      const to = reverse ? 100 - a : b;
      band.style.setProperty('--from', `${String(Math.round(from * 1000) / 1000)}%`);
      band.style.setProperty('--to', `${String(Math.round(to * 1000) / 1000)}%`);
    }
  }
  const ticks = track.querySelector<HTMLElement>('.qe-slider-ticks');
  if (ticks) {
    const count = Math.floor((m.hi - m.lo) / m.step + 1e-9) + 1;
    const labels = parseXsBoolean(xml.attributes['step-label']) === true && count <= 21;
    const want = labels ? count : 0;
    while (ticks.children.length > want) ticks.lastElementChild?.remove();
    while (ticks.children.length < want) ticks.append(h('span', 'qe-slider-tick'));
    [...ticks.children].forEach((el, i) => {
      const v = m.lo + i * m.step;
      const frac = (v - m.lo) / (m.hi - m.lo || 1);
      (el as HTMLElement).style.setProperty('--p', `${String((reverse ? 1 - frac : frac) * 100)}%`);
      setText(el, fmt(v));
    });
  }
  const names: Record<ThumbName, string> = {
    from: t('editor.ix.slider.thumb.from'),
    to: t('editor.ix.slider.thumb.to'),
    key: t('editor.ix.slider.thumb.key'),
  };
  for (const name of ['from', 'to', 'key'] as const) {
    const thumb = track.querySelector<HTMLElement>(`[data-thumb="${name}"]`);
    if (!thumb) continue;
    const value = thumbValue(name, m);
    thumb.hidden = name !== 'key' && m.range === null;
    placeThumb(thumb, m, value, reverse, vertical);
    setAttr(thumb, 'aria-label', names[name]);
    setAttr(thumb, 'aria-orientation', vertical ? 'vertical' : 'horizontal');
    const r = m.range ?? [m.lo, m.hi];
    setAttr(thumb, 'aria-valuemin', fmt(name === 'to' ? r[0] : m.lo));
    setAttr(thumb, 'aria-valuemax', fmt(name === 'from' ? r[1] : m.hi));
    setAttr(thumb, 'aria-valuenow', value === null ? null : fmt(value));
    setAttr(
      thumb,
      'aria-valuetext',
      value === null ? t('editor.ix.slider.valuetext.none') : fmt(value),
    );
    thumb.classList.toggle('is-outside', name === 'key' && isOutside(m));
  }

  // The sentence.
  const field = (name: string, label: string) => {
    const input = sentenceField(sentence, name, () =>
      makeInput({
        name,
        kind: 'number',
        step: 'any',
        commit: (text) => {
          const c = live.get(root);
          if (!c) return true;
          const n = positive(text);
          if (name === 'correct' && text.trim() === '') {
            intentOf(root, { key: null });
            return true;
          }
          if (n === null) {
            c.announce(c.t('editor.ix.slider.notice.valueInvalid'));
            return false;
          }
          if (name === 'step') {
            if (n <= 0) {
              c.announce(c.t('editor.ix.slider.notice.stepInvalid'));
              return false;
            }
            intentOf(root, { step: n });
          } else if (name === 'correct') intentOf(root, { key: n });
          else {
            if (n < 0) {
              c.announce(c.t('editor.ix.slider.notice.boundInvalid'));
              return false;
            }
            intentOf(root, name === 'lowest' ? { lower: n } : { upper: n });
          }
          return true;
        },
      }),
    );
    setAttr(input, 'aria-label', label);
    return input;
  };
  const counts = sentenceField(sentence, 'counts', () =>
    makeSelect('counts', (v) => {
      intentOf(root, v === 'range' ? { rangeOn: true } : { range: null });
    }),
  );
  setAttr(counts, 'aria-label', t('editor.ix.slider.field.counts'));
  setOptions(
    counts,
    [
      { value: 'exact', label: t('editor.ix.slider.counts.exact') },
      { value: 'range', label: t('editor.ix.slider.counts.range') },
    ],
    m.range ? 'range' : 'exact',
  );
  const lowest = field('lowest', t('editor.ix.slider.field.lowest'));
  const highest = field('highest', t('editor.ix.slider.field.highest'));
  const step = field('step', t('editor.ix.slider.field.step'));
  const correct = field('correct', t('editor.ix.slider.field.correct'));
  setValue(lowest, fmt(m.lo));
  setValue(highest, fmt(m.hi));
  setValue(step, fmt(m.step));
  setValue(correct, m.key === null ? '' : fmt(m.key));
  setAttr(correct, 'placeholder', t('editor.ix.slider.valuetext.none'));
  renderSentence(sentence, {
    t,
    key: m.range ? SENTENCE_RANGE : SENTENCE,
    groupLabel: t('editor.ix.sentence.group'),
    parts: {
      lowest,
      highest,
      step,
      correct,
      counts,
      ...(m.range
        ? {
            rangeFrom: { text: fmt(m.range[0]), label: t('editor.ix.slider.field.rangeFrom') },
            rangeTo: { text: fmt(m.range[1]), label: t('editor.ix.slider.field.rangeTo') },
          }
        : {}),
    },
  });
}

// ---- Try it: the slider of the student ----------------------------------------------------------

function buildTry(host: HTMLElement, ctx: TryCtx): TryHandle {
  const m = modelOf(ctx.xml, ctx.key, ctx.state);
  const { t } = ctx;
  const vertical = ctx.xml.attributes['orientation'] === 'vertical';
  const reverse = parseXsBoolean(ctx.xml.attributes['reverse']) === true;
  const prompt = elementsOf(ctx.xml, 'qti-prompt')[0];
  const wrap = h('div', 'qe-ix-try-slider', {
    'data-orientation': vertical ? 'vertical' : 'horizontal',
  });
  setAttr(wrap, 'dir', ctx.xml.attributes['dir'] ?? null);
  if (prompt && textOf(prompt).trim() !== '') {
    const p = h('p', 'qe-ix-try-prompt');
    p.textContent = textOf(prompt).trim();
    wrap.append(p);
  }
  const input = h('input', 'qe-ix-try-input', {
    type: 'range',
    min: fmt(m.lo),
    max: fmt(m.hi),
    step: fmt(m.step),
    'data-try': 'slider',
    'aria-label': t('editor.ix.slider.try.label'),
  });
  if (vertical) input.setAttribute('aria-orientation', 'vertical');
  input.classList.toggle('is-vertical', vertical);
  input.classList.toggle('is-reverse', reverse);
  const out = h('output', 'qe-ix-try-value', { for: '' });
  let touched = m.start !== null;
  const show = () => {
    setText(
      out,
      touched
        ? t('editor.ix.slider.try.value', { value: input.value })
        : t('editor.ix.slider.try.none'),
    );
  };
  input.value = m.start !== null ? fmt(m.start) : fmt((m.lo + m.hi) / 2);
  input.addEventListener('input', () => {
    touched = true;
    show();
  });
  // Browsers differ in the keys of a reversed or vertical range, so they are set here.
  input.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || input.disabled) return;
    const view = { vertical, reverse, rtl: isRtl(input) };
    const v = valueForKey(e.key, Number(input.value), m, view, m.lo, m.hi);
    if (v === undefined) return;
    e.preventDefault();
    const before = input.value;
    input.value = fmt(v);
    if (input.value !== before) input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  wrap.append(input, out);
  host.append(wrap);
  show();
  return {
    given: () => (touched ? [fmt(Number(input.value))] : []),
    fill() {
      const target =
        ctx.key[0] !== undefined
          ? Number(ctx.key[0])
          : m.range
            ? (m.range[0] + m.range[1]) / 2
            : m.lo;
      input.value = fmt(target);
      touched = true;
      show();
    },
  };
}

export const sliderKind: InteractionKind = {
  element: SLIDER_ELEMENT,
  id: 'slider',
  inline: false,
  create: createSlider,
  declare,
  readState: readSliderState,
  syncDeclaration: syncSliderDeclaration,
  summary: (t, xml, key, state) => sliderFacts(t, xml, key, state ?? {}),
  render,
  tryIt: { build: buildTry },
  firstControl: '.qe-ix-prompt',
};
