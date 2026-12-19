/**
 * ADR 0059 step 1: the building blocks of Edit XML. The reading form and its inverse
 * (`prettyXml`/`unprettyXml`), positions in the text, fragments and `reconcile`.
 */
import { describe, expect, it } from 'vitest';
import {
  QtiParseError,
  SourcePositions,
  canonicalForm,
  inScopeNamespaces,
  parseDocument,
  parseXml,
  parseXmlFragment,
  prettyXml,
  prettyXmlNodes,
  reconcile,
  reconcileNodes,
  serializeXml,
  unprettyXml,
  unprettyXmlNodes,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
} from '../src';
import { loadExamples } from './helpers/examples';

const QTI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const examples = loadExamples();

/** What the XML view does on Apply: parse the text and take out the reading form's whitespace. */
const apply = (doc: XmlDocument, text: string): XmlDocument =>
  reconcile(doc, unprettyXml(parseXml(text)));

function elements(el: XmlElement, out: XmlElement[] = []): XmlElement[] {
  out.push(el);
  for (const c of el.children) if (c.kind === 'element') elements(c, out);
  return out;
}

/** Path of child indices to `target`, to find the same element in a clone. */
function pathTo(root: XmlElement, target: XmlElement): number[] | undefined {
  if (root === target) return [];
  for (const [i, c] of root.children.entries()) {
    if (c.kind !== 'element') continue;
    const rest = pathTo(c, target);
    if (rest) return [i, ...rest];
  }
  return undefined;
}

function at(root: XmlElement, path: readonly number[]): XmlElement {
  let el = root;
  for (const i of path) el = el.children[i] as XmlElement;
  return el;
}

const item = (body: string, extra = ''): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${QTI}" identifier="i" title="t" time-dependent="false"${extra}>
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response>
      <qti-value>A</qti-value>
    </qti-correct-response>
  </qti-response-declaration>
  <qti-item-body>
${body}
  </qti-item-body>
