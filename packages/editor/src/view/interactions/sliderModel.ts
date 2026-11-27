import {
  createElement,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import type { EditChange } from './kind';
import { elementsOf, textOf, withAttr } from './model';

/**
 * The slider as numbers (overige.md 2.1, 5.2, 7.1). Everything the page and Properties change goes
 * through {@link applyIntent}, so both keep the same rules: MINMAX-05 (the other end moves
 * along), a step above 0, a key and range that sit on a step inside the bounds, and decimals make
 * the answer a float.
 *
 * Representation: the XML holds the bounds, step and the other attributes; the key is the object's
 * `key` (`[value]` or `[]`); the editor state holds `range` (`[lo, hi]` when a range counts),
 * `baseType`, `start` (default value) and `fixKey` (set by every change of the author: the
 * correct response of the declaration is then written as the middle of the range when the key lies
 * outside it, so an item that was only opened is never touched).
 */

export const SLIDER_ELEMENT = 'qti-slider-interaction';

export const fmt = (n: number): string => String(Math.round(n * 1e6) / 1e6);

const parse = (v: string | undefined): number | null => {
  if (v === undefined || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export interface SliderModel {
  lo: number;
  hi: number;
  step: number;
  key: number | null;
  range: [number, number] | null;
  baseType: 'integer' | 'float';
  start: number | null;
}

const hasDecimals = (...v: number[]): boolean => v.some((x) => !Number.isInteger(x));

export function modelOf(
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): SliderModel {
  const lo = parse(xml.attributes['lower-bound']) ?? 0;
  const hi = parse(xml.attributes['upper-bound']) ?? 100;
  const stepRaw = parse(xml.attributes['step']);
  const step = stepRaw !== null && stepRaw > 0 ? stepRaw : 1;
  const r = state['range'];
  const range =
    Array.isArray(r) &&
    r.length === 2 &&
    r.every((x) => typeof x === 'number' && Number.isFinite(x))
      ? ([r[0], r[1]] as [number, number])
      : null;
  const s = state['start'];
  return {
    lo,
    hi,
    step,
    key: parse(key[0]),
    range,
    baseType: state['baseType'] === 'float' || hasDecimals(lo, hi, step) ? 'float' : 'integer',
    start: typeof s === 'number' && Number.isFinite(s) ? s : null,
  };
}

/** The value closest to `v` that lies on a step from the lower bound and inside the bounds. */
export function snapTo(shape: { lo: number; hi: number; step: number }, v: number): number {
  const { lo, hi, step } = shape;
  const clamped = Math.min(Math.max(v, lo), hi);
  let k = Math.round((clamped - lo) / step);
  let out = lo + k * step;
  if (out > hi + 1e-9) {
    k = Math.floor((hi - lo) / step + 1e-9);
    out = lo + k * step;
  }
  return Math.round(out * 1e6) / 1e6;
}

/** The middle of the range, rounded down to a step (the correct response of a range, 5.2). */
export function middleOf(shape: { lo: number; hi: number; step: number }, r: [number, number]) {
  const mid = (r[0] + r[1]) / 2;
  const k = Math.floor((mid - shape.lo) / shape.step + 1e-9);
  return Math.round((shape.lo + k * shape.step) * 1e6) / 1e6;
}

export const isOutside = (m: SliderModel): boolean =>
  m.range !== null && m.key !== null && (m.key < m.range[0] || m.key > m.range[1]);

export interface SliderIntent {
  lower?: number;
  upper?: number;
  step?: number;
  /** The correct value; `null` removes it. */
  key?: number | null;
  /** A range counts: `[lo, hi]`; `null` goes back to only the correct value. */
  range?: [number, number] | null;
  /** Turn the range on around the key (key +- one step). */
  rangeOn?: boolean;
  baseType?: 'integer' | 'float';
  /** The value it starts at (default value); `null` removes it. */
  start?: number | null;
}

export interface IntentOptions {
  /** Start a new undo step (a thumb move merges with the one before). */
  step?: boolean;
  /** Do not say "Correct value 5" (the slider itself says it). */
  quiet?: boolean;
}

/** The change an intent makes: XML, key, state and the sentence that says what moved. */
export function applyIntent(
  t: Translate,
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
  intent: SliderIntent,
  options: IntentOptions = {},
): EditChange {
  const m = modelOf(xml, key, state);
  const notes: string[] = [];
  let { lo, hi, step } = m;
  if (intent.lower !== undefined) {
    lo = intent.lower;
    if (lo > hi) {
      hi = lo;
      notes.push(t('editor.ix.slider.notice.movedUpper', { value: fmt(hi) }));
    }
  }
  if (intent.upper !== undefined) {
    hi = intent.upper;
    if (hi < lo) {
      lo = hi;
      notes.push(t('editor.ix.slider.notice.movedLower', { value: fmt(lo) }));
    }
  }
  if (intent.step !== undefined && intent.step > 0) step = intent.step;
  const shape = { lo, hi, step };
  const snap = (v: number) => snapTo(shape, v);
  const decimals = hasDecimals(lo, hi, step);
  const baseType = decimals ? 'float' : (intent.baseType ?? m.baseType);
  if (decimals && m.baseType === 'integer' && state['baseType'] !== 'float')
    notes.push(t('editor.ix.slider.notice.nowFloat'));

  let k = m.key;
  let r = m.range;
  const shapeChanged =
    intent.lower !== undefined || intent.upper !== undefined || intent.step !== undefined;
  if (intent.key !== undefined) k = intent.key === null ? null : snap(intent.key);
  else if (k !== null && shapeChanged) {
    const moved = snap(k);
    if (moved !== k) {
      k = moved;
      notes.push(t('editor.ix.slider.notice.keyMoved', { value: fmt(k) }));
    }
  }
  if (intent.range === null) {
    if (r) notes.push(t('editor.ix.slider.notice.rangeOff'));
    r = null;
  } else if (intent.range) {
    const a = snap(intent.range[0]);
    const b = snap(intent.range[1]);
    r = [Math.min(a, b), Math.max(a, b)];
  } else if (intent.rangeOn === true && !r) {
    if (k === null) k = snap((lo + hi) / 2);
    r = [snap(k - step), snap(k + step)];
    notes.push(t('editor.ix.slider.notice.rangeOn', { from: fmt(r[0]), to: fmt(r[1]) }));
  } else if (r && shapeChanged) {
    const a = snap(r[0]);
    const b = snap(r[1]);
    const next: [number, number] = [Math.min(a, b), Math.max(a, b)];
    if (next[0] !== r[0] || next[1] !== r[1])
      notes.push(t('editor.ix.slider.notice.rangeMoved', { from: fmt(next[0]), to: fmt(next[1]) }));
    r = next;
  }
  // A key set outside the range makes the range grow; a range pulled past the key leaves the key.
  if (
    r &&
    k !== null &&
    intent.key !== undefined &&
    intent.key !== null &&
    (k < r[0] || k > r[1])
  ) {
    r = [Math.min(r[0], k), Math.max(r[1], k)];
    notes.push(t('editor.ix.slider.notice.rangeGrew', { from: fmt(r[0]), to: fmt(r[1]) }));
  } else if (r && k !== null && intent.range && (k < r[0] || k > r[1])) {
    notes.push(
      t('editor.ix.slider.notice.keyOutside', {
        key: fmt(k),
        from: fmt(r[0]),
        to: fmt(r[1]),
        mid: fmt(middleOf(shape, r)),
      }),
    );
  }
  if (!options.quiet && intent.key !== undefined)
    notes.push(
      k === null
        ? t('editor.ix.slider.notice.keyCleared')
        : t('editor.ix.slider.notice.keySet', { value: fmt(k) }),
    );

  let next = withAttr(xml, 'lower-bound', fmt(lo));
  next = withAttr(next, 'upper-bound', fmt(hi));
  next = withAttr(next, 'step', step === 1 ? null : fmt(step));
  const states: Record<string, unknown> = { range: r, baseType, fixKey: true };
  if (intent.start !== undefined)
    states['start'] = intent.start === null ? null : snap(intent.start);
  else if (m.start !== null && shapeChanged) states['start'] = snap(m.start);
  return {
    xml: next,
    key: k === null ? [] : [fmt(k)],
    state: states,
    ...(notes.length > 0 ? { announce: notes.join(' ') } : {}),
    ...(options.step === false ? {} : { step: true }),
  };
}

// ---- declaration ---------------------------------------------------------------------------------

const valueEl = (v: string): XmlElement =>
  createElement('qti-value', {}, [{ kind: 'text', value: v }] as QtiChild<'qti-value'>[]);

const isEl = (n: XmlNode, name: string): n is XmlElement => n.kind === 'element' && n.name === name;

function withDefaultValue(decl: XmlElement, value: number | null): XmlElement {
  const current = elementsOf(decl, 'qti-default-value')[0];
  const now = current ? elementsOf(current, 'qti-value').map((v) => textOf(v).trim()) : [];
  const want = value === null ? [] : [fmt(value)];
  if (now.length === want.length && now.every((v, i) => parse(v) === parse(want[i]))) return decl;
  const rest = decl.children.filter((c) => !isEl(c, 'qti-default-value'));
  if (value === null) return { ...decl, children: rest };
  const el = createElement('qti-default-value', {}, [
    valueEl(fmt(value)),
  ] as QtiChild<'qti-default-value'>[]);
  return { ...decl, children: [el, ...rest] };
}

function withCorrect(decl: XmlElement, value: number): XmlElement {
  const current = elementsOf(decl, 'qti-correct-response')[0];
  const now = current ? elementsOf(current, 'qti-value').map((v) => textOf(v).trim()) : [];
  if (now.length === 1 && parse(now[0]) === value) return decl;
  const rest = decl.children.filter((c) => !isEl(c, 'qti-correct-response'));
  const at = rest.findIndex((c) => !isEl(c, 'qti-default-value'));
  const el = createElement('qti-correct-response', {}, [
    valueEl(fmt(value)),
  ] as QtiChild<'qti-correct-response'>[]);
  const out: XmlNode[] = [...rest];
  out.splice(at < 0 ? out.length : at, 0, el);
  return { ...decl, children: out };
}

/**
 * Declaration in step with the slider: the default value ("Starts at") when the author set it, and
 * for a range the correct response is the middle when the author's key lies outside it (5.2).
 * Idempotent; an item that was only opened has no `fixKey` and no `start` change.
 */
export function syncSliderDeclaration(
  decl: XmlElement,
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
): XmlElement {
  let next = decl;
  const m = modelOf(xml, key, state);
  if (state['fixKey'] === true && m.range && (m.key === null || isOutside(m)))
    next = withCorrect(next, middleOf(m, m.range));
  if (Object.hasOwn(state, 'start')) next = withDefaultValue(next, m.start);
  return next;
}

// ---- reading an opened item ---------------------------------------------------------------------

const asNumber = (el: XmlElement | undefined): number | null => {
  if (!el || el.name !== 'qti-base-value') return null;
  return parse(textOf(el).trim());
};

/** `and(gte(R, lo), lte(R, hi))` for response `id` somewhere in the response processing. */
export function findRange(root: XmlElement, id: string): [number, number] | null {
  let found: [number, number] | null = null;
  const bound = (el: XmlElement | undefined, name: string): number | null => {
    if (!el || el.name !== name) return null;
    const [variable, value] = elementsOf(el);
    if (!variable || variable.name !== 'qti-variable' || variable.attributes['identifier'] !== id)
      return null;
    return asNumber(value);
  };
  const walk = (el: XmlElement) => {
    if (found) return;
    if (el.name === 'qti-and') {
      const [a, b] = elementsOf(el);
      const lo = bound(a, 'qti-gte') ?? bound(b, 'qti-gte');
      const hi = bound(a, 'qti-lte') ?? bound(b, 'qti-lte');
      if (elementsOf(el).length === 2 && lo !== null && hi !== null) {
        found = [lo, hi];
        return;
      }
    }
    for (const c of elementsOf(el)) walk(c);
  };
  for (const rp of elementsOf(root, 'qti-response-processing')) walk(rp);
  return found;
}

export function readSliderState(root: XmlElement, xml: XmlElement): Record<string, unknown> | null {
  const id = xml.attributes['response-identifier'];
  const decl = elementsOf(root, 'qti-response-declaration').find(
    (d) => d.attributes['identifier'] === id,
  );
  if (!decl) return null;
  const out: Record<string, unknown> = {};
  const base = decl.attributes['base-type'];
  if (base === 'integer' || base === 'float') out['baseType'] = base;
  const dv = elementsOf(decl, 'qti-default-value')[0];
  const start = dv ? parse(textOf(elementsOf(dv, 'qti-value')[0] ?? dv).trim()) : null;
  if (start !== null) out['start'] = start;
  const range = id === undefined ? null : findRange(root, id);
  if (range) out['range'] = range;
  return Object.keys(out).length > 0 ? out : null;
}
