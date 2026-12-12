import { pickCommon, readAttributes, writeAttributes } from '@qti3-editor/editor';
import { QTI_ASI_NAMESPACE, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';

/**
 * Item › Attributes (ADR 0056): the attributes of `qti-assessment-item` and `qti-item-body` that
 * General does not set, as elements for `XmlAttributes`, and how an edited element is written back.
 */

const element = (name: string, attributes: Record<string, string>): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes,
  children: [],
});

const defined = (attributes: Record<string, string | undefined>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(attributes).filter((e): e is [string, string] => e[1] !== undefined),
  );

/**
 * `qti-assessment-item` with its attributes (info§4.2). Title, label and language are set in
 * General (`ITEM_GENERAL`); the section shows the free `data-*` attributes.
 */
export const itemElement = (item: ItemDocument): XmlElement =>
  element('qti-assessment-item', defined(item.root.attributes));

/** What General sets already; Attributes does not offer it a second time. */
export const ITEM_GENERAL: ReadonlySet<string> = new Set(['label', 'xml:lang']);

/** The item with the `data-*` attributes of `next`; its other attributes stay. */
export function withItemData(item: ItemDocument, next: XmlElement): ItemDocument {
  const kept = Object.entries(item.root.attributes).filter(([n]) => !n.startsWith('data-'));
  const data = Object.entries(next.attributes).filter(([n]) => n.startsWith('data-'));
  return {
    ...item,
    root: { ...item.root, attributes: Object.fromEntries([...kept, ...data]) },
  };
}

/** `qti-item-body` as the page has it: the attributes of the document node (info§5.43). */
export const bodyElement = (docAttrs: Record<string, unknown>): XmlElement =>
  element('qti-item-body', writeAttributes(pickCommon(docAttrs)));

/** The attributes of the document node for an edited `qti-item-body`. */
export const bodyAttrs = (next: XmlElement): Record<string, unknown> => ({
  ...readAttributes(next).common,
});
