import type { XmlElement, XmlNode } from './nodes';

/** Offsets in the source text: `start` inclusive, `end` exclusive. */
export interface SourceRange {
  start: number;
  end: number;
}

/** 1-based, as in {@link QtiParseError} and in a text editor's status bar. */
export interface LineColumn {
  line: number;
  column: number;
}

/**
 * Where each node and attribute of a parsed text stands in that text (ADR 0059), so a problem
 * found on the tree can be shown on its line. Pass an instance to `parseXml` or
 * `parseXmlFragment` to have it filled.
 *
 * Offsets count in the text as the parser reads it: without a leading byte order mark and with
 * `\r\n` and `\r` turned into `\n` (XML 1.0, 2.11). A text editor that keeps `\n` line ends (as
 * CodeMirror does) sees the same offsets.
 */
export class SourcePositions {
  private readonly nodes = new WeakMap<object, SourceRange>();
  private readonly attributes = new WeakMap<XmlElement, Map<string, SourceRange>>();
  private lineStarts: number[] = [0];

  /** The range of a node: an element from `<` to the end of its end tag. */
  of(node: XmlNode): SourceRange | undefined {
    return this.nodes.get(node);
  }

  /** The range of an attribute (or namespace declaration) by qualified name, name to closing quote. */
  attribute(el: XmlElement, qname: string): SourceRange | undefined {
    return this.attributes.get(el)?.get(qname);
  }

  lineColumn(offset: number): LineColumn {
    const starts = this.lineStarts;
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((starts[mid] ?? 0) <= offset) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo + 1, column: offset - (starts[lo] ?? 0) + 1 };
  }

  /** @internal Called by the parser with the normalised source. */
  setSource(src: string): void {
    const starts = [0];
    for (let i = src.indexOf('\n'); i !== -1; i = src.indexOf('\n', i + 1)) starts.push(i + 1);
    this.lineStarts = starts;
  }

  /** @internal */
  setNode(node: object, start: number, end: number): void {
    this.nodes.set(node, { start, end });
  }

  /** @internal */
  setEnd(node: object, end: number): void {
    const r = this.nodes.get(node);
    if (r) r.end = end;
  }

  /** @internal */
  setAttribute(el: XmlElement, qname: string, start: number, end: number): void {
    let map = this.attributes.get(el);
    if (!map) this.attributes.set(el, (map = new Map<string, SourceRange>()));
    map.set(qname, { start, end });
  }
}
