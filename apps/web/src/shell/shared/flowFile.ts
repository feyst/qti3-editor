import { flowItem, initialDoc, sharedText } from '@qti3-editor/editor';
import {
  cp,
  getAttribute,
  isElement,
  parseXml,
  QTI_ASI_NAMESPACE,
  serializeXml,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';

/**
 * A file of the package that has a page of its own: a shared text (info§4.3, its
 * `qti-stimulus-body`) or a file included with `xi:include` (info§2.12, impl§9.4.1: one element,
 * ADR 0019 point 3).
 */
export interface FlowFile {
  readonly kind: 'stimulus' | 'fragment';
  readonly title: string;
  readonly lang: string;
  /** What the page edits. */
  readonly nodes: XmlNode[];
}

const childElement = (el: XmlElement, name: string): XmlElement | undefined =>
  el.children.find((c): c is XmlElement => isElement(c) && c.name === name);

/** A `div` is the frame of an included file: its children are what the author writes. */
const framed = (root: XmlElement): boolean => root.name === 'div';

export function flowFileOf(pkg: cp.QtiPackage, path: string): FlowFile | null {
  const bytes = pkg.files.get(path);
  if (!bytes) return null;
  let root: XmlElement;
  try {
    root = parseXml(cp.bytesToText(bytes)).root;
  } catch {
    return null;
  }
  const lang = getAttribute(root, 'xml:lang') ?? '';
  const name = path.split('/').pop() ?? path;
  if (root.name === 'qti-assessment-stimulus')
    return {
      kind: 'stimulus',
      title: getAttribute(root, 'title') ?? path,
      lang,
      nodes: [...(childElement(root, 'qti-stimulus-body')?.children ?? [])],
    };
  return {
    kind: 'fragment',
    title: name,
    lang,
    nodes: framed(root) ? [...root.children] : [root],
  };
}

const blank = (n: XmlNode): boolean => n.kind === 'text' && n.value.trim() === '';

/** The root of an included file that holds `nodes`: one element, in the namespace it had. */
function fragmentRoot(old: XmlElement, nodes: readonly XmlNode[]): XmlElement {
  if (framed(old)) return { ...old, children: [...nodes] };
  const content = nodes.filter((n) => !blank(n));
  const [only] = content;
  if (content.length === 1 && only?.kind === 'element') {
    const declarations = Object.fromEntries(
      Object.entries(old.attributes).filter(([name]) => name.startsWith('xsi:')),
    );
    return {
      ...only,
      ns: old.ns,
      namespaces: old.namespaces,
      attributes: { ...declarations, ...only.attributes },
    };
  }
  // More than one block: a `div` around them keeps it one element.
  return {
    kind: 'element',
    name: 'div',
    prefix: null,
    ns: old.ns ?? QTI_ASI_NAMESPACE,
    namespaces: old.namespaces,
    attributes: {},
    children: [...content],
  } as unknown as XmlElement;
}

/** Writes what the page holds back into the file; false when nothing changed. */
export function writeFlowFile(
  pkg: cp.QtiPackage,
  path: string,
  nodes: readonly XmlNode[],
): boolean {
  const bytes = pkg.files.get(path);
  if (!bytes) return false;
  const doc = parseXml(cp.bytesToText(bytes));
  if (doc.root.name === 'qti-assessment-stimulus')
    return sharedText.setSharedTextBody(pkg, path, nodes);
  const next = serializeXml({ ...doc, root: fragmentRoot(doc.root, nodes) });
  if (next === serializeXml(doc)) return false;
  pkg.files.set(path, cp.textToBytes(next));
  return true;
}

/** The page of a flow file as it is made from these nodes. */
export function flowPageDoc(nodes: readonly XmlNode[], lang: string) {
  const item = flowItem(nodes, lang || 'en');
  return { item, doc: initialDoc(item) };
}
