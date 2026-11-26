import { readFileSync } from 'node:fs';

// Reads an XML/XSD file as a string. Some W3C schemas (XInclude.xsd) are UTF-16 with a
// BOM; they are decoded and their encoding declaration is rewritten to UTF-8 so that
// string-based consumers (xmldom, libxml2 via xmllint-wasm) see consistent input.
export function readText(path) {
  const buf = readFileSync(path);
  let text;
  if (buf[0] === 0xff && buf[1] === 0xfe) text = buf.subarray(2).toString('utf16le');
  else if (buf[0] === 0xfe && buf[1] === 0xff) text = Buffer.from(buf.subarray(2)).swap16().toString('utf16le');
  else text = buf.toString('utf8').replace(/^﻿/, '');
  return text.replace(/^(<\?xml[^>]*encoding\s*=\s*["'])UTF-16(["'])/i, '$1UTF-8$2');
}
