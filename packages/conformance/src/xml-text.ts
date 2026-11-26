import { readFileSync } from 'node:fs';

/**
 * Reads an XML/XSD file as a string. Some W3C schemas (XInclude.xsd) are UTF-16 with a BOM;
 * they are decoded and their encoding declaration is rewritten to UTF-8, because xmllint only
 * accepts UTF-8 input.
 */
export function readXmlText(path: string): string {
  const buf = readFileSync(path);
  let text: string;
  if (buf[0] === 0xff && buf[1] === 0xfe) text = buf.subarray(2).toString('utf16le');
  else if (buf[0] === 0xfe && buf[1] === 0xff)
    text = Buffer.from(buf.subarray(2)).swap16().toString('utf16le');
  else text = buf.toString('utf8').replace(/^\uFEFF/, '');
  return text.replace(/^(<\?xml[^>]*encoding\s*=\s*["'])UTF-16(["'])/i, '$1UTF-8$2');
}

export interface RootInfo {
  /** Local name of the document element, e.g. `qti-assessment-item`. */
  readonly localName: string;
  /** Namespace URI of the document element, `null` if it has none. */
  readonly namespace: string | null;
}

/** Finds the document element without parsing the whole document. */
export function rootInfo(xml: string): RootInfo | null {
  const stripped = xml.replace(
    /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>/g,
    '',
  );
  const m = /<(?:([\w.-]+):)?([\w.-]+)\b[^>]*>/.exec(stripped);
  if (!m?.[2]) return null;
  const prefix = m[1];
  const decl = new RegExp(`xmlns${prefix ? `:${prefix}` : ''}\\s*=\\s*["']([^"']+)["']`).exec(m[0]);
  return { localName: m[2], namespace: decl?.[1] ?? null };
}
