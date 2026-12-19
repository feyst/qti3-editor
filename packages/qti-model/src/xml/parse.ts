import { QtiParseError } from '../errors';
import {
  XML_NAMESPACE,
  type XmlComment,
  type XmlDeclaration,
  type XmlDocument,
  type XmlDoctype,
  type XmlElement,
  type XmlNode,
  type XmlProcessingInstruction,
} from './nodes';
import type { SourcePositions } from './positions';

export interface ParseXmlOptions {
  /** Filled with where each node and attribute stands in the source (ADR 0059). */
  positions?: SourcePositions;
}

export interface ParseXmlFragmentOptions extends ParseXmlOptions {
  /**
   * The namespace declarations in scope where the fragment goes, by prefix (`''` is the default
   * namespace); see `inScopeNamespaces`. The `xml` prefix is always bound.
   */
  scope?: ReadonlyMap<string, string>;
}

/**
 * A small, namespace-aware, non-validating XML 1.0 parser. It has no DOM dependency so it runs
 * unchanged in browsers, Node and workers. It reads exactly what the QTI documents need:
 * elements, attributes, text, CDATA, comments, processing instructions, the XML declaration and
 * a (skipped, preserved) doctype. Entities other than the five predefined ones and character
 * references are rejected, as QTI documents may not rely on a DTD.
 */
export function parseXml(source: string, options: ParseXmlOptions = {}): XmlDocument {
  return new Parser(source, options.positions).parseDocument();
}

/**
 * Parses XML content: what may stand between a start and an end tag (elements, text, CDATA,
 * comments and processing instructions), with the namespaces of `options.scope` in scope. For
 * editing the XML of one element of a document (ADR 0059).
 * @throws QtiParseError for ill-formed content, also for an end tag without its start tag.
 */
export function parseXmlFragment(source: string, options: ParseXmlFragmentOptions = {}): XmlNode[] {
  return new Parser(source, options.positions).parseFragment(options.scope ?? new Map());
}

/** The characters XML 1.0 allows (production Char): what is not in it can only be refused. */
const INVALID_CHAR = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
/**
 * Deepest element nesting that is read. The tree is walked recursively elsewhere (writer,
 * validation, paths); QTI documents are a few dozen levels deep, so a deeper one is refused
 * with a code instead of overflowing the stack later.
 */
const MAX_DEPTH = 256;

const NAME = /[\p{L}_:][\p{L}\p{N}_:.\-·]*/uy;
const WS = /[ \t\n\r]*/y;
const PREDEFINED: Readonly<Record<string, string>> = {
  lt: '<',
  gt: '>',
  amp: '&',
  quot: '"',
  apos: "'",
};

interface OpenElement {
  el: XmlElement;
  qname: string;
  scope: ReadonlyMap<string, string>;
}

const XML_SCOPE: ReadonlyMap<string, string> = new Map([['xml', XML_NAMESPACE]]);

class Parser {
  private readonly src: string;
  private pos = 0;

  constructor(
    source: string,
    private readonly positions?: SourcePositions,
  ) {
    // Byte order mark and line-end normalisation (XML 1.0, 2.11).
    const s = source.charCodeAt(0) === 0xfeff ? source.slice(1) : source;
    this.src = s.includes('\r') ? s.replace(/\r\n?/g, '\n') : s;
    positions?.setSource(this.src);
  }

  private fail(code: string, params: Record<string, string | number> = {}, at = this.pos): never {
    let line = 1;
    let last = -1;
    for (let i = this.src.indexOf('\n'); i !== -1 && i < at; i = this.src.indexOf('\n', i + 1)) {
      line++;
      last = i;
    }
    throw new QtiParseError(code, params, { line, column: at - last });
  }

  private skipWs(): void {
    WS.lastIndex = this.pos;
    WS.exec(this.src);
    this.pos = WS.lastIndex;
  }

  private startsWith(s: string): boolean {
    return this.src.startsWith(s, this.pos);
  }

  private readName(what: string): string {
    NAME.lastIndex = this.pos;
    const m = NAME.exec(this.src);
    if (!m) this.fail('xml.expected-name', { what });
    this.pos = NAME.lastIndex;
    return m[0];
  }

