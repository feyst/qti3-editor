import { QTI_ASI_NAMESPACE, type XmlElement } from '@qti3-editor/qti-model';

/**
 * The markup of a PCI as an inert picture (overige.md section 2.6): elements and text only.
 * `script`, `style`, `iframe`, `object`, `embed`, `link`, `template` and every `on*`, `id`,
 * `style`, `src` and `href` attribute (and the other attributes that make the browser load
 * something) are left out; comments are dropped. The result is built node by node, never from a
 * string, and the container is `inert` and `aria-hidden`: nothing is loaded or run.
 */

const DROP_ELEMENTS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'link', 'template']);
const DROP_ATTRIBUTES = new Set([
  'id',
  'style',
  'src',
  'href',
  'srcset',
  'data',
  'action',
  'formaction',
  'poster',
  'xlink:href',
]);
const HTML = 'http://www.w3.org/1999/xhtml';

const droppedAttribute = (name: string): boolean =>
  /^on/i.test(name) || DROP_ATTRIBUTES.has(name.toLowerCase());

export function inertMarkup(markup: XmlElement | undefined): HTMLElement {
  const root = document.createElement('div');
  root.className = 'qe-pci-markup';
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('inert', '');
  if (!markup) return root;
  const walk = (node: XmlElement['children'][number], into: Node): void => {
    if (node.kind === 'text') {
      into.appendChild(document.createTextNode(node.value));
      return;
    }
    if (node.kind !== 'element' || DROP_ELEMENTS.has(node.name.toLowerCase())) return;
    // XHTML elements live in the QTI namespace in an item; they are shown as HTML.
    const ns =
      node.ns === QTI_ASI_NAMESPACE && !node.name.startsWith('qti-') ? HTML : (node.ns ?? HTML);
    const el = document.createElementNS(ns, node.name);
    for (const [k, v] of Object.entries(node.attributes)) {
      if (v === undefined || droppedAttribute(k)) continue;
      try {
        el.setAttribute(k, v);
      } catch {
        // A name the DOM does not accept is not shown.
      }
    }
    for (const child of node.children) walk(child, el);
    into.appendChild(el);
  };
  for (const child of markup.children) walk(child, root);
  return root;
}
