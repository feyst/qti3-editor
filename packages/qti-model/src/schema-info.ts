import { COMPLEX_TYPES, ELEMENTS, type ComplexTypeInfo } from './generated/schema';
import { QTI_ASI_NAMESPACE } from './namespaces';
import type { XmlElement } from './xml/nodes';

const elements: Readonly<Record<string, { types: readonly string[]; simple?: true } | undefined>> =
  ELEMENTS;

/** The XSD complex type and its ancestors, nearest first. */
export function typeChain(typeName: string): ComplexTypeInfo[] {
  const chain: ComplexTypeInfo[] = [];
  for (let cur: string | undefined = typeName; cur;) {
    const t: ComplexTypeInfo | undefined = COMPLEX_TYPES[cur];
    if (!t) break;
    chain.push(t);
    cur = t.base;
  }
  return chain;
}

/** Whether the schema allows text between the children of `el` (so whitespace is significant). */
export function hasElementOnlyContent(el: XmlElement): boolean {
  if (el.ns !== QTI_ASI_NAMESPACE) return false;
  const info = elements[el.name];
  if (!info || info.simple || info.types.length === 0) return false;
  return info.types.every((t) => typeChain(t).every((c) => !c.mixed && !c.text));
}