  /** Reads up to (excluding) `terminator` and moves past it. */
  private readUntil(terminator: string, what: string): string {
    const end = this.src.indexOf(terminator, this.pos);
    if (end === -1) this.fail('xml.unterminated', { what });
    const value = this.src.slice(this.pos, end);
    this.pos = end + terminator.length;
    return value;
  }

  private checkCharacters(): void {
    const bad = INVALID_CHAR.exec(this.src);
    if (bad) {
      this.fail(
        'xml.invalid-character',
        { code: `U+${(bad[0].codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}` },
        bad.index,
      );
    }
  }

  parseFragment(scope: ReadonlyMap<string, string>): XmlNode[] {
    this.checkCharacters();
    const container: XmlElement = {
      kind: 'element',
      name: '',
      prefix: null,
      ns: null,
      namespaces: {},
      attributes: {},
      children: [],
    };
    // An empty qname: no end tag in the text can close it.
    const inScope = new Map([...XML_SCOPE, ...scope]);
    return this.parseContent([{ el: container, qname: '', scope: inScope }]).children;
  }

  parseDocument(): XmlDocument {
    this.checkCharacters();
    let declaration: XmlDeclaration | null = null;
    if (this.startsWith('<?xml') && /[ \t\n]/.test(this.src.charAt(5))) {
      declaration = this.parseDeclaration();
    }
    const prologue: XmlDocument['prologue'] = [];
    let root: XmlElement | null = null;
    const epilogue: XmlDocument['epilogue'] = [];

    for (;;) {
      this.skipWs();
      if (this.pos >= this.src.length) break;
      if (this.startsWith('<!--')) {
        const c = this.parseComment();
        (root ? epilogue : prologue).push(c);
      } else if (this.startsWith('<?')) {
        const pi = this.parseProcessingInstruction();
        (root ? epilogue : prologue).push(pi);
      } else if (this.startsWith('<!DOCTYPE')) {
        if (root || prologue.some((p) => p.kind === 'doctype')) this.fail('xml.misplaced-doctype');
        prologue.push(this.parseDoctype());
      } else if (this.startsWith('<')) {
        if (root) this.fail('xml.multiple-roots');
        root = this.parseContent([]);
      } else this.fail('xml.text-outside-root');
    }
    if (!root) this.fail('xml.no-root');
    return { declaration, prologue, root, epilogue };
  }

  private parseDeclaration(): XmlDeclaration {
    const start = this.pos;
    this.pos += 5;
    const body = this.readUntil('?>', 'xml-declaration');
    const pseudo = new Map<string, string>();
    const re = /\s+([A-Za-z]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
    let rest = ' ' + body;
    for (;;) {
      re.lastIndex = 0;
      const m = re.exec(rest);
      if (!m) break;
      pseudo.set(m[1] ?? '', m[2] ?? m[3] ?? '');
      rest = rest.slice(re.lastIndex);
    }
    if (rest.trim() !== '' || !pseudo.has('version')) this.fail('xml.bad-declaration', {}, start);
    const standalone = pseudo.get('standalone');
    if (standalone !== undefined && standalone !== 'yes' && standalone !== 'no') {
      this.fail('xml.bad-declaration', {}, start);
    }
    const decl: XmlDeclaration = { version: pseudo.get('version') ?? '1.0' };
    const encoding = pseudo.get('encoding');
    if (encoding !== undefined) decl.encoding = encoding;
    if (standalone !== undefined) decl.standalone = standalone;
    return decl;
  }

  private parseComment(): XmlComment {
    const start = this.pos;
    this.pos += 4;
    const value = this.readUntil('-->', 'comment');
    if (value.includes('--')) this.fail('xml.bad-comment');
    const c: XmlComment = { kind: 'comment', value };
    this.positions?.setNode(c, start, this.pos);
    return c;
  }

  private parseProcessingInstruction(): XmlProcessingInstruction {
    const start = this.pos;
    this.pos += 2;
    const target = this.readName('pi-target');
    if (target.toLowerCase() === 'xml') this.fail('xml.misplaced-declaration');
    const body = this.readUntil('?>', 'processing-instruction');
    const pi: XmlProcessingInstruction = {
      kind: 'pi',
      target,
      data: body.replace(/^[ \t\n]+/, ''),
    };
    this.positions?.setNode(pi, start, this.pos);
    return pi;
  }

  private parseDoctype(): XmlDoctype {
    const start = this.pos;
    let depth = 0;
    let quote = '';
    for (; this.pos < this.src.length; this.pos++) {
      const c = this.src.charAt(this.pos);
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '[') depth++;
      else if (c === ']') depth--;
      else if (c === '>' && depth === 0) {
        const value = this.src.slice(start + '<!DOCTYPE'.length, this.pos).trim();
        this.pos++;
        return { kind: 'doctype', value };
      }
    }
    return this.fail('xml.unterminated', { what: 'doctype' }, start);
  }

