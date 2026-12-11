import { describe, expect, it } from 'vitest';
import {
  canonicalForm,
  QtiParseError,
  QtiSerializeError,
  parseXml,
  serializeXml,
  type XmlElement,
} from '../src';

const NS = 'urn:test';
const root = (xml: string): XmlElement => parseXml(xml).root;
const code = (xml: string): string | undefined => {
  try {
    parseXml(xml);
  } catch (e) {
    return e instanceof QtiParseError ? e.code : 'other';
  }
  return undefined;
};

describe('parseXml', () => {
  it('reads elements, attributes, text and namespaces', () => {
    const r = root(`<a xmlns="${NS}" xmlns:x="urn:x" x:k="1" k="2">t<x:b/>u</a>`);
    expect(r).toMatchObject({
      name: 'a',
      prefix: null,
      ns: NS,
      attributes: { 'x:k': '1', k: '2' },
    });
    expect(r.namespaces).toEqual({ '': NS, x: 'urn:x' });
    expect(r.children).toHaveLength(3);
    expect(r.children[1]).toMatchObject({ kind: 'element', name: 'b', prefix: 'x', ns: 'urn:x' });
  });

  it('resolves the default namespace per scope, including undeclaring it', () => {
    const r = root(`<a xmlns="${NS}"><b xmlns=""><c/></b><d/></a>`);
    const [b, d] = r.children as XmlElement[];
    expect(b?.ns).toBeNull();
    expect((b?.children[0] as XmlElement).ns).toBeNull();
    expect(d?.ns).toBe(NS);
  });

  it('decodes predefined entities and character references', () => {
    const r = root('<a t="&lt;&amp;&#65;&#x42;">&gt;&quot;&apos;&#x1F600;</a>');
    expect(r.attributes['t']).toBe('<&AB');
    expect(r.children[0]).toEqual({ kind: 'text', value: '>"\'\u{1F600}' });
  });

  it('normalises attribute whitespace but keeps character references to it', () => {
    expect(root('<a t="x\ty\nz&#10;w"/>').attributes['t']).toBe('x y z\nw');
  });

  it('normalises line ends and strips a byte order mark', () => {
    const r = root('﻿<a>x\r\ny\rz</a>');
    expect(r.children[0]).toEqual({ kind: 'text', value: 'x\ny\nz' });
  });

  it('keeps CDATA, comments and processing instructions in place', () => {
    const r = root('<a><!--c--><![CDATA[<x>]]><?pi data ?>t</a>');
    expect(r.children).toEqual([
      { kind: 'comment', value: 'c' },
      { kind: 'text', value: '<x>', cdata: true },
      { kind: 'pi', target: 'pi', data: 'data ' },
      { kind: 'text', value: 't' },
    ]);
  });

  it('keeps the declaration, prologue and epilogue', () => {
    const d = parseXml(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<!--p--><?a b?><r/><!--e-->',
    );
    expect(d.declaration).toEqual({ version: '1.0', encoding: 'UTF-8', standalone: 'yes' });
    expect(d.prologue).toEqual([
      { kind: 'comment', value: 'p' },
      { kind: 'pi', target: 'a', data: 'b' },
    ]);
    expect(d.epilogue).toEqual([{ kind: 'comment', value: 'e' }]);
  });

  it('reads deep nesting up to the limit without recursion, and refuses beyond it with a code', () => {
    // The parser keeps its own stack; the writer and the other walkers recurse, so a nesting that
    // they could not handle is refused here (xml-robustness.test.ts has the cases around it).
    const n = 256;
    const d = parseXml('<a>'.repeat(n) + '</a>'.repeat(n));
    expect(d.root.name).toBe('a');
    expect(serializeXml(d)).toContain('<a>'.repeat(n - 1) + '<a/>');
    expect(code('<a>'.repeat(20000) + '</a>'.repeat(20000))).toBe('xml.too-deep');
  });

  it.each([
    ['<a>', 'xml.unterminated'],
    ['<a></b>', 'xml.mismatched-end-tag'],
    ['<a/><b/>', 'xml.multiple-roots'],
    ['text<a/>', 'xml.text-outside-root'],
    ['', 'xml.no-root'],
    ['<a b="1" b="2"/>', 'xml.duplicate-attribute'],
    ['<a b=1/>', 'xml.expected-quote'],
    ['<a b="<"/>', 'xml.lt-in-attribute'],
    ['<x:a/>', 'xml.unbound-prefix'],
    ['<a x:b="1"/>', 'xml.unbound-prefix'],
    ['<a>&nbsp;</a>', 'xml.undefined-entity'],
    ['<a>&amp</a>', 'xml.bad-reference'],
    ['<a>&#0;</a>', 'xml.bad-character-reference'],
    ['<a>]]></a>', 'xml.cdata-end-in-text'],
    ['<a><!-- a -- b --></a>', 'xml.bad-comment'],
    ['<a><b></a>', 'xml.mismatched-end-tag'],
  ])('rejects %j with %s', (xml, expected) => {
    expect(code(xml)).toBe(expected);
  });

  it('reports line and column', () => {
    try {
      parseXml('<a>\n  <b></c>\n</a>');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(QtiParseError);
      expect((e as QtiParseError).line).toBe(2);
    }
  });
});

