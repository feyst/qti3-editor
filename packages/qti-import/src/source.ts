/**
 * What is done to the bytes and the text of a 2.x file before it is read as XML.
 */

/**
 * The text of an XML document in the encoding it says it has (XML 1.0 §4.3.3 and appendix F): a
 * byte order mark first, then the `encoding` of the XML declaration, UTF-8 without either.
 */
export function decodeXml(bytes: Uint8Array): string {
  const bom =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? 'utf-16be'
        : undefined;
  const head = new TextDecoder().decode(bytes.subarray(0, 200));
  const declared = /^(?:\uFEFF)?<\?xml[^>]*?\bencoding\s*=\s*["']([A-Za-z][\w.-]*)["']/.exec(
    head,
  )?.[1];
  try {
    return new TextDecoder(bom ?? declared ?? 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes); // an encoding this platform does not know
  }
}

/**
 * The APIP profile of QTI 2.x puts its items and its packing list in namespaces of their own; the
 * elements are those of QTI and of content packaging, so they are read as such.
 */
export const withoutApipProfile = (xml: string): string =>
  xml.replace(
    /http:\/\/www\.imsglobal\.org\/xsd\/apip\/apipv1p0\/(?:qtiitem\/)?(imsqti_v2p[12]|imscp_v1p1)(?=["'\s])/g,
    'http://www.imsglobal.org/xsd/$1',
  );
