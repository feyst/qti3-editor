/**
 * The parameters of a message in teacher words (walkthrough H4; woordenlijst rule 3): a message of
 * the model carries QTI names in its parameters (`qti-hotspot-interaction`, `RESPONSE`,
 * `match_correct`, `multiple`). Here they become the words of the word list; with Show QTI names
 * the QTI name follows in brackets, never instead of the plain word. Values the author chose
 * (own variable names, identifiers, file names) stay as they are.
 */
import { rp } from '@qti3-editor/qti-model';
import { editorT } from './editorTexts';
import { kindName } from './plainNames';
import { sentenceFor } from './sentences';

/**
 * Names the caller knows and the message does not: a teacher knows a section by its title, not by
 * its identifier (lead, H4 2026-12-19). Without it, the identifier stands in the sentence.
 */
export interface PlainNames {
  readonly sectionTitle?: (identifier: string) => string | undefined;
}

type Params = Readonly<
  Record<string, string | number | boolean | readonly string[] | null | undefined>
>;

/** Parameters that hold how many values a variable has, or what it holds. */
const TYPE_KEYS = new Set(['found', 'expected', 'cardinality', 'baseType', 'type']);
/** Parameters that hold the kind of a variable (`outcome`, `template`, ...). */
const KIND_KEYS = new Set(['kind', 'found', 'expected']);

const CARDINALITIES = new Set(['single', 'multiple', 'ordered', 'record']);
const BASE_TYPES = new Set([
  'identifier',
  'boolean',
  'integer',
  'float',
  'string',
  'point',
  'pair',
  'directedPair',
  'duration',
  'file',
  'uri',
  'intOrIdentifier',
]);
const VARIABLE_KINDS = new Set(['response', 'outcome', 'template', 'context']);
const SCORINGS = new Set(['match_correct', 'map_response', 'map_response_point']);

const known = (key: string): string | undefined => {
  const text = editorT(key);
  return text === key ? undefined : text;
};

/** An element name in words: a question type by its menu name, other parts by `plain.el.*`. */
function elementWord(name: string): string | undefined {
  const local = name.replace(/^qti-/, '');
  const ix = /^(.+)-interaction$/.exec(local);
  if (ix) return kindName(ix[1] ?? '');
  if (!name.startsWith('qti-')) return undefined;
  return known(`plain.el.${local}`) ?? local.replaceAll('-', ' ');
}

/** A variable name the editor manages, in words; `undefined` for a name the author chose. */
function variableWord(id: string, names: PlainNames): string | undefined {
  if (/^RESPONSE(?:_\w+)?$/.test(id) && !/_(RIGHT|WRONG|EMPTY)$/.test(id))
    return editorT('plain.name.answer');
  if (id === 'SCORE') return editorT('plain.name.score');
  if (id === 'MAXSCORE') return editorT('plain.name.maximum');
  if (id === 'PERCENT') return editorT('plain.name.percent');
  if (id === 'FEEDBACK') return editorT('plain.name.feedback');
  if (id === 'QTI_CONTEXT') return editorT('plain.name.context');
  const feedback = /_(RIGHT|WRONG|EMPTY)$/.exec(id);
  if (feedback) return editorT(`plain.feedback.${(feedback[1] ?? '').toLowerCase()}`);
  const section = /^SCORE_(.+)$/.exec(id);
  if (section) {
    const ident = section[1] ?? '';
    return editorT('plain.name.sectionScore', { section: names.sectionTitle?.(ident) || ident });
  }
  const category = /^CATEGORY_(.+)$/.exec(id);
  if (category) return editorT('plain.name.category', { category: category[1] ?? '' });
  return undefined;
}

