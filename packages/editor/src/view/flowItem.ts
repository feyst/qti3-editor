import {
  createItem,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { qel } from '../scoring/xmlUtil';

/**
 * The page edits an item body. For flow content (the text of instructions, test feedback or a
 * shared text) the list of flow nodes is the body of a pseudo item: `flowItem` wraps them, and
 * `flowNodes` takes them out again. Nothing of the pseudo item is ever written anywhere.
 */
export function flowItem(nodes: readonly XmlNode[], lang = 'en'): ItemDocument {
  const item = createItem({ identifier: 'flow', title: 'flow', lang });
  return { ...item, root: { ...item.root, children: [qel('qti-item-body', {}, [...nodes])] } };
}

/** The flow nodes of a pseudo item: the children of its `qti-item-body`. */
export function flowNodes(item: ItemDocument): XmlNode[] {
  const body = item.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
  );
  return body ? [...body.children] : [];
}
