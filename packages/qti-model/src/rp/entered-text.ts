import type { ModelMessage } from '../messages';
import type { XmlElement } from '../xml/nodes';
import { readDeclarations } from './declarations';
import { single, type Value } from './value';

/**
 * What the candidate typed in a text entry or extended text interaction becomes the response
 * (info§5.48.1 `base`, info§5.48.2 `string-identifier`; the same attributes are on
 * `qti-text-entry-interaction`).
 *
 * - `base` (default 10): "If the string interaction is bound to a numeric response variable then
 *   the base attribute must be used to set the number base in which to interpret the value entered
 *   by the candidate." Applied to an `integer` response; a `float` is always read in base 10 (the
 *   lexical form of info§8 has no other), so a `base` other than 10 is reported and ignored. A base
 *   outside 2 to 36 (the digits 0-9 and a-z) is reported and 10 is used.
 * - `string-identifier`: "the actual string entered by the candidate can also be captured by
 *   binding the interaction to a second response variable (of base-type string)": it gets the text
 *   as typed, also when the number cannot be read.
 * - Text that is not a number in that base gives NULL and a message; an empty entry (only
 *   whitespace) is NULL without one, as an unanswered interaction.
 *
 * The model never produces sentences: the messages are `rp.entered-text-*` codes.
 */
export interface EnteredText {
  readonly responses: Readonly<Record<string, Value>>;
  readonly messages: readonly ModelMessage[];
}

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const FLOAT = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

function readInteger(text: string, base: number): number | null {
  const m = /^([+-]?)([0-9a-zA-Z]+)$/.exec(text);
  if (!m) return null;
  let n = 0;
  for (const ch of (m[2] ?? '').toLowerCase()) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) return null;
    n = n * base + d;
    if (!Number.isSafeInteger(n)) return null;
  }
  return m[1] === '-' ? -n : n;
}

export function enteredTextResponses(
  itemRoot: XmlElement,
  interaction: XmlElement,
  text: string,
): EnteredText {
  const messages: ModelMessage[] = [];
  const declarations = readDeclarations(itemRoot, []);
  const responses: Record<string, Value> = {};
  const empty = text.trim() === '';

  const id = interaction.attributes['response-identifier'];
  const decl = id === undefined ? undefined : declarations.get(id);
  if (id === undefined || decl?.kind !== 'response' || decl.baseType === undefined) {
    return {
      responses,
      messages: [{ code: 'rp.entered-text-undeclared', params: { identifier: id ?? '' } }],
    };
  }

  const baseAttr = interaction.attributes['base'];
  let base = 10;
  if (baseAttr !== undefined) {
    const b = /^\d+$/.test(baseAttr.trim()) ? Number(baseAttr) : NaN;
    if (b >= 2 && b <= 36) base = b;
    else messages.push({ code: 'rp.entered-text-bad-base', params: { base: baseAttr } });
  }

  const notANumber = (): null => {
    messages.push({ code: 'rp.entered-text-not-a-number', params: { identifier: id, base } });
    return null;
  };
  let value: Value = null;
  if (empty) {
    value = null;
  } else if (decl.baseType === 'string') {
    value = single('string', text);
  } else if (decl.baseType === 'integer') {
    const n = readInteger(text.trim(), base);
    value = n === null ? notANumber() : single('integer', n);
  } else if (decl.baseType === 'float') {
    if (baseAttr !== undefined && base !== 10) {
      messages.push({ code: 'rp.entered-text-base-ignored', params: { identifier: id } });
    }
    const t = text.trim();
    if (t === 'INF' || t === '+INF') value = single('float', Infinity);
    else if (t === '-INF') value = single('float', -Infinity);
    else value = FLOAT.test(t) ? single('float', Number(t)) : notANumber();
  } else {
    messages.push({
      code: 'rp.entered-text-base-type',
      params: { identifier: id, baseType: decl.baseType },
    });
  }
  responses[id] = value;

  const stringId = interaction.attributes['string-identifier'];
  if (stringId !== undefined) {
    const sd = declarations.get(stringId);
    if (sd?.kind === 'response' && sd.baseType === 'string' && sd.cardinality === 'single') {
      responses[stringId] = empty ? null : single('string', text);
    } else {
      messages.push({
        code: 'rp.entered-text-string-identifier',
        params: { identifier: stringId },
      });
    }
  }
  return { responses, messages };
}
