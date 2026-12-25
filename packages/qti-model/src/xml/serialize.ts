import { QtiSerializeError } from '../errors';
import { hasElementOnlyContent } from '../schema-info';
import { XML_NAMESPACE, type XmlDocument, type XmlElement, type XmlNode } from './nodes';

export interface SerializeOptions {
  /**
   * `false` (default): write the tree exactly as it is, whitespace included (lossless).
   * `true` or a string: re-indent element-only content (QTI elements whose schema content is not
   * mixed and that hold no text) with that indent (default two spaces). Mixed content, foreign
   * elements and everything below them are written untouched.
   */
  pretty?: boolean | string;
  /**
   * Extra elements whose content is element-only, so `pretty` may re-indent them (QTI elements
   * are known from the schema; this is for the vocabularies around them, such as the manifest).
   */
  elementOnly?: (el: XmlElement) => boolean;
  /** Write the `<?xml ...?>` declaration (default `true`). Always UTF-8. */
  declaration?: boolean;
}

/**
 * Canonical serialisation: namespace declarations first (default namespace, then by prefix),
 * attributes sorted by qualified name, empty elements as `<x/>`, `\n` line ends, UTF-8
 * declaration. Two documents that differ only in attribute order, quoting, CDATA/entity usage
 * or declaration details therefore serialise to the same text.
 */
export function serializeXml(doc: XmlDocument, options: SerializeOptions = {}): string {
  const indent =
    options.pretty === true ? '  ' : options.pretty === false ? null : (options.pretty ?? null);
  const out: string[] = [];
  if (options.declaration !== false) {
    const d = doc.declaration;
    out.push(
      `<?xml version="${d?.version ?? '1.0'}" encoding="UTF-8"${d?.standalone ? ` standalone="${d.standalone}"` : ''}?>\n`,
    );
  }
  for (const p of doc.prologue) {
    if (p.kind === 'doctype') out.push(`<!DOCTYPE ${p.value}>\n`);
    else out.push(`${writeMisc(p)}\n`);
  }
  const scope = new Map<string, string>([['xml', XML_NAMESPACE]]);
  writeElement(doc.root, scope, out, indent, 0, indent !== null, options.elementOnly);
  out.push('\n');
  for (const p of doc.epilogue) out.push(`${writeMisc(p)}\n`);
  return out.join('');
}

function writeMisc(n: XmlNode): string {
  if (n.kind === 'comment') {
    if (n.value.includes('--') || n.value.endsWith('-'))
      throw new QtiSerializeError('xml.bad-comment');
    return `<!--${n.value}-->`;
  }
  if (n.kind === 'pi') {
    if (n.data.includes('?>') || n.target.toLowerCase() === 'xml') {
      throw new QtiSerializeError('xml.bad-processing-instruction', { target: n.target });
    }
    return n.data ? `<?${n.target} ${n.data}?>` : `<?${n.target}?>`;
  }
  throw new QtiSerializeError('xml.unexpected-node');
}

export function escapeText(s: string): string {
  return s.replace(/[&<>\r]/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&#13;',
  );
}

