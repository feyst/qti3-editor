import type {
  QtiElementAttributes,
  QtiElementChildNames,
  QtiElementName,
  QtiForeignContentElementName,
  QtiRequiredAttributeNames,
} from './generated/schema';
import { QTI_ASI_NAMESPACE } from './namespaces';
import type {
  XmlComment,
  XmlDocument,
  XmlElement,
  XmlNode,
  XmlProcessingInstruction,
  XmlText,
} from './xml/nodes';

/** Attributes of QTI element `N`: the XSD-declared ones typed, plus `data-*`, ARIA and others. */
export type QtiAttributes<N extends string> = (N extends QtiElementName
  ? Partial<QtiElementAttributes[N]>
  : unknown) &
  Record<string, string | undefined>;

/**
 * An element in the QTI namespace. `N` is its local name; for the names the XSD knows the
 * attributes are typed (enumerations as literal unions, lexical values as strings so that the
 * source text survives a round-trip untouched). Attributes are `Partial` because a parsed document
 * can be invalid; use {@link createElement} to build elements with their required attributes.
 */
export interface QtiElement<N extends string = QtiElementName> extends XmlElement {
  ns: typeof QTI_ASI_NAMESPACE;
  name: N;
  attributes: QtiAttributes<N>;
}

declare const foreignBrand: unique symbol;

/**
 * An element from another namespace (MathML, SSML, XInclude, extensions), admitted by the content
 * model of some QTI elements. A type-level brand only: mark an element with {@link foreign} to
 * pass it to {@link createElement}; it does not exist at runtime.
 */
export type ForeignElement = XmlElement & { readonly [foreignBrand]: true };

/** Marks an element from another namespace as acceptable foreign content. */
export function foreign(el: XmlElement): ForeignElement {
  return el as ForeignElement;
}

/**
 * Any node that may appear in the content of QTI element `N`, as far as the XSD says: the QTI
 * child elements of its content model, text, comments and processing instructions, and (only
 * where the content model admits other namespaces) any element.
 */
export type QtiChild<N extends string> = N extends QtiElementName
  ? | QtiElement<QtiElementChildNames[N]>
    | (N extends QtiForeignContentElementName ? ForeignElement : never)
    | XmlText
    | XmlComment
    | XmlProcessingInstruction
  : XmlNode;

/** Attributes you must supply to create element `N`. */
export type RequiredAttributes<N extends string> = N extends QtiElementName
  ? { [K in QtiRequiredAttributeNames[N]]: string }
  : unknown;

export type ItemElement = QtiElement<'qti-assessment-item'>;
export type StimulusElement = QtiElement<'qti-assessment-stimulus'>;
export type ItemDocument = XmlDocument<ItemElement>;
export type StimulusDocument = XmlDocument<StimulusElement>;
export type TestElement = QtiElement<'qti-assessment-test'>;
export type TestDocument = XmlDocument<TestElement>;
export type TestPartElement = QtiElement<'qti-test-part'>;
export type SectionElement = QtiElement<'qti-assessment-section'>;
export type SectionDocument = XmlDocument<SectionElement>;
export type ItemRefElement = QtiElement<'qti-assessment-item-ref'>;
export type SectionRefElement = QtiElement<'qti-assessment-section-ref'>;

/** Narrowing guard: a node is an element. */
export function isElement(node: XmlNode): node is XmlElement {
  return node.kind === 'element';
}

/** Narrowing guard: a node is a QTI-namespace element, optionally of a given name. */
export function isQtiElement<N extends string>(node: XmlNode, name: N): node is QtiElement<N>;
export function isQtiElement(node: XmlNode): node is QtiElement<string>;
export function isQtiElement(node: XmlNode, name?: string): boolean {
  return (
    node.kind === 'element' &&
    node.ns === QTI_ASI_NAMESPACE &&
    (name === undefined || node.name === name)
  );
}

/** Child elements (all, or the QTI ones with the given local name), in document order. */
export function childElements<N extends string>(el: XmlElement, name: N): Array<QtiElement<N>>;
export function childElements(el: XmlElement): XmlElement[];
export function childElements(el: XmlElement, name?: string): XmlElement[] {
  return el.children.filter(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      (name === undefined || (c.ns === QTI_ASI_NAMESPACE && c.name === name)),
  );
}

export function firstChildElement<N extends string>(
  el: XmlElement,
  name: N,
): QtiElement<N> | undefined {
  return childElements(el, name)[0];
}

/** All descendant elements in document order, optionally only QTI elements with `name`. */
export function descendants<N extends string>(el: XmlElement, name: N): Array<QtiElement<N>>;
export function descendants(el: XmlElement): XmlElement[];
export function descendants(el: XmlElement, name?: string): XmlElement[] {
  const found: XmlElement[] = [];
  const visit = (e: XmlElement): void => {
    for (const c of e.children) {
      if (c.kind !== 'element') continue;
      if (name === undefined || (c.ns === QTI_ASI_NAMESPACE && c.name === name)) found.push(c);
      visit(c);
    }
  };
  visit(el);
  return found;
}

/** Concatenated text of the element and everything below it. */
export function textContent(node: XmlNode): string {
  if (node.kind === 'text') return node.value;
  if (node.kind !== 'element') return '';
  return node.children.map(textContent).join('');
}

// ---- attribute access: lexical value in the tree, typed access on demand --------------------

/** Raw (lexical) attribute value. */
export function getAttribute(el: XmlElement, name: string): string | undefined {
  return Object.hasOwn(el.attributes, name) ? el.attributes[name] : undefined;
}

export function setAttribute(el: XmlElement, name: string, value: string | undefined): void {
  if (value === undefined) Reflect.deleteProperty(el.attributes, name);
  else el.attributes[name] = value;
}

/**
 * The lexical forms of xs:boolean: `true`/`1` and `false`/`0`, with whitespace collapsed; anything
 * else (or absent) is `undefined`. Every boolean attribute of QTI is read with this.
 */
export function parseXsBoolean(value: string | null | undefined): boolean | undefined {
  const v = value?.trim();
  return v === 'true' || v === '1' ? true : v === 'false' || v === '0' ? false : undefined;
}

export function getBooleanAttribute(el: XmlElement, name: string): boolean | undefined {
  return parseXsBoolean(getAttribute(el, name));
}

/** Numeric attribute; `undefined` when absent or not a number. */
export function getNumberAttribute(el: XmlElement, name: string): number | undefined {
  const v = getAttribute(el, name)?.trim();
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** Whitespace-separated list attribute (`class`, `data-*` identifier lists, ...). */
export function getListAttribute(el: XmlElement, name: string): string[] {
  const v = getAttribute(el, name);
  return v === undefined ? [] : v.split(/\s+/).filter(Boolean);
}
