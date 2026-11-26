import { hasElementOnlyContent } from '../schema-info';
import { XML_NAMESPACE, type XmlDocument, type XmlElement, type XmlNode } from './nodes';

export interface CanonicalOptions {
  /**
   * Drop whitespace-only text between the children of QTI elements whose schema content is not
   * mixed (it carries no meaning there). Needed to compare pretty-printed output with the
   * original; off by default so that a lossless round-trip is compared exactly.
   */
  ignoreInsignificantWhitespace?: boolean;
}

/**
 * Semantic fingerprint of a document, for comparing two documents that must mean the same:
 * element and attribute names are resolved to `{namespace}local` (prefixes and namespace
 * declarations drop out), attributes are sorted, adjacent text is merged, CDATA and character
 * references are plain text, the XML declaration is ignored. Comments, processing instructions
 * and text (whitespace included) are significant.
 */
export function canonicalForm(doc: XmlDocument, options: CanonicalOptions = {}): string {
  const out: string[] = [];
  for (const p of doc.prologue) out.push(p.kind === 'doctype' ? `doctype ${p.value}` : misc(p));
  element(doc.root, options, out, 0);
  for (const p of doc.epilogue) out.push(misc(p));
  return out.join('\n');
}

function misc(n: XmlNode): string {
  if (n.kind === 'comment') return `comment ${JSON.stringify(n.value)}`;
  if (n.kind === 'pi') return `pi ${n.target} ${JSON.stringify(n.data)}`;
  return '';
}

const clark = (ns: string | null, local: string): string => (ns ? `{${ns}}${local}` : local);

/** Namespace of an attribute's prefix, looked up through the declarations in scope. */
function attributeName(qname: string, scope: ReadonlyMap<string, string>): string {
  const colon = qname.indexOf(':');
  if (colon < 0) return qname;
  const prefix = qname.slice(0, colon);
  return clark(
    prefix === 'xml' ? XML_NAMESPACE : (scope.get(prefix) ?? `?${prefix}`),
    qname.slice(colon + 1),
  );
}

function element(
  el: XmlElement,
  options: CanonicalOptions,
  out: string[],
  depth: number,
  parentScope: ReadonlyMap<string, string> = new Map(),
): void {
  const scope = Object.keys(el.namespaces).length
    ? new Map([...parentScope, ...Object.entries(el.namespaces)])
    : parentScope;
  const attrs = Object.entries(el.attributes)
    .filter((e): e is [string, string] => e[1] !== undefined)
    .map(([k, v]) => `${attributeName(k, scope)}=${JSON.stringify(v)}`)
    .sort();
  const pad = '  '.repeat(depth);
  out.push(`${pad}<${clark(el.ns, el.name)}${attrs.length ? ' ' + attrs.join(' ') : ''}>`);
  const dropWs = options.ignoreInsignificantWhitespace === true && hasElementOnlyContent(el);
  let text = '';
  const flush = (): void => {
    if (text !== '' && !(dropWs && text.trim() === ''))
      out.push(`${pad}  text ${JSON.stringify(text)}`);
    text = '';
  };
  for (const c of el.children) {
    if (c.kind === 'text') text += c.value;
    else {
      flush();
      if (c.kind === 'element') element(c, options, out, depth + 1, scope);
      else out.push(`${pad}  ${misc(c)}`);
    }
  }
  flush();
}
