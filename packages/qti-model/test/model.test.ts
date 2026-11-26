import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  asiVersionOf,
  canonicalForm,
  childElements,
  comment,
  createElement,
  createItem,
  descendants,
  findDeclaration,
  getBooleanAttribute,
  getItemParts,
  getListAttribute,
  getNumberAttribute,
  isInteraction,
  parseDocument,
  parseItem,
  parseStimulus,
  QtiParseError,
  QTI_ASI_NAMESPACE,
  serializeItem,
  serializeStimulus,
  setAttribute,
  text,
  textContent,
  type QtiElement,
} from '../src';

const HEAD = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="${QTI_ASI_NAMESPACE} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd"`;

const ITEM = `${HEAD}
  identifier="i1" title="T" time-dependent="false" xml:lang="nl" data-x="1">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>
    <p>Pick <b>one</b> &amp; <!-- note --> go.</p>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1" class="a  b">
      <qti-prompt>Which?</qti-prompt>
      <qti-simple-choice identifier="A">A</qti-simple-choice>
      <qti-simple-choice identifier="B">B</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

describe('parseItem / parseStimulus (info§4.1#Root_AssessmentItem, info§4.3#Root_AssessmentStimulus)', () => {
  it('parses an item into a typed tree', () => {
    const doc = parseItem(ITEM);
    const item = doc.root;
    expect(item.attributes.identifier).toBe('i1');
    expect(item.attributes['time-dependent']).toBe('false');
    expect(item.attributes['xml:lang']).toBe('nl');
    expect(item.attributes['data-x']).toBe('1');
    const parts = getItemParts(item);
    expect(parts.responseDeclarations).toHaveLength(1);
    expect(parts.outcomeDeclarations).toHaveLength(1);
    expect(parts.itemBody).toBeDefined();
    expect(parts.responseProcessing?.attributes.template).toContain('match_correct');
    expect(parts.templateProcessing).toBeUndefined();
  });

  it('finds interactions, declarations and typed attributes', () => {
    const item = parseItem(ITEM).root;
    const body = getItemParts(item).itemBody;
    expect(body).toBeDefined();
    const interactions = descendants(body as QtiElement<'qti-item-body'>).filter(isInteraction);
    expect(interactions.map((i) => i.name)).toEqual(['qti-choice-interaction']);
    const [choice] = descendants(item, 'qti-choice-interaction');
    expect(choice?.attributes['response-identifier']).toBe('RESPONSE');
    expect(getNumberAttribute(choice as QtiElement<'qti-choice-interaction'>, 'max-choices')).toBe(
      1,
    );
    expect(getListAttribute(choice as QtiElement<'qti-choice-interaction'>, 'class')).toEqual([
      'a',
      'b',
    ]);
    expect(getBooleanAttribute(item, 'time-dependent')).toBe(false);
    expect(getBooleanAttribute(item, 'missing')).toBeUndefined();
    expect(
      findDeclaration(item, 'qti-response-declaration', 'RESPONSE')?.attributes.cardinality,
    ).toBe('single');
    expect(findDeclaration(item, 'qti-response-declaration', 'NOPE')).toBeUndefined();
    expect(textContent(descendants(item, 'qti-prompt')[0] as QtiElement<'qti-prompt'>)).toBe(
      'Which?',
    );
  });

  it('rejects another root element with a translatable code', () => {
    try {
      parseItem(`<qti-assessment-stimulus xmlns="${QTI_ASI_NAMESPACE}"/>`);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(QtiParseError);
      expect(e).toMatchObject({
        code: 'qti.unexpected-root',
        params: { expected: 'qti-assessment-item' },
      });
    }
    expect(() => parseItem('<qti-assessment-item xmlns="urn:other"/>')).toThrow(QtiParseError);
    expect(() => parseStimulus(ITEM)).toThrow(QtiParseError);
  });

  it('round-trips a stimulus', () => {
    const xml = `<qti-assessment-stimulus xmlns="${QTI_ASI_NAMESPACE}" identifier="s1" title="S"><qti-stimulus-body><p>x</p></qti-stimulus-body></qti-assessment-stimulus>`;
    const out = serializeStimulus(parseStimulus(xml), { declaration: false });
    expect(out).toBe(
      `${xml}\n`.replace('<qti-assessment-stimulus xmlns', '<qti-assessment-stimulus xmlns'),
    );
  });
});

describe('lossless round-trip of constructs the model does not know', () => {
  const exotic = `${HEAD.replace('xmlns:xsi=', 'xmlns:m="http://www.w3.org/1998/Math/MathML" xmlns:foo="urn:foo" xmlns:xi="http://www.w3.org/2001/XInclude" xmlns:xsi=')}
  identifier="i1" title="T" time-dependent="false" foo:extra="yes" data-anything="1" xml:lang="nl-NL">
  <!-- before -->
  <?proc instruction ?>
  <foo:unknown a="1"><foo:deep>text</foo:deep></foo:unknown>
  <qti-item-body aria-label="x" role="presentation">
    <p>x <m:math><m:mi>x</m:mi><m:mo>=</m:mo><m:mn>1</m:mn></m:math> y</p>
    <xi:include href="part.xml"/>
    <qti-unknown-but-valid-in-future attr="1"/>
    <pre><![CDATA[a < b && c]]></pre>
  </qti-item-body>
</qti-assessment-item>`;

  it('keeps foreign namespaces, unknown elements and attributes, comments, PIs and CDATA', () => {
    const doc = parseItem(exotic);
    const out = serializeItem(doc, { asiVersion: 'preserve' });
    expect(canonicalForm(parseDocument(out))).toBe(canonicalForm(parseDocument(exotic)));
    expect(out).toContain('<!-- before -->');
    expect(out).toContain('<?proc instruction ?>');
    expect(out).toContain('<![CDATA[a < b && c]]>');
    expect(out).toContain('foo:extra="yes"');
    expect(out).toContain('<m:math>');
    const math = descendants(doc.root).find((e) => e.name === 'math');
    expect(math?.ns).toBe('http://www.w3.org/1998/Math/MathML');
  });

  it('does not depend on attribute order', () => {
    const a = parseItem(
      `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false"/>`,
    );
    const b = parseItem(
      `<qti-assessment-item time-dependent="false" title="t" identifier="i" xmlns="${QTI_ASI_NAMESPACE}"/>`,
    );
    expect(serializeItem(a)).toBe(serializeItem(b));
  });
});