  private decode(raw: string, at: number): string {
    if (!raw.includes('&')) return raw;
    return raw.replace(
      /&(#x[0-9A-Fa-f]+|#[0-9]+|[^;&\s]*);?/g,
      (all, ref: string, offset: number) => {
        if (!all.endsWith(';')) this.fail('xml.bad-reference', { reference: all }, at + offset);
        if (ref.startsWith('#')) {
          const code = ref.startsWith('#x')
            ? parseInt(ref.slice(2), 16)
            : parseInt(ref.slice(1), 10);
          const legal =
            code === 0x9 ||
            code === 0xa ||
            code === 0xd ||
            (code >= 0x20 && code <= 0xd7ff) ||
            (code >= 0xe000 && code <= 0xfffd && code !== 0xfffe) ||
            (code >= 0x10000 && code <= 0x10ffff);
          if (!legal) this.fail('xml.bad-character-reference', { reference: all }, at + offset);
          return String.fromCodePoint(code);
        }
        const value = PREDEFINED[ref];
        if (value === undefined) this.fail('xml.undefined-entity', { entity: ref }, at + offset);
        return value;
      },
    );
  }

  private parseAttributeValue(): string {
    const quote = this.src.charAt(this.pos);
    if (quote !== '"' && quote !== "'") this.fail('xml.expected-quote');
    this.pos++;
    const start = this.pos;
    const end = this.src.indexOf(quote, start);
    if (end === -1) this.fail('xml.unterminated', { what: 'attribute-value' }, start);
    const raw = this.src.slice(start, end);
    const lt = raw.indexOf('<');
    if (lt !== -1) this.fail('xml.lt-in-attribute', {}, start + lt);
    this.pos = end + 1;
    // Attribute-value normalisation: literal whitespace becomes a space; references survive.
    return this.decode(raw.replace(/[\t\n]/g, ' '), start);
  }

  /**
   * With an empty stack: parses the element at the cursor with all its content. With a stack of
   * one open container (a fragment): parses content up to the end of the text and returns the
   * container. Iterative: no recursion limit.
   */
  private parseContent(stack: OpenElement[]): XmlElement {
    const fragment = stack.length > 0;

    for (;;) {
      const parent = stack[stack.length - 1];
      if (parent && this.pos >= this.src.length) {
        if (fragment && stack.length === 1) return parent.el;
        this.fail('xml.unterminated', { what: 'element', name: parent.qname });
      }
      if (this.startsWith('</')) {
        const closeAt = this.pos;
        this.pos += 2;
        const qname = this.readName('end-tag');
        this.skipWs();
        if (this.src.charAt(this.pos) !== '>') this.fail('xml.expected-end-of-tag');
        this.pos++;
        if (!parent || parent.qname !== qname) {
          this.fail(
            'xml.mismatched-end-tag',
            { expected: parent?.qname ?? '', found: qname },
            closeAt,
          );
        }
        stack.pop();
        this.positions?.setEnd(parent.el, this.pos);
        if (stack.length === 0) return parent.el;
        continue;
      }
      if (this.startsWith('<!--')) {
        const c = this.parseComment();
        if (!parent) this.fail('xml.internal');
        parent.el.children.push(c);
        continue;
      }
      if (this.startsWith('<![CDATA[')) {
        const start = this.pos;
        this.pos += 9;
        const value = this.readUntil(']]>', 'cdata');
        if (!parent) this.fail('xml.internal');
        const t: XmlNode = { kind: 'text', value, cdata: true };
        this.positions?.setNode(t, start, this.pos);
        parent.el.children.push(t);
        continue;
      }
      if (this.startsWith('<?')) {
        const pi = this.parseProcessingInstruction();
        if (!parent) this.fail('xml.internal');
        parent.el.children.push(pi);
        continue;
      }
      if (this.startsWith('<!')) this.fail('xml.unexpected-markup');
      if (this.startsWith('<')) {
        const open = this.parseStartTag(parent?.scope ?? XML_SCOPE);
        if (parent) parent.el.children.push(open.el);
        if (!open.selfClosing) {
          if (stack.length >= MAX_DEPTH) this.fail('xml.too-deep', { limit: MAX_DEPTH });
          stack.push(open.open);
        } else if (stack.length === 0) return open.el;
        continue;
      }
      // Character data up to the next markup.
      if (!parent) this.fail('xml.internal');
      const start = this.pos;
      let end = this.src.indexOf('<', start);
      if (end === -1) end = this.src.length;
      const raw = this.src.slice(start, end);
      const cdataEnd = raw.indexOf(']]>');
      if (cdataEnd !== -1) this.fail('xml.cdata-end-in-text', {}, start + cdataEnd);
      this.pos = end;
      const t: XmlNode = { kind: 'text', value: this.decode(raw, start) };
      this.positions?.setNode(t, start, end);
      parent.el.children.push(t);
    }
  }

  private parseStartTag(scope: ReadonlyMap<string, string>): {
    el: XmlElement;
    open: OpenElement;
    selfClosing: boolean;
  } {
    const tagStart = this.pos;
    this.pos++;
    const qname = this.readName('element');
    const rawAttrs: Array<[string, string, number, number]> = [];
    let selfClosing = false;
    for (;;) {
      const before = this.pos;
      this.skipWs();
      const c = this.src.charAt(this.pos);
      if (c === '>') {
        this.pos++;
        break;
      }
      if (c === '/' && this.src.charAt(this.pos + 1) === '>') {
        this.pos += 2;
        selfClosing = true;
        break;
      }
      if (this.pos === before) this.fail('xml.expected-whitespace');
      if (this.pos >= this.src.length)
        this.fail('xml.unterminated', { what: 'start-tag', name: qname }, tagStart);
      const nameAt = this.pos;
      const name = this.readName('attribute');
      this.skipWs();
      if (this.src.charAt(this.pos) !== '=') this.fail('xml.expected-equals', { attribute: name });
      this.pos++;
      this.skipWs();
      if (rawAttrs.some(([n]) => n === name))
        this.fail('xml.duplicate-attribute', { attribute: name });
      rawAttrs.push([name, this.parseAttributeValue(), nameAt, this.pos]);
    }

    const namespaces: Record<string, string> = {};
    const attributes: Record<string, string | undefined> = {};
    let inScope = scope;
    for (const [name, value] of rawAttrs) {
      if (name === 'xmlns' || name.startsWith('xmlns:')) {
        if (inScope === scope) inScope = new Map(scope);
        const prefix = name === 'xmlns' ? '' : name.slice(6);
        namespaces[prefix] = value;
        (inScope as Map<string, string>).set(prefix, value);
      } else attributes[name] = value;
    }
    for (const name of Object.keys(attributes)) {
      const colon = name.indexOf(':');
      if (colon > 0 && !inScope.has(name.slice(0, colon))) {
        this.fail('xml.unbound-prefix', { prefix: name.slice(0, colon) }, tagStart);
      }
    }
    const colon = qname.indexOf(':');
    const prefix = colon > 0 ? qname.slice(0, colon) : null;
    const local = colon > 0 ? qname.slice(colon + 1) : qname;
    let ns: string | null;
    if (prefix === null) ns = inScope.get('') || null;
    else {
      const resolved = inScope.get(prefix);
      if (resolved === undefined) this.fail('xml.unbound-prefix', { prefix }, tagStart);
      ns = resolved;
    }
    const el: XmlElement = {
      kind: 'element',
      name: local,
      prefix,
      ns,
      namespaces,
      attributes,
      children: [],
    };
    if (this.positions) {
      this.positions.setNode(el, tagStart, this.pos);
      for (const [name, , start, end] of rawAttrs)
        this.positions.setAttribute(el, name, start, end);
    }
    return { el, open: { el, qname, scope: inScope }, selfClosing };
  }
}