/** A standard scoring (`match_correct` or its URI) in words. */
function scoringWord(value: string): string | undefined {
  const base = value.replace(/^.*\//, '').replace(/\.xml$/, '');
  return SCORINGS.has(base) ? editorT(`plain.scoring.${base}`) : undefined;
}

/**
 * "single float", "multiple/ordered any type", "any cardinality integer/float", as the rules of
 * formulas name what a variable holds or an input needs; `undefined` for any other text.
 */
function holdsWord(value: string): string | undefined {
  const match = /^(any cardinality|\?|[a-z/]+) (any type|\?|[A-Za-z/]+)$/.exec(value);
  if (!match) return undefined;
  const words = (part: string, set: ReadonlySet<string>, prefix: string): string | undefined => {
    if (part === '?' || part.startsWith('any ')) return '';
    const names = part.split('/');
    if (!names.every((n) => set.has(n))) return undefined;
    return names.map((n) => editorT(`${prefix}${n}`)).join(editorT('plain.or'));
  };
  const count = words(match[1] ?? '', CARDINALITIES, 'plain.card.');
  const type = words(match[2] ?? '', BASE_TYPES, 'plain.type.');
  if (count === undefined || type === undefined) return undefined;
  if (count && type) return editorT('plain.holds', { type, count });
  return count || type || undefined;
}

/** One parameter value in words, or `undefined` when it stays as it is. */
export function plainValue(key: string, value: string, names: PlainNames = {}): string | undefined {
  // "multiple or ordered": each value in words.
  const either = value.split(' or ');
  if (TYPE_KEYS.has(key) && either.length > 1) {
    const words = either.map((v) => plainValue(key, v, names));
    if (words.every((w) => w !== undefined)) return words.join(editorT('plain.or'));
  }
  // A section by its title (walkthrough QTI 2.x corpus, K1).
  if (key === 'section') {
    const title = names.sectionTitle?.(value);
    if (title && title !== value) return title;
  }
  if (TYPE_KEYS.has(key) && CARDINALITIES.has(value)) return editorT(`plain.card.${value}`);
  if (TYPE_KEYS.has(key) && BASE_TYPES.has(value)) return editorT(`plain.type.${value}`);
  const holds = TYPE_KEYS.has(key) ? holdsWord(value) : undefined;
  if (holds !== undefined) return holds;
  if (KIND_KEYS.has(key) && VARIABLE_KINDS.has(value)) return editorT(`plain.var.${value}`);
  return elementWord(value) ?? variableWord(value, names) ?? scoringWord(value);
}

/**
 * The parameters of a message in words. With `showQtiNames` each changed value keeps its QTI name
 * in brackets: "Click areas on a picture (qti-hotspot-interaction)".
 */
export function plainParams(
  params: Params,
  showQtiNames: boolean,
  names: PlainNames = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(params)) {
    const list: readonly string[] | undefined = Array.isArray(raw) ? raw : undefined;
    const value = list ? list.join(', ') : raw === null || raw === undefined ? '' : String(raw);
    const plain = list
      ? list.map((v) => plainValue(key, v, names) ?? v).join(', ')
      : plainValue(key, value, names);
    out[key] =
      plain === undefined || plain === value ? value : showQtiNames ? `${plain} (${value})` : plain;
  }
  return out;
}

/** A problem or fix of the model in words: the sentence for its values, in teacher words. */
export function messageText(
  key: string,
  params: Params,
  showQtiNames: boolean,
  names: PlainNames = {},
): string {
  const sentence = sentenceFor(key, params, showQtiNames, (k) => editorT(k));
  return editorT(sentence.key, {
    ...plainParams(params, showQtiNames, names),
    ...sentence.extra,
  });
}

/** A message with its rule code after it, only with Show QTI names (woordenlijst rule 3). */
export function withRuleCode(text: string, code: string, showQtiNames: boolean): string {
  return showQtiNames && code ? editorT('plain.ruleCode', { text, code }) : text;
}

/**
 * A message of the engine or the test session (`rp.*`) in words: its text from the model's table,
 * with the parameters in teacher words; with Show QTI names the code follows.
 */
export function modelMessageText(
  message: { code: string; params?: Params | undefined },
  showQtiNames: boolean,
  names: PlainNames = {},
): string {
  const text = rp.formatModelMessage({
    code: message.code,
    ...(message.params ? { params: plainParams(message.params, showQtiNames, names) } : {}),
  });
  return withRuleCode(text, message.code, showQtiNames);
}