export function escapeAttribute(s: string): string {
  return s.replace(/[&<"\t\n\r]/g, (c) =>
    c === '&'
      ? '&amp;'
      : c === '<'
        ? '&lt;'
        : c === '"'
          ? '&quot;'
          : `&#${String(c.charCodeAt(0))};`,
  );
}

const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function writeElement(
  el: XmlElement,
  parentScope: ReadonlyMap<string, string>,
  out: string[],
  indent: string | null,
  depth: number,
  pretty: boolean,
  extra?: (el: XmlElement) => boolean,
): void {
  const qname = el.prefix ? `${el.prefix}:${el.name}` : el.name;
  let scope = parentScope;
  const decls = { ...el.namespaces };
  const need = (prefix: string, ns: string | null): void => {
    const wanted = ns ?? '';
    const have = prefix in decls ? decls[prefix] : parentScope.get(prefix);
    if ((have ?? '') !== wanted) decls[prefix] = wanted;
  };
  if (el.prefix !== 'xml') need(el.prefix ?? '', el.ns);
  if (Object.keys(decls).length) {
    scope = new Map(parentScope);
    for (const [p, ns] of Object.entries(decls)) (scope as Map<string, string>).set(p, ns);
  }

  out.push(`<${qname}`);
  for (const p of Object.keys(decls).sort(byCodePoint)) {
    // The default namespace sorts first ('' < any prefix).
    out.push(` ${p ? `xmlns:${p}` : 'xmlns'}="${escapeAttribute(decls[p] ?? '')}"`);
  }
  for (const name of Object.keys(el.attributes).sort(byCodePoint)) {
    const value = el.attributes[name];
    if (value !== undefined) out.push(` ${name}="${escapeAttribute(value)}"`);
  }
  if (el.children.length === 0) {
    out.push('/>');
    return;
  }
  out.push('>');
  const reindent = pretty && indent !== null && reindentable(el, extra);
  if (reindent) {
    for (const c of el.children) {
      if (c.kind === 'text') continue;
      out.push(`\n${indent.repeat(depth + 1)}`);
      writeChild(c, scope, out, indent, depth + 1, true, extra);
    }
    out.push(`\n${indent.repeat(depth)}`);
  } else {
    for (const c of el.children) writeChild(c, scope, out, indent, depth + 1, false, extra);
  }
  out.push(`</${qname}>`);
}

/**
 * Whether `pretty` re-indents the children of `el`: its content is element-only (so whitespace
 * there carries no meaning), it holds no text, and it does not ask for its whitespace to be kept
 * with `xml:space="preserve"` (XML 1.0, 2.10). `unprettyXml` undoes exactly this.
 */
export function reindentable(el: XmlElement, extra?: (el: XmlElement) => boolean): boolean {
  return (
    (hasElementOnlyContent(el) || extra?.(el) === true) &&
    el.attributes['xml:space'] !== 'preserve' &&
    el.children.every((c) => c.kind !== 'text' || c.value.trim() === '')
  );
}

export interface SerializeNodesOptions extends Pick<SerializeOptions, 'pretty' | 'elementOnly'> {
  /** The namespace declarations in scope where the nodes stand; they are not declared again. */
  scope?: ReadonlyMap<string, string>;
  /** The element the nodes stand in; with `pretty`, its kind of content decides the layout. */
  parent?: XmlElement;
}

/**
 * Writes nodes as they stand inside a document, for showing and editing the XML of one element
 * (ADR 0059). Namespaces already declared in `scope` are not declared again, so the text parses
 * back with `parseXmlFragment` and the same scope.
 */
export function serializeXmlNodes(
  nodes: readonly XmlNode[],
  options: SerializeNodesOptions = {},
): string {
  const indent =
    options.pretty === true ? '  ' : options.pretty === false ? null : (options.pretty ?? null);
  const scope = new Map<string, string>([['xml', XML_NAMESPACE], ...(options.scope ?? [])]);
  const out: string[] = [];
  const parent = options.parent;
  const lines = indent !== null && fragmentLines(nodes, parent, options.elementOnly);
  let first = true;
  for (const c of nodes) {
    if (lines && c.kind === 'text') continue;
    if (lines && !first) out.push('\n');
    first = false;
    writeChild(c, scope, out, indent, 0, indent !== null, options.elementOnly);
  }
  return out.join('');
}

/**
 * Whether the nodes of a fragment go one per line: they hold no text but whitespace, and the
 * element they stand in (if known) would be re-indented by `pretty`.
 */
export function fragmentLines(
  nodes: readonly XmlNode[],
  parent: XmlElement | undefined,
  extra?: (el: XmlElement) => boolean,
): boolean {
  if (parent) return reindentable({ ...parent, children: [...nodes] }, extra);
  return nodes.every((c) => c.kind !== 'text' || c.value.trim() === '');
}

function writeChild(
  c: XmlNode,
  scope: ReadonlyMap<string, string>,
  out: string[],
  indent: string | null,
  depth: number,
  pretty: boolean,
  extra?: (el: XmlElement) => boolean,
): void {
  switch (c.kind) {
    case 'element':
      writeElement(c, scope, out, indent, depth, pretty, extra);
      break;
    case 'text':
      // A CDATA section cannot write a carriage return: it reads back as a line feed (XML 1.0, 2.11).
      if (c.cdata && !/]]>|\r/.test(c.value)) out.push(`<![CDATA[${c.value}]]>`);
      else out.push(escapeText(c.value));
      break;
    default:
      out.push(writeMisc(c));
  }
}
