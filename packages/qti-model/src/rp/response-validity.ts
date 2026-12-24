import type { ModelMessage } from '../messages';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlElement } from '../xml/nodes';
import { resolveItemIncludes, type IncludeOptions } from '../xinclude';
import type { Value } from './value';
import { parseXsBoolean } from '../model';

/**
 * Is a response valid? (info§4.4.2.7 validate-responses in impl: "An invalid response is defined to
 * be a response which does not satisfy the constraints imposed by the interaction with which it is
 * associated".) The constraints per interaction, from the attribute descriptions in info:
 *
 * - `min-choices` / `max-choices`: choice (info§5.15), order, hottext, hotspot, select-point,
 *   graphic-order, position-object. 0 for max = no limit.
 * - `min-associations` / `max-associations`: associate, match, gap-match, graphic-associate,
 *   graphic-gap-match.
 * - `match-min` / `match-max` on `qti-simple-associable-choice`, `qti-gap-text`, `qti-gap-img`,
 *   `qti-associable-hotspot`: the number of pairs the choice is in. 0 for max = no limit.
 * - `required` on `qti-gap` (the gap must be filled); `required` and `min-choices` on
 *   `qti-inline-choice-interaction`.
 * - `min-strings` / `max-strings` and `pattern-mask` on `qti-extended-text-interaction`;
 *   `pattern-mask` on `qti-text-entry-interaction`. Empty strings do not count (NULL).
 * - `min-plays` / `max-plays` on `qti-media-interaction`: the response is the number of plays.
 * - The custom messages `data-min-selections-message`, `data-max-selections-message` and
 *   `data-patternmask-message` are passed on in `customMessage` for the matching violations.
 *
 * Order and graphic-order without `min-choices`: "all of the choices must be ordered and
 * max-choices is ignored" (info§5.97.2, info§5.61.1). A `pattern-mask` is an XSD regular
 * expression (`xsdToJs`), matched against the whole string; one that cannot be translated is
 * not checked and gives the advisory `pattern-unchecked` (`blocking: false`), never silence.
 * Defaults (XSD): max-choices 1 for choice, hottext, hotspot and position-object (0 for
 * select-point), max-associations 1 for all association interactions.
 */

export type ResponseViolationKind =
  | 'min-choices'
  | 'max-choices'
  | 'min-associations'
  | 'max-associations'
  | 'match-min'
  | 'match-max'
  | 'required'
  | 'min-strings'
  | 'max-strings'
  | 'pattern-mask'
  | 'min-plays'
  | 'max-plays'
  /** Advisory: the pattern-mask could not be translated, so it was not checked. */
  | 'pattern-unchecked';

export interface ResponseViolation extends ModelMessage {
  readonly kind: ResponseViolationKind;
  /** `response.<kind>`. */
  readonly code: string;
  readonly params: Readonly<Record<string, string | number>>;
  readonly interaction: XmlElement;
  readonly response: string;
  /** `false` for advisory messages (`pattern-unchecked`): the response is not invalid because of them. */
  readonly blocking: boolean;
  /** The author's `data-*-message` for this violation, if the interaction has one. */
  readonly customMessage?: string;
}

const q = (e: XmlElement, ...names: string[]): XmlElement[] => {
  const out: XmlElement[] = [];
  const walk = (x: XmlElement): void => {
    for (const c of x.children) {
      if (c.kind !== 'element') continue;
      if (c.ns === QTI_ASI_NAMESPACE && names.includes(c.name)) out.push(c);
      walk(c);
    }
  };
  walk(e);
  return out;
};

const num = (e: XmlElement, name: string): number | undefined => {
  const v = e.attributes[name];
  if (v === undefined || v.trim() === '') return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
};
const isTrue = (v: string | undefined): boolean => parseXsBoolean(v) === true;

const items = (v: Value): readonly (string | number | boolean | readonly [unknown, unknown])[] =>
  v === null
    ? []
    : v.cardinality === 'record'
      ? []
      : v.cardinality === 'single'
        ? [v.value]
        : v.value;

const nonEmptyStrings = (v: Value): string[] =>
  items(v)
    .filter((s): s is string => typeof s === 'string')
    .filter((s) => s !== '');

const CHOICES = [
  'qti-choice-interaction',
  'qti-order-interaction',
  'qti-hottext-interaction',
  'qti-hotspot-interaction',
  'qti-select-point-interaction',
  'qti-graphic-order-interaction',
  'qti-position-object-interaction',
];
const ASSOCIATIONS = [
  'qti-associate-interaction',
  'qti-match-interaction',
  'qti-gap-match-interaction',
  'qti-graphic-associate-interaction',
  'qti-graphic-gap-match-interaction',
];
const DEFAULT_MAX_CHOICES_ONE = [
  'qti-choice-interaction',
  'qti-hottext-interaction',
  'qti-hotspot-interaction',
  'qti-position-object-interaction',
];
const ORDER = ['qti-order-interaction', 'qti-graphic-order-interaction'];
const CHOICE_ELEMENTS = [
  'qti-simple-choice',
  'qti-hottext',
  'qti-hotspot-choice',
  'qti-gap-text',
  'qti-gap-img',
  'qti-associable-hotspot',
  'qti-simple-associable-choice',
];

