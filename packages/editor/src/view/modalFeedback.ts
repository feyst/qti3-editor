import {
  createElement,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { qel } from '../scoring/xmlUtil';

/**
 * The pop-up after submitting (ADR 0042, addition of 2026-12-11): `qti-modal-feedback`, a child of
 * the item that the page does not show. The editor changes the list here; the caller writes the
 * item (`writeItem`), which gives the marks their rule and declaration (ADR 0029 section 2b).
 */

const MODAL = 'qti-modal-feedback';
const isModal = (n: XmlNode): n is XmlElement => n.kind === 'element' && n.name === MODAL;
const isEl = (n: XmlNode, name: string): n is XmlElement => n.kind === 'element' && n.name === name;
/** The pop-ups of the item, in order. */
export const modalFeedbacks = (root: XmlElement): XmlElement[] => root.children.filter(isModal);

/** The pop-up with this content; the other children (stylesheet, catalog) stay where they are. */
export function withModalBody(modal: XmlElement, nodes: readonly XmlNode[]): XmlElement {
  const at = modal.children.findIndex((c) => isEl(c, 'qti-content-body'));
  if (at >= 0) {
    const old = modal.children[at] as XmlElement;
    return {
      ...modal,
      children: modal.children.map((c, i) => (i === at ? { ...old, children: [...nodes] } : c)),
    };
  }
  const catalog = modal.children.findIndex((c) => isEl(c, 'qti-catalog-info'));
  const children = [...modal.children];
  const body = qel('qti-content-body', {}, [...nodes]);
  children.splice(catalog >= 0 ? catalog : children.length, 0, body);
  return { ...modal, children };
}

const withRoot = (item: ItemDocument, children: XmlNode[]): ItemDocument => ({
  ...item,
  root: { ...item.root, children },
});

/** A new empty pop-up for `mark`, last in the item (the XSD puts the pop-ups after everything). */
export function addModalFeedback(
  item: ItemDocument,
  spec: { outcome: string; identifier: string },
): ItemDocument {
  const modal = createElement(
    MODAL,
    {
      'outcome-identifier': spec.outcome,
      identifier: spec.identifier,
      'show-hide': 'show',
    },
    [createElement('qti-content-body', {}, [createElement('p', {}, [])])],
  );
  return withRoot(item, [...item.root.children, modal]);
}

/** Changes the pop-up at `index` (counted among the pop-ups). */
export function changeModal(
  item: ItemDocument,
  index: number,
  change: (modal: XmlElement) => XmlElement,
): ItemDocument {
  let n = 0;
  return withRoot(
    item,
    item.root.children.map((c) => (isModal(c) ? (n++ === index ? change(c) : c) : c)),
  );
}

/** Sets or removes an attribute of a pop-up (an empty value removes an optional one). */
export function modalAttr(modal: XmlElement, name: string, value: string): XmlElement {
  const attributes = { ...modal.attributes };
  if (value === '' && name === 'title') Reflect.deleteProperty(attributes, name);
  else attributes[name] = value;
  return { ...modal, attributes };
}

/** The item without the pop-up at `index`. */
export function removeModal(item: ItemDocument, index: number): ItemDocument {
  let n = 0;
  return withRoot(
    item,
    item.root.children.filter((c) => !(isModal(c) && n++ === index)),
  );
}
