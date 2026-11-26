import {
  rp,
  type ItemDocument,
  type ModelMessage,
  type XmlElement,
} from '@qti3-editor/qti-model';

/**
 * The one score function of the editor: Try it (per object) and the preview of the whole item both
 * call it. It runs the response processing of the item with the RP engine of qti-model, so
 * templates (match_correct, map_response, ...), mappings (also imported mapped values and bounds),
 * own rules and outcomes all count, exactly as in delivery.
 */

export interface ItemScore {
  score: number;
  max: number;
  /** Final value of every outcome in its lexical form (a list is space separated). */
  outcomes: Record<string, string>;
  /** Codes of what went wrong or is missing, e.g. `no-response-processing` (never sentences). */
  messages: string[];
}

const elementsOf = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);

/** The value a candidate's lexical answers make for a response declaration (`null`: nothing given). */
function valueOf(decl: XmlElement, lexical: readonly string[], messages: string[]): rp.Value {
  const baseText = decl.attributes['base-type'];
  const cardinality = decl.attributes['cardinality'];
  const base = rp.BASE_TYPES.find((b) => b === baseText);
  if (!base || cardinality === 'record') return null;
  const given = lexical.filter((v) => v !== '');
  if (given.length === 0) return null;
  try {
    const scalars = given.map((v) => rp.parseScalar(base, v));
    if (cardinality === 'multiple' || cardinality === 'ordered')
      return rp.container(cardinality, base, scalars);
    const first = scalars[0];
    return first === undefined ? null : rp.single(base, first);
  } catch {
    // An answer that is not a value of its type (letters in a number box) counts as nothing.
    messages.push('invalid-answer');
    return null;
  }
}

const number = (v: rp.Value): number | null => {
  const s = rp.scalars(v)[0];
  return typeof s === 'number' ? s : null;
};

/** The highest score the responses can give, when the item does not declare MAXSCORE. */
function derivedMax(item: XmlElement): number {
  let max = 0;
  for (const decl of elementsOf(item, 'qti-response-declaration')) {
    const mapping = elementsOf(decl, 'qti-mapping')[0];
    if (!mapping) {
      max += 1;
      continue;
    }
    const upper = mapping.attributes['upper-bound'];
    if (upper !== undefined && Number.isFinite(Number(upper))) {
      max += Number(upper);
      continue;
    }
    const sum = elementsOf(mapping, 'qti-map-entry')
      .map((e) => Number(e.attributes['mapped-value'] ?? '0'))
      .filter((v) => v > 0)
      .reduce((a, b) => a + b, 0);
    max += sum > 0 ? sum : 1;
  }
  return max > 0 ? max : 1;
}

const lexical = (v: rp.Value): string => {
  if (v === null) return '';
  if (v.cardinality === 'record') return '';
  const base = v.baseType;
  return rp
    .scalars(v)
    .map((s) => rp.formatScalar(base, s))
    .join(' ');
};

export function scoreItem(
  item: ItemDocument,
  given: Readonly<Record<string, readonly string[]>>,
): ItemScore {
  const root = item.root;
  const messages: string[] = [];
  const outcomes: Record<string, string> = {};
  const responses: Record<string, rp.Value> = {};
  for (const decl of elementsOf(root, 'qti-response-declaration')) {
    const id = decl.attributes['identifier'];
    if (id !== undefined) responses[id] = valueOf(decl, given[id] ?? [], messages);
  }
  const hasProcessing = elementsOf(root, 'qti-response-processing').length > 0;
  if (!hasProcessing) {
    messages.push('no-response-processing');
    return { score: 0, max: derivedMax(root), outcomes, messages };
  }
  let result: rp.ProcessingResult;
  try {
    result = rp.runResponseProcessing(root, { responses });
  } catch (error) {
    messages.push(error instanceof Error ? error.message : 'processing-failed');
    return { score: 0, max: derivedMax(root), outcomes, messages };
  }
  for (const [id, value] of Object.entries(result.outcomes)) outcomes[id] = lexical(value);
  messages.push(...result.messages.map((m: ModelMessage) => m.code));
  const score = number(result.outcomes['SCORE'] ?? null) ?? 0;
  const declared = number(result.outcomes['MAXSCORE'] ?? null);
  return { score, max: declared ?? derivedMax(root), outcomes, messages };
}