describe('ASI version (reading 3.0.0 and 3.0.1, writing 3.0.1)', () => {
  const v0 = parseItem(ITEM);
  const v1 = parseItem(ITEM.replace('imsqti_asiv3p0_v1p0', 'imsqti_asiv3p0p1_v1p0'));

  it('detects the declared version', () => {
    expect(asiVersionOf(v0)).toBe('3.0.0');
    expect(asiVersionOf(v1)).toBe('3.0.1');
    expect(
      asiVersionOf(parseItem(`<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}"/>`)),
    ).toBeUndefined();
  });

  it('writes 3.0.1 by default and leaves the input untouched', () => {
    const out = serializeItem(v0);
    expect(out).toContain('imsqti_asiv3p0p1_v1p0.xsd');
    expect(out).not.toContain('imsqti_asiv3p0_v1p0.xsd');
    expect(asiVersionOf(v0)).toBe('3.0.0');
    expect(serializeItem(v1)).toBe(out);
  });

  it('preserves the declared version on request', () => {
    expect(serializeItem(v0, { asiVersion: 'preserve' })).toContain('imsqti_asiv3p0_v1p0.xsd');
  });
});

describe('pretty printing', () => {
  it('re-indents element-only content and leaves mixed content alone', () => {
    const compact = `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false"><qti-item-body><p>a <b>b</b>  c</p><qti-choice-interaction response-identifier="R"><qti-simple-choice identifier="A">A</qti-simple-choice></qti-choice-interaction></qti-item-body></qti-assessment-item>`;
    const out = serializeItem(parseItem(compact), { pretty: true, declaration: false });
    expect(out).toBe(
      `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" time-dependent="false" title="t">
  <qti-item-body>
    <p>a <b>b</b>  c</p>
    <qti-choice-interaction response-identifier="R">
      <qti-simple-choice identifier="A">A</qti-simple-choice>
    </qti-choice-interaction>
  </qti-item-body>
</qti-assessment-item>
`.replace(
        'identifier="i" time-dependent="false" title="t"',
        'identifier="i" time-dependent="false" title="t"',
      ),
    );
    const again = serializeItem(parseItem(out), { pretty: true, declaration: false });
    expect(again).toBe(out);
    expect(canonicalForm(parseDocument(out), { ignoreInsignificantWhitespace: true })).toBe(
      canonicalForm(parseDocument(compact), { ignoreInsignificantWhitespace: true }),
    );
  });
});

describe('builders and typed attributes', () => {
  it('createItem produces a 3.0.1 document that serialises canonically', () => {
    const doc = createItem({ identifier: 'new-1', title: 'New', lang: 'en' });
    const body = createElement('qti-item-body', {}, [
      createElement('p', {}, [text('Hello '), comment('c'), text('world')]),
      createElement(
        'qti-choice-interaction',
        { 'response-identifier': 'RESPONSE', shuffle: 'true' },
        [createElement('qti-simple-choice', { identifier: 'A' }, [text('A')])],
      ),
    ]);
    doc.root.children.push(
      createElement('qti-response-declaration', {
        identifier: 'RESPONSE',
        cardinality: 'single',
        'base-type': 'identifier',
      }),
      body,
    );
    const xml = serializeItem(doc);
    expect(xml).toContain(
      `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"`,
    );
    expect(asiVersionOf(parseItem(xml))).toBe('3.0.1');
    expect(canonicalForm(parseDocument(serializeItem(parseItem(xml))))).toBe(
      canonicalForm(parseDocument(xml)),
    );
    expect(childElements(parseItem(xml).root, 'qti-item-body')).toHaveLength(1);
  });

  it('types attributes from the XSD (compile-time)', () => {
    const choice = createElement('qti-choice-interaction', {
      'response-identifier': 'R',
      orientation: 'vertical',
    });
    expectTypeOf(choice.attributes.orientation).toEqualTypeOf<
      'horizontal' | 'vertical' | undefined
    >();
    expectTypeOf(choice.name).toEqualTypeOf<'qti-choice-interaction'>();
    // @ts-expect-error response-identifier is required by the XSD
    createElement('qti-choice-interaction', {});
    createElement('qti-choice-interaction', {
      'response-identifier': 'R',
      // @ts-expect-error not an enumeration value
      orientation: 'diagonal',
    });
    const choiceInBody = createElement('qti-simple-choice', { identifier: 'A' });
    // @ts-expect-error a simple choice is not allowed directly in an item body
    createElement('qti-item-body', {}, [choiceInBody]);
    const decl = createElement('qti-response-declaration', {
      identifier: 'R',
      cardinality: 'record',
    });
    expectTypeOf(decl.attributes.cardinality).toEqualTypeOf<
      'multiple' | 'ordered' | 'record' | 'single' | undefined
    >();
  });

  it('setAttribute adds and removes', () => {
    const p = createElement('p', {});
    setAttribute(p, 'class', 'x');
    expect(p.attributes.class).toBe('x');
    setAttribute(p, 'class', undefined);
    expect('class' in p.attributes).toBe(false);
  });
});
