import type { XmlElement } from '@qti3-editor/qti-model';
import { elementsOf } from './xmlUtil';

/**
 * What the scoring view sets on a response declaration besides its key (scoring.md sections 3 and
 * 4): the meaning of its correct answer and of its pre-filled answer (info§5.35.1, §5.41.1
 * `interpretation`), and the totals of its mapping (info§5.88.1–3 `lower-bound`, `upper-bound`,
 * `default-value`; info§5.5.1–3 for an area mapping). The key itself belongs to the question (ADR 0023)
 * and is never changed here. Each function changes the element in `root` in place (call it on a
 * copy, as `withRoot` gives).
 */

const named = (el: XmlElement, name: string): XmlElement | undefined =>
  elementsOf(el).find((c) => c.name === name);
const responseOf = (root: XmlElement, id: string): XmlElement | undefined =>
  elementsOf(root).find(
    (d) => d.name === 'qti-response-declaration' && d.attributes['identifier'] === id,
  );

export type ValuesHolder = 'qti-correct-response' | 'qti-default-value';

/** `interpretation` of the correct answer or of the pre-filled answer; null without that element. */
export function interpretationOf(
  root: XmlElement,
  id: string,
  holder: ValuesHolder,
): string | null {
  const decl = responseOf(root, id);
  const el = decl ? named(decl, holder) : undefined;
  return el ? (el.attributes['interpretation'] ?? '') : null;
}

/** Sets (or, for '', removes) `interpretation`; false when the response has no such element. */
export function setInterpretation(
  root: XmlElement,
  id: string,
  holder: ValuesHolder,
  text: string,
): boolean {
  const decl = responseOf(root, id);
  const el = decl ? named(decl, holder) : undefined;
  if (!el) return false;
  const value = text.trim();
  if (value === '') delete el.attributes['interpretation'];
  else el.attributes['interpretation'] = value;
  return true;
}

const mappingOf = (decl: XmlElement): XmlElement | undefined =>
  elementsOf(decl).find((c) => c.name === 'qti-mapping' || c.name === 'qti-area-mapping');

export type MappingKind = 'qti-mapping' | 'qti-area-mapping';
export type MappingAttr = 'default-value' | 'lower-bound' | 'upper-bound';

export interface MappingTotals {
  kind: MappingKind;
  defaultValue: string;
  lowerBound: string;
  upperBound: string;
  /** Bounds are offered for lists and areas (scoring.md section 3), and whenever one is set. */
  boundsOffered: boolean;
}

/** The totals of the mapping of response `id`; null when it has none. */
export function mappingTotals(root: XmlElement, id: string): MappingTotals | null {
  const decl = responseOf(root, id);
  if (!decl) return null;
  const map = mappingOf(decl);
  if (!map) return null;
  const at = map.attributes;
  const kind = map.name as MappingKind;
  const card = decl.attributes['cardinality'];
  return {
    kind,
    defaultValue: at['default-value'] ?? '',
    lowerBound: at['lower-bound'] ?? '',
    upperBound: at['upper-bound'] ?? '',
    boundsOffered:
      kind === 'qti-area-mapping' ||
      card === 'multiple' ||
      card === 'ordered' ||
      at['lower-bound'] !== undefined ||
      at['upper-bound'] !== undefined,
  };
}

/**
 * Sets one total of the mapping (a float, info§5.88); '' removes the attribute (`default-value`
 * then is 0, its default). False when there is no mapping or the value is not a number.
 */
export function setMappingTotal(
  root: XmlElement,
  id: string,
  attr: MappingAttr,
  value: string,
): boolean {
  const decl = responseOf(root, id);
  const map = decl ? mappingOf(decl) : undefined;
  if (!map) return false;
  const v = value.trim();
  if (v !== '' && !isFloat(v)) return false;
  const rest = Object.fromEntries(Object.entries(map.attributes).filter(([k]) => k !== attr));
  map.attributes = v === '' ? rest : { ...rest, [attr]: v };
  return true;
}

/** A float as the XSD reads it (xs:double without INF/NaN). */
export const isFloat = (v: string): boolean =>
  /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(v.trim());
