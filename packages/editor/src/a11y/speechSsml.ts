/**
 * `data-ssml` (data-ssml 1.0, info§5.20.10; ADR 0043): the JSON a pronunciation is kept in, with at
 * most five functions. Reading is lossless: unknown keys and values stay exactly as read, so the
 * editor never turns a valid value into an SSML-01 problem. Writing is one form: the JSON as a
 * compact string; the XML serializer writes it with double quotes around the attribute and the
 * JSON quotes as `&quot;` (form 2 of data-ssml 1.0 §4.1). All four escape forms of the spec are
 * resolved by the XML parser before this module sees the value, so reading is `JSON.parse`.
 */

export const SSML_ATTR = 'data-ssml';

export const SSML_STRENGTHS = ['none', 'x-weak', 'weak', 'medium', 'strong', 'x-strong'] as const;
export const SSML_RATES = ['x-slow', 'slow', 'medium', 'fast', 'x-fast', 'default'] as const;
export const SSML_INTERPRET_AS = [
  'cardinal',
  'characters',
  'date',
  'ordinal',
  'telephone',
  'time',
] as const;
export const SSML_ALPHABETS = ['ipa', 'x-sampa'] as const;

export type SsmlFunction = 'break' | 'phoneme' | 'prosody' | 'say-as' | 'sub';
export const SSML_FUNCTIONS: readonly SsmlFunction[] = [
  'break',
  'phoneme',
  'prosody',
  'say-as',
  'sub',
];

export type SsmlObject = Record<string, unknown>;

export interface SsmlRead {
  /** The parsed object; `{}` when there is no value or it cannot be used. */
  data: SsmlObject;
  /** `false`: the value is there but is not a JSON object (SSML-01 will report it). */
  valid: boolean;
}

const isObject = (v: unknown): v is SsmlObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads the (already XML-decoded) attribute value. */
export function readSsml(raw: string | null | undefined): SsmlRead {
  if (raw === undefined || raw === null || raw.trim() === '') return { data: {}, valid: true };
  try {
    const parsed: unknown = JSON.parse(raw);
    return isObject(parsed) ? { data: parsed, valid: true } : { data: {}, valid: false };
  } catch {
    return { data: {}, valid: false };
  }
}

/** The attribute value to write; `null` when nothing is left (the attribute goes away). */
export function writeSsml(data: SsmlObject): string | null {
  return Object.keys(data).length === 0 ? null : JSON.stringify(data);
}

/** Sets one function (keeping unknown fields inside it); `null` removes it. */
export function withSsmlFunction(
  data: SsmlObject,
  key: SsmlFunction,
  fields: Record<string, unknown> | null,
): SsmlObject {
  const next: SsmlObject = { ...data };
  if (fields === null) {
    Reflect.deleteProperty(next, key);
    return next;
  }
  const old = isObject(data[key]) ? data[key] : {};
  const merged: SsmlObject = { ...old };
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null) Reflect.deleteProperty(merged, k);
    else merged[k] = v;
  }
  next[key] = merged;
  return next;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** A field of a function as a string (`undefined` when absent or not a string). */
export function ssmlField(data: SsmlObject, key: SsmlFunction, field: string): string | undefined {
  const fn = data[key];
  return isObject(fn) ? str(fn[field]) : undefined;
}

export const hasSsmlFunction = (data: SsmlObject, key: SsmlFunction): boolean =>
  isObject(data[key]);

/** Keys the editor does not know; kept as read. */
export const unknownSsmlKeys = (data: SsmlObject): string[] =>
  Object.keys(data).filter((k) => !SSML_FUNCTIONS.includes(k as SsmlFunction));

/** How a spoken text is described: structured, the dialog and the Read aloud bar translate it. */
export interface SpokenText {
  /** What the voice says (the alias replaces the text; otherwise the text itself). */
  text: string;
  /** Short notes: `phoneme` (ignored by browser voices), `pause`, `rate`, `sayAs`. */
  notes: { kind: 'phoneme' | 'pause' | 'rate' | 'sayAs'; value: string; extra?: string }[];
}

/** What a voice says for `text` with this `data-ssml` (always shown as "Will say: …"). */
export function describeSpoken(text: string, data: SsmlObject): SpokenText {
  const notes: SpokenText['notes'] = [];
  const alias = ssmlField(data, 'sub', 'alias');
  const brk = data['break'];
  if (isObject(brk)) {
    const time = str(brk['time']);
    notes.push({
      kind: 'pause',
      value: time ?? str(brk['strength']) ?? 'medium',
      extra: time ? 'time' : 'strength',
    });
  }
  const interpret = ssmlField(data, 'say-as', 'interpret-as');
  if (interpret) notes.push({ kind: 'sayAs', value: interpret });
  const ph = ssmlField(data, 'phoneme', 'ph');
  if (ph !== undefined)
    notes.push({
      kind: 'phoneme',
      value: ph,
      extra: ssmlField(data, 'phoneme', 'alphabet') ?? 'ipa',
    });
  const rate = ssmlField(data, 'prosody', 'rate');
  if (rate) notes.push({ kind: 'rate', value: rate });
  return { text: alias ?? text, notes };
}

/** The speech rate for the Web Speech API (`SpeechSynthesisUtterance.rate`, 1 is normal). */
export function ssmlRateNumber(rate: string | undefined): number {
  if (!rate) return 1;
  const words: Record<string, number> = {
    'x-slow': 0.5,
    slow: 0.75,
    medium: 1,
    default: 1,
    fast: 1.25,
    'x-fast': 1.5,
  };
  const w = words[rate];
  if (w !== undefined) return w;
  const m = /^\+?(\d+(?:\.\d+)?)%$/.exec(rate.trim());
  if (m?.[1]) return Math.min(2, Math.max(0.1, Number(m[1]) / 100));
  return 1;
}

/** The pause of a `break` in milliseconds (for browser voices, which cannot take SSML). */
export function ssmlPauseMs(brk: unknown): number {
  if (!isObject(brk)) return 0;
  const time = str(brk['time']);
  if (time) {
    const m = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(time.trim());
    if (m?.[1]) return Math.round(Number(m[1]) * (m[2] === 's' ? 1000 : 1));
  }
  const ms: Record<string, number> = {
    none: 0,
    'x-weak': 100,
    weak: 200,
    medium: 400,
    strong: 700,
    'x-strong': 1000,
  };
  return ms[str(brk['strength']) ?? 'medium'] ?? 400;
}
