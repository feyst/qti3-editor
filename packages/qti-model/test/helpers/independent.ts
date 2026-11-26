import { DOMParser } from '@xmldom/xmldom';

/** The few DOM members used here (the package compiles without the DOM lib). */
interface DomNode {
  nodeType: number;
  nodeValue: string | null;
  firstChild: DomNode | null;
  nextSibling: DomNode | null;
}
interface DomAttr {
  name: string;
  value: string;
  localName: string;
  namespaceURI: string | null;
}
interface DomElement extends DomNode {
  localName: string;
  namespaceURI: string | null;
  attributes: { length: number; item(i: number): DomAttr | null };
}
interface DomPI extends DomNode {
  target: string;
  data: string;
}

/**
 * Canonical form computed from an independent parser (xmldom) in the same format as the model's
 * `canonicalForm`, so a bug in the model's parser cannot hide by being present on both sides.
 */
export function independentCanonical(xml: string): string {
  const errors: string[] = [];
  const doc = new DOMParser({
    onError: (level, msg) => {
      if (level !== 'warning') errors.push(msg);
    },
  }).parseFromString(xml, 'text/xml') as unknown as DomNode;
  if (errors.length) throw new Error(`xmldom: ${errors.join('; ')}`);
  const out: string[] = [];
  const clark = (ns: string | null, local: string): string => (ns ? `{${ns}}${local}` : local);

  const visit = (node: DomNode, depth: number): void => {
    const pad = '  '.repeat(depth);
    if (node.nodeType === 1) {
      const el = node as DomElement;
      const attrs: string[] = [];
      for (let i = 0; i < el.attributes.length; i++) {
        const a = el.attributes.item(i);
        if (!a) continue;
        if (a.name === 'xmlns' || a.name.startsWith('xmlns:')) continue;
        attrs.push(`${clark(a.namespaceURI, a.localName)}=${JSON.stringify(a.value)}`);
      }
      attrs.sort();
      out.push(
        `${pad}<${clark(el.namespaceURI, el.localName)}${attrs.length ? ' ' + attrs.join(' ') : ''}>`,
      );
      let text = '';
      const flush = (): void => {
        if (text !== '') out.push(`${pad}  text ${JSON.stringify(text)}`);
        text = '';
      };
      for (let c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3 || c.nodeType === 4) text += c.nodeValue ?? '';
        else {
          flush();
          visit(c, depth + 1);
        }
      }
      flush();
    } else if (node.nodeType === 8) out.push(`${pad}comment ${JSON.stringify(node.nodeValue)}`);
    else if (node.nodeType === 7) {
      const pi = node as DomPI;
      out.push(`${pad}pi ${pi.target} ${JSON.stringify(pi.data.replace(/^[ \t\n]+/, ''))}`);
    }
  };
  for (let c = doc.firstChild; c; c = c.nextSibling) {
    // The XML declaration is not part of the canonical form.
    if (c.nodeType === 7 && (c as DomPI).target === 'xml') continue;
    visit(c, 0);
  }
  return out.join('\n');
}
