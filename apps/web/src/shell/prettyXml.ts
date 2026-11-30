/**
 * XML indented for reading, for the XML view only (what is saved and exported is never touched).
 * Elements that hold only elements get one child per line; an element with text of its own
 * (a paragraph with inline markup) stays as written, so no white space is added where it counts.
 */
const STEP = '  ';

export function prettyXml(xml: string): string {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) return xml;
  const esc = (v: string, attr: boolean) =>
    v
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', attr ? '&quot;' : '"');
  const tag = (el: Element) =>
    [el.tagName, ...[...el.attributes].map((a) => `${a.name}="${esc(a.value, true)}"`)].join(' ');
  /** The node as written, on one line (no namespace declarations are added). */
  const inline = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return esc(n.textContent ?? '', false);
    if (n.nodeType === Node.COMMENT_NODE) return `<!--${n.textContent ?? ''}-->`;
    if (n.nodeType === Node.CDATA_SECTION_NODE) return `<![CDATA[${n.textContent ?? ''}]]>`;
    if (n.nodeType === Node.PROCESSING_INSTRUCTION_NODE)
      return `<?${(n as ProcessingInstruction).target} ${n.textContent ?? ''}?>`;
    if (n.nodeType !== Node.ELEMENT_NODE) return '';
    const el = n as Element;
    return el.childNodes.length === 0
      ? `<${tag(el)}/>`
      : `<${tag(el)}>${[...el.childNodes].map(inline).join('')}</${el.tagName}>`;
  };
  const lines: string[] = [];
  const isBlank = (n: Node) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() === '';
  const walk = (node: Node, depth: number) => {
    const pad = STEP.repeat(depth);
    if (node.nodeType !== Node.ELEMENT_NODE) {
      lines.push(pad + inline(node).trim());
      return;
    }
    const kids = [...node.childNodes].filter((c) => !isBlank(c));
    const structural = kids.length > 0 && kids.every((c) => c.nodeType !== Node.TEXT_NODE);
    const hasElement = kids.some((c) => c.nodeType === Node.ELEMENT_NODE);
    if (!structural || !hasElement) {
      lines.push(pad + inline(node));
      return;
    }
    lines.push(`${pad}<${tag(node as Element)}>`);
    for (const child of kids) walk(child, depth + 1);
    lines.push(`${pad}</${(node as Element).tagName}>`);
  };
  const declaration = /^<\?xml[^>]*\?>/.exec(xml.trimStart());
  if (declaration) lines.push(declaration[0]);
  for (const child of doc.childNodes) walk(child, 0);
  return `${lines.join('\n')}\n`;
}