/**
 * Translates an XSD regular expression (info§5.162.5 refers to Appendix F of XML Schema) to
 * JavaScript, or returns undefined when it cannot be done faithfully. In XSD `^` and `$` are
 * ordinary characters (the expression always matches the whole string); `\d` is `\p{Nd}`; `\w`
 * is everything but punctuation, separators and other; `\i` and `\c` are the XML name
 * (start) characters. Not translated: class subtraction (`[a-z-[aeiou]]`), `\p{IsBlock}`, and
 * `\w`, `\W`, `\I`, `\C` inside a character class.
 */
export function xsdToJs(pattern: string): string | undefined {
  const NAME_START = String.raw`\p{L}_:`;
  const NAME_CHAR = String.raw`\p{L}\p{Nd}._:\-\p{M}`;
  let out = '';
  let inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i] as string;
    if (c === '\\') {
      const n = pattern[i + 1];
      if (n === undefined) return undefined;
      i++;
      if (n === 'p' || n === 'P') {
        const end = pattern.indexOf('}', i);
        const name = pattern.slice(i + 2, end);
        if (pattern[i + 1] !== '{' || end < 0 || name.startsWith('Is')) return undefined;
        out += `\\${n}{${name}}`;
        i = end;
        continue;
      }
      switch (n) {
        case 'd':
          out += String.raw`\p{Nd}`;
          break;
        case 'D':
          out += String.raw`\P{Nd}`;
          break;
        case 'i':
          out += inClass ? NAME_START : `[${NAME_START}]`;
          break;
        case 'c':
          out += inClass ? NAME_CHAR : `[${NAME_CHAR}]`;
          break;
        case 'I':
        case 'C':
        case 'w':
        case 'W': {
          if (inClass) return undefined;
          const set =
            n === 'I'
              ? `[^${NAME_START}]`
              : n === 'C'
                ? `[^${NAME_CHAR}]`
                : n === 'w'
                  ? String.raw`[^\p{P}\p{Z}\p{C}]`
                  : String.raw`[\p{P}\p{Z}\p{C}]`;
          out += set;
          break;
        }
        case 's':
        case 'S':
        case 'n':
        case 'r':
        case 't':
          out += `\\${n}`;
          break;
        case '-':
          out += inClass ? '\\-' : '-';
          break;
        default:
          if (!/[\\|.^?*+{}()[\]$]/.test(n)) return undefined;
          out += `\\${n}`;
      }
      continue;
    }
    if (inClass) {
      if (c === '[') return undefined; // class subtraction `-[`
      if (c === ']') inClass = false;
      out += c;
    } else if (c === '[') {
      inClass = true;
      out += c;
      if (pattern[i + 1] === '^') {
        out += '^';
        i++;
      }
    } else if (c === '^' || c === '$') {
      out += `\\${c}`;
    } else out += c;
  }
  return inClass ? undefined : out;
}

function xsdMatcher(pattern: string): ((s: string) => boolean) | undefined {
  const js = xsdToJs(pattern);
  if (js === undefined) return undefined;
  try {
    const re = new RegExp(`^(?:${js})$`, 'u');
    return (s) => re.test(s);
  } catch {
    return undefined;
  }
}

/**
 * Checks the responses of an item against the constraints of its interactions. `responses` holds
 * the values by response identifier. Returns the violations (empty: all valid), in document order.
 */
