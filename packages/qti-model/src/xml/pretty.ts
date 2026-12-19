/**
 * The reading form of XML for the XML view and Edit XML (ADR 0059), and its inverse.
 *
 * `prettyXml` only adds whitespace where it carries no meaning: between the children of QTI
 * elements whose schema content is element-only, that hold no text and are not under
 * `xml:space="preserve"` (see `reindentable`). Mixed content, foreign elements and everything
 * below them stay exactly as they are. `unprettyXml` removes whitespace in exactly those places,
 * so `unprettyXml(parseXml(prettyXml(doc)))` means the same as `doc` and has no whitespace that
 * `prettyXml` added. `reconcile` then restores the original whitespace of what was not changed.
 */
import { XML_NAMESPACE, type XmlDocument, type XmlElement, type XmlNode } from './nodes';
import {
  fragmentLines,
  reindentable,
  serializeXml,
  serializeXmlNodes,
  type SerializeNodesOptions,
} from './serialize';

export interface PrettyOptions {
  /** Indent per level (default two spaces). */
  indent?: string;
  /** Extra elements with element-only content, as in `SerializeOptions.elementOnly`. */
  elementOnly?: (el: XmlElement) => boolean;
}

/** The document as the XML view shows it: indented, with the XML declaration. */
export function prettyXml(doc: XmlDocument, options: PrettyOptions = {}): string {
  return serializeXml(doc, {
    pretty: options.indent ?? true,
    ...(options.elementOnly ? { elementOnly: options.elementOnly } : {}),
  });
}

/**
 * Nodes as they stand in `parent` (Edit XML of selection), indented, without re-declaring the
 * namespaces in `scope` (from {@link inScopeNamespaces}).
 */
export function prettyXmlNodes(
  nodes: readonly XmlNode[],
  options: PrettyOptions & Pick<SerializeNodesOptions, 'scope' | 'parent'> = {},
): string {
  return serializeXmlNodes(nodes, {
    pretty: options.indent ?? true,
    ...(options.elementOnly ? { elementOnly: options.elementOnly } : {}),
    ...(options.scope ? { scope: options.scope } : {}),
    ...(options.parent ? { parent: options.parent } : {}),
  });
}

type Extra = ((el: XmlElement) => boolean) | undefined;

function unprettyElement(el: XmlElement, extra: Extra): XmlElement {
  // Mirrors the writer: below an element it does not re-indent, nothing was touched.
  if (!reindentable(el, extra)) return el;
  let changed = false;
  const children: XmlNode[] = [];
  for (const c of el.children) {
    if (c.kind === 'text') {
      changed = true;
      continue;
    }
    const n = c.kind === 'element' ? unprettyElement(c, extra) : c;
    if (n !== c) changed = true;
    children.push(n);
  }
  return changed ? { ...el, children } : el;
}

/** Removes the whitespace that `prettyXml` may have added. Returns `doc` itself if there is none. */
export function unprettyXml<D extends XmlDocument>(
  doc: D,
  options: Pick<PrettyOptions, 'elementOnly'> = {},
): D {
  const root = unprettyElement(doc.root, options.elementOnly);
  return root === doc.root ? doc : { ...doc, root };
}

/** Removes the whitespace that {@link prettyXmlNodes} may have added, for the same `parent`. */
export function unprettyXmlNodes(
  nodes: readonly XmlNode[],
  parent?: XmlElement,
  options: Pick<PrettyOptions, 'elementOnly'> = {},
): XmlNode[] {
  const lines = fragmentLines(nodes, parent, options.elementOnly);
  const out: XmlNode[] = [];
  for (const c of nodes) {
    if (lines && c.kind === 'text') continue;
    out.push(c.kind === 'element' ? unprettyElement(c, options.elementOnly) : c);
  }
  return out;
}

/**
 * The namespace declarations in scope where `node` stands in `root` (those of its ancestors, not
 * its own, as `serializeXml` writes them), by prefix; `''` is the default namespace. `undefined` when `node` is not in `root`.
 * `node` may be `root` itself (an empty scope).
 */
export function inScopeNamespaces(
  root: XmlElement,
  node: XmlNode,
): Map<string, string> | undefined {
  const base = new Map<string, string>([['xml', XML_NAMESPACE]]);
  if (node === root) return base;
  const path: XmlElement[] = [];
  const find = (el: XmlElement): boolean => {
    path.push(el);
    for (const c of el.children) {
      if (c === node) return true;
      if (c.kind === 'element' && find(c)) return true;
    }
    path.pop();
    return false;
  };
  if (!find(root)) return undefined;
  for (const el of path) {
    for (const [p, ns] of Object.entries(el.namespaces)) base.set(p, ns);
    // As the writer does: an element whose own namespace is not in scope gets it declared.
    const prefix = el.prefix ?? '';
    if (el.prefix !== 'xml' && (base.get(prefix) ?? '') !== (el.ns ?? '')) {
      base.set(prefix, el.ns ?? '');
    }
  }
  return base;
}
