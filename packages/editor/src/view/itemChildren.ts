import { insertInOrder, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';

/**
 * Puts `el` among the children of a `qti-assessment-item` at its place in the XSD order (the
 * model's `insertInOrder`, one source for every element). `children` is changed in place. The
 * editor holds the children of an item as a list while it edits, hence this thin wrapper.
 */
export function insertInItemOrder(children: XmlNode[], el: XmlElement): void {
  const parent: XmlElement = {
    kind: 'element',
    name: 'qti-assessment-item',
    prefix: null,
    ns: null,
    namespaces: {},
    attributes: {},
    children,
  };
  insertInOrder(parent, el);
}