</qti-assessment-item>
`;

describe('reading form of the official examples (all ASI items, stimuli, tests, sections)', () => {
  it.each(examples.map((e) => [e.name, e] as const))(
    '%s: Apply without a change gives the same document',
    (_name, e) => {
      const doc = parseDocument(e.xml);
      const text = prettyXml(doc);
      const back = unprettyXml(parseXml(text));
      // Only insignificant whitespace differs from the original.
      const loose = { ignoreInsignificantWhitespace: true };
      expect(canonicalForm(back, loose)).toBe(canonicalForm(doc, loose));
      // And reconcile finds nothing changed: the same object, so the same bytes on Save.
      expect(reconcile(doc, back)).toBe(doc);
      // The reading form is a fixed point.
      expect(prettyXml(back)).toBe(text);
    },
  );

  it.each(examples.map((e) => [e.name, e] as const))(
    '%s: changing one attribute changes only that attribute, original layout kept',
    (_name, e) => {
      const doc = parseDocument(e.xml);
      const target = elements(doc.root).find(
        (el) => el !== doc.root && 'identifier' in el.attributes,
      );
      if (!target) return;
      const expected = structuredClone(doc);
      at(expected.root, pathTo(doc.root, target) ?? []).attributes.identifier = 'CHANGED_ID';
      const result = apply(doc, prettyXml(expected));
      expect(serializeXml(result)).toBe(serializeXml(expected));
      // The untouched children of the root are the old objects.
      const changedTop = pathTo(doc.root, target)?.[0];
      doc.root.children.forEach((c, i) => {
        if (i !== changedTop) expect(result.root.children[i]).toBe(c);
      });
    },
  );

  it.each(examples.map((e) => [e.name, e] as const))(
    '%s: the XML of each interaction as a fragment comes back unchanged',
    (_name, e) => {
      const doc = parseDocument(e.xml);
      for (const el of elements(doc.root)) {
        if (!el.name.endsWith('-interaction')) continue;
        const parent = elements(doc.root).find((p) => p.children.includes(el));
        if (!parent) continue;
        const scope = inScopeNamespaces(doc.root, el);
        expect(scope).toBeDefined();
        if (!scope) continue;
        const text = prettyXmlNodes([el], { scope, parent });
        // Nothing re-declared that the document already declares around it.
        if (el.ns === QTI && Object.keys(el.namespaces).length === 0) {
          expect(text.slice(0, text.indexOf('>'))).not.toContain('xmlns');
        }
        const nodes = unprettyXmlNodes(parseXmlFragment(text, { scope }), parent);
        expect(reconcileNodes(parent, [el], nodes, scope)).toBe(parent.children);
      }
    },
  );
});

describe('prettyXml and unprettyXml', () => {
  it('leave mixed content exactly as it is', () => {
    const doc = parseXml(item('    <p>Kies <b>één</b> <i>van</i>\n   de   opties</p>'));
    const text = prettyXml(doc);
    expect(text).toContain('<p>Kies <b>één</b> <i>van</i>\n   de   opties</p>');
    const p = elements(unprettyXml(parseXml(text)).root).find((el) => el.name === 'p');
    expect(p?.children.map((c) => (c.kind === 'text' ? c.value : c.kind))).toEqual([
      'Kies ',
      'element',
      ' ',
      'element',
      '\n   de   opties',
    ]);
  });

  it('do not re-indent or strip under xml:space="preserve" (XML 1.0, 2.10)', () => {
    const src = item('    <p>x</p>').replace(
      '<qti-response-declaration identifier="RESPONSE"',
      '<qti-response-declaration xml:space="preserve" identifier="RESPONSE"',
    );
    const doc = parseXml(src);
    const decl = doc.root.children.find((c): c is XmlElement => c.kind === 'element') as XmlElement;
    expect(prettyXml(doc)).toContain(
      '<qti-correct-response>\n      <qti-value>A</qti-value>\n    </qti-correct-response>',
    );
    const back = unprettyXml(parseXml(prettyXml(doc)));
    const backDecl = back.root.children.find((c) => c.kind === 'element') as XmlElement;
    expect(backDecl.children.filter((c) => c.kind === 'text')).toHaveLength(
      decl.children.filter((c) => c.kind === 'text').length,
    );
  });

  it('return the document itself when there is nothing to take out', () => {
    const doc = unprettyXml(parseXml(item('<p>x</p>')));
    expect(unprettyXml(doc)).toBe(doc);
  });
});

describe('reconcile', () => {
  const src = item('    <p>Eerste</p>\n    <p>Tweede</p>\n    <p>Derde</p>');

  it('keeps comments and processing instructions that were not touched', () => {
    const doc = parseXml(src.replace('<p>Tweede</p>', '<!-- note --><?pi data?><p>Tweede</p>'));
    const text = prettyXml(doc).replace('Derde', 'Vierde');
    const result = apply(doc, text);
    expect(serializeXml(result)).toBe(serializeXml(doc).replace('Derde', 'Vierde'));
  });

  it('deletes and inserts in element-only content with the old indentation', () => {
    const doc = parseXml(src);
    const deleted = apply(doc, prettyXml(doc).replace(/\s*<p>Tweede<\/p>/, ''));
    expect(serializeXml(deleted)).toBe(serializeXml(doc).replace(/\n {4}<p>Tweede<\/p>/, ''));
    const inserted = apply(doc, prettyXml(doc).replace('<p>Derde</p>', '<p>Derde</p><p>Nieuw</p>'));
    expect(serializeXml(inserted)).toBe(
      serializeXml(doc).replace('<p>Derde</p>', '<p>Derde</p>\n    <p>Nieuw</p>'),
    );
  });

  it('changes an element that keeps its name instead of replacing it', () => {
    const doc = parseXml(src);
    const body = elements(doc.root).find((el) => el.name === 'qti-item-body') as XmlElement;
    const second = body.children.filter((c) => c.kind === 'element')[1];
    const result = apply(doc, prettyXml(doc).replace('<p>Tweede</p>', '<p id="x">Tweede</p>'));
    const newBody = elements(result.root).find((el) => el.name === 'qti-item-body') as XmlElement;
    const newSecond = newBody.children.filter((c) => c.kind === 'element')[1] as XmlElement;
    expect(newSecond).not.toBe(second);
    expect(newSecond.attributes.id).toBe('x');
    // Its text node is the old one.
    expect(newSecond.children[0]).toBe((second as XmlElement).children[0]);
  });

  it('keeps the original form of content that arrived invalid when it is not touched (ADR 0013)', () => {
    // An unknown element with odd layout: not ours to rewrite.
    const doc = parseXml(src.replace('<p>Eerste</p>', '<foo  bar = "1"\n   >  odd  </foo>'));
    const result = apply(doc, prettyXml(doc).replace('Derde', 'Vierde'));
    const foo = elements(result.root).find((el) => el.name === 'foo');
    expect(foo).toBe(elements(doc.root).find((el) => el.name === 'foo'));
  });

  it('takes a renamed root as it is', () => {
    const doc = parseXml(src);
    const text = prettyXml(doc).replaceAll('qti-assessment-item', 'qti-assessment-stimulus');
    expect(apply(doc, text).root.name).toBe('qti-assessment-stimulus');
  });

  it('does not lose a namespace declaration the author removed', () => {
    const doc = parseXml(item('<p>x</p>', ' xmlns:foo="urn:foo"'));
    const result = apply(doc, prettyXml(doc).replace(' xmlns:foo="urn:foo"', ''));
    expect(result.root.namespaces).not.toHaveProperty('foo');
  });
});

describe('reconcileNodes (Edit XML of selection)', () => {
  const doc = parseXml(item('    <p>Eerste</p>\n    <p>Tweede</p>'));
  const body = elements(doc.root).find((el) => el.name === 'qti-item-body') as XmlElement;
  const second = body.children.filter((c) => c.kind === 'element')[1] as XmlElement;
  const scope = inScopeNamespaces(doc.root, second) as Map<string, string>;
  const edit = (text: string): XmlNode[] =>
    reconcileNodes(
      body,
      [second],
      unprettyXmlNodes(parseXmlFragment(text, { scope }), body),
      scope,
    );

  it('shows the element without the namespaces it inherits', () => {
    expect(prettyXmlNodes([second], { scope, parent: body })).toBe('<p>Tweede</p>');
  });

  it('replaces the element by several, in the old layout', () => {
    const children = edit('<p>Tweede</p>\n<p>Derde</p>');
    const kept = body.children.indexOf(second);
    // Everything before the edited element, and the element itself, are the old objects.
    children.slice(0, kept + 1).forEach((c, i) => {
      expect(c).toBe(body.children[i]);
    });
    expect(
      serializeXml({
        ...doc,
        root: {
          ...doc.root,
          children: doc.root.children.map((c) => (c === body ? { ...body, children } : c)),
        },
      }),
    ).toContain('<p>Tweede</p>\n    <p>Derde</p>\n  </qti-item-body>');
  });

  it('removes the element when the text is empty', () => {
    const children = edit('');
    expect(children.filter((c) => c.kind === 'element')).toHaveLength(1);
  });

  it('parses the fragment in the namespace of the document', () => {
    const [p] = parseXmlFragment('<p/>', { scope });
    expect(p).toMatchObject({ kind: 'element', ns: QTI, name: 'p', namespaces: {} });
  });
});

describe('positions (regelfouten met regelnummer)', () => {
  it('gives the line and column of elements, attributes and text', () => {
    const text = '<a xmlns="urn:x">\n  <b c="1"\n     d="2">tekst</b>\n</a>';
    const positions = new SourcePositions();
    const doc = parseXml(text, { positions });
    const b = doc.root.children[1] as XmlElement;
    const range = positions.of(b);
    expect(range && text.slice(range.start, range.end)).toBe('<b c="1"\n     d="2">tekst</b>');
    expect(range && positions.lineColumn(range.start)).toEqual({ line: 2, column: 3 });
    const d = positions.attribute(b, 'd');
    expect(d && text.slice(d.start, d.end)).toBe('d="2"');
    expect(d && positions.lineColumn(d.start)).toEqual({ line: 3, column: 6 });
    const t = positions.of(b.children[0] as XmlNode);
    expect(t && positions.lineColumn(t.start)).toEqual({ line: 3, column: 12 });
    expect(positions.attribute(doc.root, 'xmlns')).toEqual({ start: 3, end: 16 });
  });

  it('counts \\r\\n as one line end, as the parser reads it (XML 1.0, 2.11)', () => {
    const positions = new SourcePositions();
    const doc = parseXml('<a>\r\n<b/>\r\n</a>', { positions });
    const b = doc.root.children[1] as XmlElement;
    const range = positions.of(b);
    expect(range && positions.lineColumn(range.start)).toEqual({ line: 2, column: 1 });
  });

  it('works for fragments, with the line of a parse error', () => {
    const positions = new SourcePositions();
    const nodes = parseXmlFragment('tekst\n<!--c-->\n<p>x</p>', { positions });
    const p = nodes[3] as XmlElement;
    const range = positions.of(p);
    expect(range && positions.lineColumn(range.start)).toEqual({ line: 3, column: 1 });
    const error = (() => {
      try {
        parseXmlFragment('<p>\n  <b>x</p>');
      } catch (e) {
        return e;
      }
      return undefined;
    })();
    expect(error).toBeInstanceOf(QtiParseError);
    expect(error).toMatchObject({ code: 'xml.mismatched-end-tag', line: 2 });
  });

  it('refuses an end tag that closes what the fragment did not open', () => {
    expect(() => parseXmlFragment('x</p>')).toThrow(/xml\.mismatched-end-tag/);
    expect(() => parseXmlFragment('<p>')).toThrow(/xml\.unterminated/);
    expect(() => parseXmlFragment('<?xml version="1.0"?><p/>')).toThrow(
      /xml\.misplaced-declaration/,
    );
  });
});
