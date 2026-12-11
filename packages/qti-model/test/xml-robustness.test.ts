import { describe, expect, it } from 'vitest';
import { canonicalForm, parseDocument, parseXml, QtiParseError, serializeXml } from '../src';

/**
 * Opening a file must never crash: a document is either read, and then written back losslessly
 * (the output reads back to the same tree), or refused with a `QtiParseError` that has a code and a
 * position. Nothing else may escape (no RangeError, no TypeError), and nothing the writer produces
 * may be something an XML parser must reject.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (inner: string, attrs = ''): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t"${attrs}>${inner}</qti-assessment-item>`;

/** XML 1.0 Char: tab, LF, CR, 0x20-0xD7FF, 0xE000-0xFFFD, 0x10000-0x10FFFF. */
const XML_CHAR = /^[\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u;

function outcome(xml: string): { ok: true; out: string } | { ok: false; code: string } {
  try {
    const doc = parseXml(xml);
    return { ok: true, out: serializeXml(doc) };
  } catch (e) {
    if (e instanceof QtiParseError) return { ok: false, code: e.code };
    throw e;
  }
}

describe('what is read is written back losslessly', () => {
  const readable: Record<string, string> = {
    'byte order mark': `\uFEFF<?xml version="1.0" encoding="UTF-8"?>\n${item('<qti-item-body><p>x</p></qti-item-body>')}`,
    'CRLF and lone CR line ends': item(
      '\r\n<qti-item-body>\r\n<p>a\r\nb\rc</p>\r\n</qti-item-body>',
    ),
    'the five entities and character references': item(
      '<qti-item-body><p>&amp;&lt;&gt;&quot;&apos; &#233; &#x1F600; &#65;</p></qti-item-body>',
      ' label="a &amp; b &lt; &#x41;"',
    ),
    'empty attribute values': item('<qti-item-body/>', ' class="" label=""'),
    'unknown elements and attributes of another namespace': item(
      '<x:foo xmlns:x="urn:x" x:a="1"><x:bar/></x:foo><qti-item-body><zzz q="1"/></qti-item-body>',
    ),
    CDATA: item('<qti-item-body><p><![CDATA[a<b && c]]></p></qti-item-body>'),
    'comments and processing instructions around and inside': `<!-- c --><?pi data?>${item('<!-- in --><qti-item-body/>')}<!-- after -->`,
    'a prefixed default namespace': `<q:qti-assessment-item xmlns:q="${NS}" identifier="i" title="t"><q:qti-item-body/></q:qti-assessment-item>`,
    'single-quoted attributes': `<qti-assessment-item xmlns='${NS}' identifier='i' title='t'><qti-item-body/></qti-assessment-item>`,
    'xml:space, xml:lang and an undeclared default namespace': `<a xmlns="urn:a" xml:lang="nl"><b xmlns="" xml:space="preserve">  <c/>  </b></a>`,
    'whitespace characters in attribute values': item(
      '<qti-item-body/>',
      ' label="a&#10;b&#9;c&#13;d"',
    ),
    'non-breaking and exotic spaces': item('<qti-item-body><p>    \u0085 ​</p></qti-item-body>'),
    'astral characters': item('<qti-item-body><p>\u{1F600}\u{10FFFF}</p></qti-item-body>'),
    'a large text': item(`<qti-item-body><p>${'x'.repeat(2_000_000)}</p></qti-item-body>`),
    'thousands of attributes': `<a ${Array.from({ length: 3000 }, (_, i) => `a${String(i)}="1"`).join(' ')}/>`,
    'depth within the limit': '<a>'.repeat(200) + '</a>'.repeat(200),
  };

  for (const [name, xml] of Object.entries(readable)) {
    it(`[info§1] ${name}`, () => {
      const r = outcome(xml);
      expect(r.ok, JSON.stringify(r)).toBe(true);
      if (!r.ok) return;
      // The writer's output is itself readable and stays exactly as it is.
      expect(serializeXml(parseXml(r.out))).toBe(r.out);
      expect(canonicalForm(parseXml(r.out))).toBe(canonicalForm(parseXml(xml)));
      expect(XML_CHAR.test(r.out)).toBe(true);
    });
  }

  it('an attribute value keeps its characters; line ends in text become LF (XML 1.0 §2.11)', () => {
    const doc = parseXml(item('<qti-item-body><p>a\r\nb</p></qti-item-body>', ' label="a&#13;b"'));
    expect(doc.root.attributes['label']).toBe('a\rb');
    expect(serializeXml(doc)).toContain('label="a&#13;b"');
    expect(serializeXml(doc)).toContain('<p>a\nb</p>');
  });

  it('attribute values are normalised by the parser (XML 1.0 §3.3.3): a literal line end or tab is a space', () => {
    const doc = parseXml(item('<qti-item-body/>', ' label="a\nb\tc"'));
    expect(doc.root.attributes['label']).toBe('a b c');
  });
});

describe('what cannot be read is refused with a code, never a crash', () => {
  const refused: [string, string, string][] = [
    ['empty input', '', 'xml.no-root'],
    ['plain text', 'not xml', 'xml.text-outside-root'],
    ['only a declaration', '<?xml version="1.0"?>', 'xml.no-root'],
    ['unclosed element', '<a><b></a>', 'xml.mismatched-end-tag'],
    ['two roots', '<a/><b/>', 'xml.multiple-roots'],
    ['a late XML declaration', ' <?xml version="1.0"?><a/>', 'xml.misplaced-declaration'],
    ['a DTD entity', '<!DOCTYPE x [<!ENTITY e "v">]><a>&e;</a>', 'xml.undefined-entity'],
    ['an undeclared prefix', '<a><x:b/></a>', 'xml.unbound-prefix'],
    ['a duplicate attribute', '<a x="1" x="2"/>', 'xml.duplicate-attribute'],
    ['an unterminated comment', '<a><!-- x</a>', 'xml.unterminated'],
    ['a bare ampersand', '<a>&</a>', 'xml.bad-reference'],
    ['a character reference to NUL', '<a>&#0;</a>', 'xml.bad-character-reference'],
    ['a character reference past U+10FFFF', '<a>&#x110000;</a>', 'xml.bad-character-reference'],
    ['a character reference to a surrogate', '<a>&#xD800;</a>', 'xml.bad-character-reference'],
    ['a NUL character', '<a>\u0000</a>', 'xml.invalid-character'],
    ['a control character', '<a>\u0001</a>', 'xml.invalid-character'],
    ['a lone high surrogate', '<a>\uD800</a>', 'xml.invalid-character'],
    ['a lone low surrogate', '<a x="\uDC00"/>', 'xml.invalid-character'],
    ['U+FFFE', '<a><!--￾--></a>', 'xml.invalid-character'],
    ['U+FFFF in CDATA', '<a><![CDATA[￿]]></a>', 'xml.invalid-character'],
    [
      'a control character in a processing instruction',
      '<a><?pi \u0008?></a>',
      'xml.invalid-character',
    ],
    ['an element nested beyond the limit', '<a>'.repeat(300) + '</a>'.repeat(300), 'xml.too-deep'],
    ['an element nested far beyond the limit', '<a>'.repeat(100_000), 'xml.too-deep'],
  ];
  for (const [name, xml, code] of refused) {
    it(`${name}: ${code}`, () => {
      expect(outcome(xml)).toEqual({ ok: false, code });
    });
  }

  it('says where an invalid character is', () => {
    try {
      parseXml('<a>\n  <b>x\u0001</b>\n</a>');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(QtiParseError);
      expect((e as QtiParseError).line).toBe(2);
      expect((e as QtiParseError).column).toBe(7);
    }
  });

  it('parseDocument gives the same refusals', () => {
    expect(() => parseDocument('<a>\u0000</a>')).toThrow(QtiParseError);
  });
});
