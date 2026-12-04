import { QTI_ASI_NAMESPACE, text, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';

/** A QTI-namespace element in plain tree form (`name` with the `qti-` prefix). */
export function qel(
  name: string,
  attributes: Record<string, string | undefined> = {},
  children: readonly XmlNode[] = [],
): XmlElement {
  const attrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(attributes)) if (v !== undefined) attrs[k] = v;
  return {
    kind: 'element',
    name,
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes: attrs,
    children: [...children],
  };
}

export const textNode = (value: string): XmlNode => text(value);

/** Element children, in document order. */
export const elementsOf = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

/** Qualified name as the validation layer writes it in paths (`xi:include`). */
export const qualifiedName = (el: XmlElement): string =>
  el.prefix ? `${el.prefix}:${el.name}` : el.name;

/** The attributes that are set, as a plain record (insertion order kept). */
export function definedAttributes(el: XmlElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(el.attributes)) if (v !== undefined) out[k] = v;
  return out;
}

export const cloneNode = <T extends XmlNode>(n: T): T => structuredClone(n);

/** Number as the editor writes it: `1`, `0.5`, `0.333334` (no `.0`, ADR 0034). */
export const fmtNum = (x: number): string =>
  Number.isInteger(x) ? String(x) : String(+x.toFixed(6));
