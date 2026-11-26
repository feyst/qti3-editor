/**
 * The XML tree under the typed QTI model. Plain, JSON-serialisable data (no classes, no DOM),
 * so it works in the browser and in Node and survives `structuredClone`.
 *
 * Everything that is significant in a document is kept: text (whitespace included), CDATA
 * markers, comments, processing instructions, namespace declarations and prefixes.
 */

export interface XmlText {
  kind: 'text';
  value: string;
  /** Written as a CDATA section. */
  cdata?: true;
}

export interface XmlComment {
  kind: 'comment';
  value: string;
}

export interface XmlProcessingInstruction {
  kind: 'pi';
  target: string;
  data: string;
}

export interface XmlElement {
  kind: 'element';
  /** Local name, without prefix. */
  name: string;
  /** Prefix as written in the source, `null` for the default namespace or no namespace. */
  prefix: string | null;
  /** Resolved namespace URI, `null` for no namespace. */
  ns: string | null;
  /** Namespace declarations made on this element (`''` is the default namespace). */
  namespaces: Record<string, string>;
  /**
   * Attributes by qualified name (`response-identifier`, `xml:lang`, `xsi:schemaLocation`).
   * Order carries no meaning; the serializer writes them sorted. A key set to `undefined` counts
   * as absent.
   */
  attributes: Record<string, string | undefined>;

  children: XmlNode[];
}

export type XmlNode = XmlElement | XmlText | XmlComment | XmlProcessingInstruction;

/** `<!DOCTYPE ...>` kept verbatim; QTI does not use one, but it must not be lost. */
export interface XmlDoctype {
  kind: 'doctype';
  value: string;
}

export interface XmlDeclaration {
  version: string;
  encoding?: string;
  standalone?: 'yes' | 'no';
}

export interface XmlDocument<R extends XmlElement = XmlElement> {
  /** The `<?xml ...?>` declaration; `null` when the source had none. */
  declaration: XmlDeclaration | null;
  /** Comments, processing instructions and the doctype before the root element. */
  prologue: Array<XmlComment | XmlProcessingInstruction | XmlDoctype>;
  root: R;
  /** Comments and processing instructions after the root element. */
  epilogue: Array<XmlComment | XmlProcessingInstruction>;
}

export const XML_NAMESPACE = 'http://www.w3.org/XML/1998/namespace';
export const XMLNS_NAMESPACE = 'http://www.w3.org/2000/xmlns/';