export function checkResponses(
  itemDocument: XmlElement,
  responses: Readonly<Record<string, Value>>,
  includes: IncludeOptions = {},
): ResponseViolation[] {
  const item = resolveItemIncludes(itemDocument, includes);
  const out: ResponseViolation[] = [];
  const add = (
    interaction: XmlElement,
    response: string,
    kind: ResponseViolationKind,
    params: Record<string, string | number>,
    messageAttribute?: string,
  ): void => {
    const custom = messageAttribute ? interaction.attributes[messageAttribute] : undefined;
    out.push({
      kind,
      code: `response.${kind}`,
      params: { response, ...params },
      interaction,
      response,
      blocking: true,
      ...(custom !== undefined && custom !== '' ? { customMessage: custom } : {}),
    });
  };

  for (const el of q(
    item,
    ...CHOICES,
    ...ASSOCIATIONS,
    'qti-extended-text-interaction',
    'qti-text-entry-interaction',
    'qti-inline-choice-interaction',
    'qti-media-interaction',
  )) {
    const rid = el.attributes['response-identifier'] ?? '';
    const value = responses[rid] ?? null;
    const count = items(value).length;

    if (CHOICES.includes(el.name)) {
      const min = num(el, 'min-choices');
      // Defaults of max-choices (XSD, info§5.30.2 choice, §5.66.1 hottext, §5.68.2 hotspot,
      // §5.107.3 position-object: 1; §5.128.2 select-point: 0 = no limit). For order and
      // graphic-order max-choices counts only with min-choices (info§5.97.2, §5.61.1).
      const max =
        num(el, 'max-choices') ?? (DEFAULT_MAX_CHOICES_ONE.includes(el.name) ? 1 : undefined);
      // An order interaction without min-choices needs every choice ordered.
      const needed = min ?? (ORDER.includes(el.name) ? q(el, ...CHOICE_ELEMENTS).length : 0);
      if (needed > 0 && count < needed) {
        add(el, rid, 'min-choices', { count, limit: needed }, 'data-min-selections-message');
      }
      if (
        max !== undefined &&
        max > 0 &&
        count > max &&
        (min !== undefined || !ORDER.includes(el.name))
      ) {
        add(el, rid, 'max-choices', { count, limit: max }, 'data-max-selections-message');
      }
    }

    if (ASSOCIATIONS.includes(el.name)) {
      const min = num(el, 'min-associations');
      // Default 1 for every association interaction (info§5.8.2 associate, §5.57.3 gap-match, ...).
      const max = num(el, 'max-associations') ?? 1;
      if (min !== undefined && min > 0 && count < min) {
        add(el, rid, 'min-associations', { count, limit: min }, 'data-min-selections-message');
      }
      if (max > 0 && count > max) {
        add(el, rid, 'max-associations', { count, limit: max }, 'data-max-selections-message');
      }
      const pairs = items(value).filter((p): p is readonly [unknown, unknown] => Array.isArray(p));
      for (const choice of q(el, ...CHOICE_ELEMENTS)) {
        const id = choice.attributes['identifier'];
        if (id === undefined) continue;
        const n = pairs.filter((p) => p[0] === id || p[1] === id).length;
        const lo = num(choice, 'match-min');
        const hi = num(choice, 'match-max');
        if (lo !== undefined && lo > 0 && n < lo)
          add(el, rid, 'match-min', { choice: id, count: n, limit: lo });
        if (hi !== undefined && hi > 0 && n > hi)
          add(el, rid, 'match-max', { choice: id, count: n, limit: hi });
      }
      for (const gap of q(el, 'qti-gap')) {
        const id = gap.attributes['identifier'];
        if (id === undefined || !isTrue(gap.attributes['required'])) continue;
        if (!pairs.some((p) => p[1] === id)) add(el, rid, 'required', { gap: id });
      }
    }

    if (el.name === 'qti-inline-choice-interaction') {
      // `required` and `min-choices` (info§5.74.3, default 0): either makes an answer necessary.
      const min = num(el, 'min-choices') ?? 0;
      if ((isTrue(el.attributes['required']) || min > 0) && count === 0) {
        add(el, rid, 'required', {}, 'data-min-selections-message');
      }
    }

    if (el.name === 'qti-extended-text-interaction' || el.name === 'qti-text-entry-interaction') {
      const strings = nonEmptyStrings(value);
      if (el.name === 'qti-extended-text-interaction') {
        const min = num(el, 'min-strings');
        const max = num(el, 'max-strings');
        if (min !== undefined && min > 0 && strings.length < min) {
          add(el, rid, 'min-strings', { count: strings.length, limit: min });
        }
        if (max !== undefined && max > 0 && strings.length > max) {
          add(el, rid, 'max-strings', { count: strings.length, limit: max });
        }
      }
      const pattern = el.attributes['pattern-mask'];
      if (pattern !== undefined && pattern !== '') {
        const match = xsdMatcher(pattern);
        if (!match) {
          add(el, rid, 'pattern-unchecked', { pattern });
          const last = out.pop();
          if (last) out.push({ ...last, blocking: false });
        } else if (strings.some((s) => !match(s))) {
          add(el, rid, 'pattern-mask', { pattern }, 'data-patternmask-message');
        }
      }
    }

    if (el.name === 'qti-media-interaction') {
      const plays =
        value !== null && value.cardinality === 'single' && typeof value.value === 'number'
          ? value.value
          : 0;
      const min = num(el, 'min-plays');
      const max = num(el, 'max-plays');
      if (min !== undefined && min > 0 && plays < min)
        add(el, rid, 'min-plays', { count: plays, limit: min });
      if (max !== undefined && max > 0 && plays > max)
        add(el, rid, 'max-plays', { count: plays, limit: max });
    }
  }
  return out;
}

/** English texts for the `response.*` codes. */
export const responseMessagesEn: Readonly<Record<string, string>> = {
  'response.min-choices': 'Choose at least {limit} (now {count}).',
  'response.max-choices': 'Choose at most {limit} (now {count}).',
  'response.min-associations': 'Make at least {limit} connections (now {count}).',
  'response.max-associations': 'Make at most {limit} connections (now {count}).',
  'response.match-min': '"{choice}" must be used at least {limit} times (now {count}).',
  'response.match-max': '"{choice}" may be used at most {limit} times (now {count}).',
  'response.required': 'This answer is required.',
  'response.min-strings': 'Enter at least {limit} answers (now {count}).',
  'response.max-strings': 'Enter at most {limit} answers (now {count}).',
  'response.pattern-mask': 'The answer does not have the required form.',
  'response.pattern-unchecked': 'The pattern "{pattern}" could not be checked here.',
  'response.min-plays': 'Play the media at least {limit} times (now {count}).',
  'response.max-plays': 'The media may be played at most {limit} times (now {count}).',
};