describe('serializeXml', () => {
  it('writes canonical form: sorted attributes, xmlns first, empty elements, UTF-8 declaration', () => {
    const xml = `<?xml version='1.0' encoding='ISO-8859-1'?><a z="1" xmlns:x="urn:x" b='2' xmlns="${NS}"><c></c></a>`;
    expect(serializeXml(parseXml(xml))).toBe(
      `<?xml version="1.0" encoding="UTF-8"?>\n<a xmlns="${NS}" xmlns:x="urn:x" b="2" z="1"><c/></a>\n`,
    );
  });

  it('escapes text and attribute values', () => {
    const d = parseXml('<a t="&quot;&lt;&amp;&#9;&#10;">&lt;&amp;&gt;&#13;</a>');
    expect(serializeXml(d, { declaration: false })).toBe(
      '<a t="&quot;&lt;&amp;&#9;&#10;">&lt;&amp;&gt;&#13;</a>\n',
    );
  });

  it('keeps CDATA, comments, processing instructions and whitespace', () => {
    const xml = '<a>\n  <!--c--><![CDATA[x < y]]>\n  <?p d?>\n</a>';
    expect(serializeXml(parseXml(xml), { declaration: false })).toBe(`${xml}\n`);
  });

  it('writes the standalone flag and prologue/epilogue', () => {
    const xml = '<?xml version="1.0" standalone="no"?>\n<!--p-->\n<a/>\n<?e x?>\n';
    expect(serializeXml(parseXml(xml))).toBe(
      '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!--p-->\n<a/>\n<?e x?>\n',
    );
  });

  it('declares namespaces that a programmatically built element needs', () => {
    const d = parseXml(`<a xmlns="${NS}"/>`);
    d.root.children.push({
      kind: 'element',
      name: 'b',
      prefix: 'm',
      ns: 'urn:m',
      namespaces: {},
      attributes: {},
      children: [],
    });
    d.root.children.push({
      kind: 'element',
      name: 'c',
      prefix: null,
      ns: null,
      namespaces: {},
      attributes: {},
      children: [],
    });
    expect(serializeXml(d, { declaration: false })).toBe(
      `<a xmlns="${NS}"><m:b xmlns:m="urn:m"/><c xmlns=""/></a>\n`,
    );
  });

  it('refuses ill-formed comments', () => {
    const d = parseXml('<a/>');
    d.root.children.push({ kind: 'comment', value: 'a--b' });
    expect(() => serializeXml(d)).toThrow(QtiSerializeError);
  });

  it('is a fixed point', () => {
    const once = serializeXml(parseXml('<a  b = "1"\n c="2"><d/>x&amp;y</a>'));
    expect(serializeXml(parseXml(once))).toBe(once);
  });
});

describe('canonicalForm', () => {
  const same = (a: string, b: string): void => {
    expect(canonicalForm(parseXml(a))).toBe(canonicalForm(parseXml(b)));
  };
  const differ = (a: string, b: string): void => {
    expect(canonicalForm(parseXml(a))).not.toBe(canonicalForm(parseXml(b)));
  };

  it('ignores attribute order, prefix names, CDATA vs entities and declarations', () => {
    same('<a x="1" y="2"/>', '<a y="2" x="1"/>');
    same('<p:a xmlns:p="urn:x"/>', '<q:a xmlns:q="urn:x"/>');
    same('<a xmlns="urn:x"/>', '<q:a xmlns:q="urn:x"/>');
    same('<a><![CDATA[a<b]]></a>', '<a>a&lt;b</a>');
    same('<?xml version="1.0" standalone="yes"?><a/>', '<a/>');
  });

  it('notices real differences', () => {
    differ('<a x="1"/>', '<a x="2"/>');
    differ('<a xmlns="urn:x"/>', '<a xmlns="urn:y"/>');
    differ('<a>x</a>', '<a> x</a>');
    differ('<a><!--x--></a>', '<a><!--y--></a>');
    differ('<a><?p x?></a>', '<a><?p y?></a>');
    differ('<!--x--><a/>', '<a/>');
  });
});
