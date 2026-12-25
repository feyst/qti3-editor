import { describe, expect, it } from 'vitest';
import {
  parseDocument,
  parseXml,
  serializeXml,
  validate,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { convertQti2, IMPORT_MARKER_CLASS, IMPORT_ORIGINAL_CLASS, type ImportReport } from '../src';
import { validateXsd } from './helpers';

const NS22 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const NS21 = 'http://www.imsglobal.org/xsd/imsqti_v2p1';

const item = (body: string, extra = '', ns = NS22, root = '') =>
  `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="${ns}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="i" title="t" adaptive="false" timeDependent="false"${root}>
${extra}<itemBody>
${body}
</itemBody>
</assessmentItem>`;

const choiceDecl = `<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>A</value></correctResponse></responseDeclaration>
`;
const choice = (attrs = '') =>
  `<choiceInteraction responseIdentifier="RESPONSE" shuffle="false"${attrs}><prompt>Pick</prompt><simpleChoice identifier="A">a</simpleChoice><simpleChoice identifier="B">b</simpleChoice></choiceInteraction>`;

const find = (el: XmlElement, name: string): XmlElement | undefined => {
  if (el.name === name) return el;
  for (const c of el.children)
    if (c.kind === 'element') {
      const r = find(c, name);
      if (r) return r;
    }
  return undefined;
};
const codes = (r: ImportReport): string[] => r.messages.map((m) => m.code);
const root = (out: string | null): XmlElement => {
  expect(out).not.toBeNull();
  return parseXml(out ?? '').root;
};

describe('the whole file', () => {
  it('[info§4.1] converts the namespace, the root and the names (class A) without a report', () => {
    const r = convertQti2(item(choice(' maxChoices="1"'), choiceDecl));
    expect(r.report.version).toBe('2.2');
    expect(r.report.messages).toEqual([]);
    expect(r.report.draft).toBe(false);
    const el = root(r.output);
    expect(el.name).toBe('qti-assessment-item');
    expect(el.ns).toBe('http://www.imsglobal.org/xsd/imsqtiasi_v3p0');
    expect(el.attributes['time-dependent']).toBe('false');
    expect(el.attributes['xsi:schemaLocation']).toContain('imsqti_asiv3p0p1_v1p0.xsd');
    const ci = find(el, 'qti-choice-interaction');
    expect(ci?.attributes['response-identifier']).toBe('RESPONSE');
    expect(find(el, 'qti-simple-choice')).toBeDefined();
  });

  it('reads QTI 2.1 as well as 2.2', () => {
    expect(convertQti2(item(choice(), choiceDecl, NS21)).report.version).toBe('2.1');
  });

  it('refuses what it cannot read, with a code and no output', () => {
    expect(codes(convertQti2('<a').report)).toEqual(['import.not-xml']);
    expect(convertQti2('<a').output).toBeNull();
    expect(codes(convertQti2('<x xmlns="urn:x"/>').report)).toEqual(['import.not-qti2']);
    expect(
      codes(convertQti2(item('', '', 'http://www.imsglobal.org/xsd/imsqti_v2p0')).report),
    ).toEqual(['import.unsupported-version']);
    expect(
      codes(
        convertQti2('<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"/>')
          .report,
      ),
    ).toEqual(['import.already-qti3']);
    const test = `<assessmentTest xmlns="${NS22}" identifier="t" title="t"/>`;
    expect(codes(convertQti2(test).report)).toEqual(['import.unsupported-root']);
  });

  it('keeps a prefixed 2.x document valid: no prefix is left behind', () => {
    const r = convertQti2(
      `<q:assessmentItem xmlns:q="${NS22}" identifier="i" title="t" adaptive="false" timeDependent="false"><q:itemBody><q:p>x</q:p></q:itemBody></q:assessmentItem>`,
    );
    expect(r.output).not.toContain('q:');
    expect(root(r.output).namespaces['']).toBe('http://www.imsglobal.org/xsd/imsqtiasi_v3p0');
  });
});

describe('class B: converted with a rule, reported as info', () => {
  it('[info§5.120] wraps the content of feedback and rubric blocks in a qti-content-body', () => {
    const r = convertQti2(
      item(
        `<feedbackBlock outcomeIdentifier="FB" identifier="x" showHide="show"><p>Well done</p></feedbackBlock>`,
        `<outcomeDeclaration identifier="FB" cardinality="single" baseType="identifier"/>\n`,
      ),
    );
    const fb = find(root(r.output), 'qti-feedback-block');
    expect(fb?.children.find((c) => c.kind === 'element')?.name).toBe('qti-content-body');
    expect(codes(r.report)).toContain('import.content-wrapped');
    expect(r.report.draft).toBe(false);
  });

  it('[import:at:choiceInteraction:@maxChoices | info§5.30.2] writes max-choices="0" for a QTI 2.1 choice interaction without it, not for 2.2 (whose default is 1)', () => {
    const body = `<choiceInteraction responseIdentifier="RESPONSE"><simpleChoice identifier="A">a</simpleChoice></choiceInteraction>`;
    const r21 = convertQti2(item(body, choiceDecl, NS21));
    expect(find(root(r21.output), 'qti-choice-interaction')?.attributes['max-choices']).toBe('0');
    expect(codes(r21.report)).toContain('import.default-written');
    const r22 = convertQti2(item(body, choiceDecl));
    expect(
      find(root(r22.output), 'qti-choice-interaction')?.attributes['max-choices'],
    ).toBeUndefined();
    expect(codes(r22.report)).not.toContain('import.default-written');
  });

  it('[import:at:selectPointInteraction:@maxChoices | info§5.128.2] a select-point interaction without maxChoices stays without: the 2.1 and 2.2 schemas and QTI 3.0 all default to 0, so nothing is written (the 2.1 information model says 1, the schema is followed)', () => {
    const decl = `<responseDeclaration identifier="RESPONSE" cardinality="multiple" baseType="point"/>\n`;
    const body = `<selectPointInteraction responseIdentifier="RESPONSE"><prompt>Where?</prompt><object type="image/png" data="a.png" width="10" height="10"/></selectPointInteraction>`;
    for (const ns of [NS21, NS22]) {
      const r = convertQti2(item(body, decl, ns));
      const el = find(root(r.output), 'qti-select-point-interaction');
      expect(el?.attributes['max-choices']).toBeUndefined();
      expect(codes(r.report)).not.toContain('import.default-written');
      const kept = convertQti2(
        item(
          body.replace(
            'Interaction responseIdentifier',
            'Interaction maxChoices="3" responseIdentifier',
          ),
          decl,
          ns,
        ),
      );
      expect(
        find(root(kept.output), 'qti-select-point-interaction')?.attributes['max-choices'],
      ).toBe('3');
    }
  });

  it('[import:at:mapEntry:@caseSensitive | info§7.21.3] a QTI 2.1 mapEntry without caseSensitive gets a warning and no attribute (QTI 3.0 defaults it to false); one with it keeps it; 2.2 has no warning', () => {
    const decl = (entry: string) =>
      `<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string"><mapping defaultValue="0"><mapEntry mapKey="a" mappedValue="1"${entry}/></mapping></responseDeclaration>\n`;
    const body = `<textEntryInteraction responseIdentifier="RESPONSE"/>`;
    const bare21 = convertQti2(item(body, decl(''), NS21));
    expect(
      find(root(bare21.output), 'qti-map-entry')?.attributes['case-sensitive'],
    ).toBeUndefined();
    expect(bare21.report.messages.filter((m) => m.code === 'import.value-undefined')).toHaveLength(
      1,
    );
    expect(bare21.report.messages.find((m) => m.code === 'import.value-undefined')?.level).toBe(
      'warning',
    );
    const given = convertQti2(item(body, decl(' caseSensitive="true"'), NS21));
    expect(find(root(given.output), 'qti-map-entry')?.attributes['case-sensitive']).toBe('true');
    expect(codes(given.report)).not.toContain('import.value-undefined');
    expect(codes(convertQti2(item(body, decl(''), NS22)).report)).not.toContain(
      'import.value-undefined',
    );
  });

  it('keeps a max-choices that was written', () => {
    const r = convertQti2(item(choice(' maxChoices="2"'), choiceDecl));
    expect(find(root(r.output), 'qti-choice-interaction')?.attributes['max-choices']).toBe('2');
    expect(codes(r.report)).not.toContain('import.default-written');
  });

  describe('match table (ADR 0065)', () => {
    const table = (ns: string, attrs: string, entries: string): string =>
      `<assessmentItem xmlns="${ns}" identifier="i" title="t" adaptive="false" timeDependent="false"><outcomeDeclaration identifier="O" cardinality="single" baseType="string"><matchTable${attrs}>${entries}</matchTable></outcomeDeclaration></assessmentItem>`;
    const entries = (r: ReturnType<typeof convertQti2>): string[][] => {
      const t = find(root(r.output), 'qti-interpolation-table');
      return (t?.children ?? [])
        .filter((c): c is XmlElement => c.kind === 'element')
        .map((c) => [
          c.attributes['source-value'] ?? '',
          c.attributes['target-value'] ?? '',
          c.attributes['include-boundary'] ?? '',
        ]);
    };

    it('[import:el:matchTable | info§5.78 | info§5.90] writes a table with a defaultValue as an interpolation table with the same result', () => {
      const r = convertQti2(
        table(
          NS22,
          ' defaultValue="none"',
          '<matchTableEntry sourceValue="1" targetValue="a"/><matchTableEntry sourceValue="2" targetValue="b"/><matchTableEntry sourceValue="5" targetValue="c"/>',
        ),
      );
      expect(find(root(r.output), 'qti-match-table')).toBeUndefined();
      expect(find(root(r.output), 'qti-interpolation-table')?.attributes['default-value']).toBe(
        'none',
      );
      // From high to low: the default above a source unless that is a source itself.
      expect(entries(r)).toEqual([
        ['6', 'none', 'true'],
        ['5', 'c', 'true'],
        ['3', 'none', 'true'],
        ['2', 'b', 'true'],
        ['1', 'a', 'true'],
      ]);
      const m = r.report.messages.find((x) => x.code === 'import.match-table-converted');
      expect(m).toMatchObject({ level: 'info' });
      expect(m?.text).toContain('of O');
      expect(r.report.draft).toBe(false);
    });

    it('[import:at:matchTableEntry:@targetType | info§7.23.2] reads targetType of a 2.1 entry (a 2.1 schema error) as the target value', () => {
      const r = convertQti2(
        table(NS21, ' defaultValue="d"', '<matchTableEntry sourceValue="1" targetType="x"/>'),
      );
      expect(entries(r)).toEqual([
        ['2', 'd', 'true'],
        ['1', 'x', 'true'],
      ]);
    });

    it('[import:el:matchTableEntry | info§5.78] does not convert a table without defaultValue (NULL cannot be a target): error, no table, draft', () => {
      const r = convertQti2(table(NS22, '', '<matchTableEntry sourceValue="1" targetValue="a"/>'));
      expect(find(root(r.output), 'qti-interpolation-table')).toBeUndefined();
      expect(find(root(r.output), 'qti-match-table')).toBeUndefined();
      expect(r.report.messages.find((x) => x.level === 'error')?.code).toBe(
        'import.element-not-converted',
      );
      expect(r.report.draft).toBe(true);
    });
  });

  it('[import:rp-template-score-type | info§4.5] declares an integer SCORE as a float when a standard template sets it', () => {
    const decl = `<outcomeDeclaration identifier="SCORE" cardinality="single" baseType="integer"/>\n`;
    const r = convertQti2(
      item(choice(' maxChoices="1"'), choiceDecl + decl).replace(
        '</assessmentItem>',
        '<responseProcessing template="http://www.imsglobal.org/question/qti_v2p2/rptemplates/match_correct"/></assessmentItem>',
      ),
    );
    expect(r.output).toContain('base-type="float"');
    expect(codes(r.report)).toContain('import.base-type-changed');
  });

  it('writes the standard response processing template URI of QTI 3.0', () => {
    const r = convertQti2(
      item(choice(), choiceDecl).replace(
        '</assessmentItem>',
        '<responseProcessing template="http://www.imsglobal.org/question/qti_v2p2/rptemplates/match_correct"/></assessmentItem>',
      ),
    );
    expect(find(root(r.output), 'qti-response-processing')?.attributes['template']).toBe(
      'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml',
    );
    expect(codes(r.report)).toContain('import.template-uri');
    expect(codes(r.report)).not.toContain('import.template-unknown');
  });

  it('[import:rq:rubricBlock:@use | info§5.120] gives a rubric block without use the use QTI 3.0 requires, and says so', () => {
    const body = (view: string) => `<rubricBlock view="${view}"><p>r</p></rubricBlock>`;
    for (const [view, use] of [
      ['candidate', 'instructions'],
      ['scorer', 'scoring'],
    ] as const) {
      const r = convertQti2(item(body(view)));
      expect(find(root(r.output), 'qti-rubric-block')?.attributes['use']).toBe(use);
      expect(codes(r.report)).toContain('import.required-attribute-written');
    }
  });
});

describe('class C: not converted, reported', () => {
  it('[import:el:infoControl | info§5.42] an information control becomes a details element with its title as the summary, reported as a warning', () => {
    const r = convertQti2(item(`<infoControl title="Glossary"><p>Keep me</p></infoControl>`));
    expect(codes(r.report)).toContain('import.element-replaced');
    expect(r.report.draft).toBe(false);
    const details = find(root(r.output), 'details');
    expect(find(details as XmlElement, 'summary')?.children).toEqual([
      { kind: 'text', value: 'Glossary' },
    ]);
    expect(JSON.stringify(details)).toContain('Keep me');
  });

  it('a place QTI 3.0 does not allow (an interaction in a blockquote) becomes a marker', () => {
    const r = convertQti2(item(`<blockquote>${choice()}</blockquote>`, choiceDecl));
    const m = r.report.messages.find((x) => x.code === 'import.child-not-allowed');
    expect(m).toMatchObject({
      level: 'error',
      element: 'choiceInteraction',
      path: '/assessmentItem/itemBody/blockquote/choiceInteraction',
    });
    expect(m?.line).toBe(5);
    expect(r.report.draft).toBe(true);
    expect(find(root(r.output), 'qti-choice-interaction')).toBeUndefined();
    expect(
      find(root(r.output), 'blockquote')?.children.some(
        (c) => c.kind === 'element' && c.attributes['class'] === IMPORT_MARKER_CLASS,
      ),
    ).toBe(true);
  });

  it('the marker keeps the 2.x element as escaped text in a pre block, and the message carries it', async () => {
    const r = convertQti2(item(`<blockquote>${choice()}</blockquote>`, choiceDecl));
    const m = r.report.messages.find((x) => x.code === 'import.child-not-allowed');
    expect(m?.source).toContain('<choiceInteraction');
    expect(m?.source).toContain('responseIdentifier="RESPONSE"');
    const quote = find(root(r.output), 'blockquote');
    const mk = quote?.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.attributes['class'] === IMPORT_MARKER_CLASS,
    );
    const pre = mk?.children.find((c): c is XmlElement => c.kind === 'element' && c.name === 'pre');
    expect(pre?.attributes['class']).toBe(IMPORT_ORIGINAL_CLASS);
    // The text node is the source itself; the serializer escapes it, so the output holds no element.
    expect(pre?.children).toEqual([{ kind: 'text', value: m?.source }]);
    expect(r.output).toContain('&lt;choiceInteraction');
    expect(find(root(r.output), 'qti-choice-interaction')).toBeUndefined();
    const results = await validateXsd({ marked: r.output ?? '' }, 'asi-3.0.1');
    expect({ errors: results['marked']?.errors }).toEqual({ errors: [] });
  });

  it('uses the marker text of the app when one is given', () => {
    const r = convertQti2(item(`<blockquote>${choice()}</blockquote>`, choiceDecl), {
      markerText: (m) => `[${m.code}]`,
    });
    expect(r.output).toContain('[import.child-not-allowed]');
  });

  it('[info§5.120] drops a 2.1 attribute that 3.0 no longer has, as a warning without a draft', () => {
    const r = convertQti2(
      item(`<p>Insert <gapText identifier="x" matchMax="1" fixed="true">a</gapText></p>`),
    );
    // gapText is not allowed in a paragraph either; the attribute message is for a legal place:
    expect(r.output).not.toBeNull();
    const ok = convertQti2(
      `<assessmentItem xmlns="${NS21}" identifier="i" title="t" adaptive="false" timeDependent="false"><responseDeclaration identifier="R" cardinality="multiple" baseType="directedPair"/><itemBody><gapMatchInteraction responseIdentifier="R" shuffle="false"><gapText identifier="x" matchMax="1" fixed="true">a</gapText><p><gap identifier="g1" fixed="true"/></p></gapMatchInteraction></itemBody></assessmentItem>`,
    );
    const w = ok.report.messages.filter((m) => m.code === 'import.attribute-not-converted');
    expect(w.map((m) => m.element)).toEqual(['gapText']); // fixed had no effect on gap
    expect(ok.report.draft).toBe(false);
    expect(ok.output).not.toContain('fixed');
  });

  it('writes role="list" for the ARIA role directory, which ARIA 1.2 removed, and says so', () => {
    const r = convertQti2(item(`<div role="directory"><p>x</p></div>`));
    expect(find(root(r.output), 'div')?.attributes['role']).toBe('list');
    expect(codes(r.report)).toContain('import.value-replaced');
  });

  it('leaves out a value that is not a whole number of 0 or more', () => {
    const r = convertQti2(item(choice(' maxChoices="-1"'), choiceDecl));
    expect(codes(r.report).filter((c) => c === 'import.value-not-converted')).toHaveLength(1);
    expect(
      find(root(r.output), 'qti-choice-interaction')?.attributes['max-choices'],
    ).toBeUndefined();
  });

  it('[import:at:sliderInteraction:@lowerBound | info§5.134.1] replaces a slider with a negative bound (only 2.1 allows it) by a marker, keeps the old values in the report and makes the item a draft', () => {
    const slider = `<sliderInteraction responseIdentifier="RESPONSE" lowerBound="-10" upperBound="10" step="1"/>`;
    const r = convertQti2(
      item(
        slider,
        `<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="float"/>\n`,
      ),
    );
    const m = r.report.messages.find((x) => x.code === 'import.value-not-valid');
    expect(m).toMatchObject({
      level: 'error',
      element: 'sliderInteraction',
      attribute: 'lowerBound',
    });
    expect(m?.was).toBe('responseIdentifier=RESPONSE lowerBound=-10 upperBound=10 step=1');
    expect(m?.text).toBe(
      'This slider went from -10 to 10; QTI 3 only allows from 0. Set it up again.',
    );
    expect(find(root(r.output), 'qti-slider-interaction')).toBeUndefined();
    expect(r.output).toContain('This slider went from -10 to 10');
    expect(r.report.draft).toBe(true);
  });

  it('leaves out a second use of an id, which 3.0 requires to be unique', () => {
    const r = convertQti2(item(`<p id="a">x</p><p id="a">y</p>`));
    expect(codes(r.report)).toContain('import.id-duplicate');
    expect(r.output?.match(/id="a"/g)).toHaveLength(1);
  });

  it('drops APIP accessibility elements with a warning', () => {
    const r = convertQti2(
      item('<p>x</p>').replace(
        '</itemBody>',
        '</itemBody><apip:apipAccessibility xmlns:apip="http://www.imsglobal.org/xsd/apip/apipv1p0/imsapip_qtiv1p0"><apip:externalSupplementalAccessibility/></apip:apipAccessibility>',
      ),
    );
    expect(codes(r.report)).toContain('import.apip-dropped');
    expect(r.output).not.toContain('apip');
  });

  it('warns about a response processing template that is not a standard one', () => {
    const r = convertQti2(
      item(choice(), choiceDecl).replace(
        '</assessmentItem>',
        '<responseProcessing template="http://example.org/rp/own"/></assessmentItem>',
      ),
    );
    expect(codes(r.report)).toContain('import.template-unknown');
  });
});

describe('what stays', () => {
  it('keeps MathML and moves the 2010 SSML namespace to the one of QTI 3.0', () => {
    const r = convertQti2(
      item(
        `<p><math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi></math> <span xmlns:s="http://www.w3.org/2010/10/synthesis"><s:sub alias="a">b</s:sub></span></p>`,
      ),
    );
    expect(r.output).toContain('<math xmlns="http://www.w3.org/1998/Math/MathML">');
    expect(r.output).toContain('http://www.w3.org/2001/10/synthesis');
    expect(r.output).not.toContain('2010/10/synthesis');
  });

  it('[import:el:label | info§5.82] the HTML5 label of 2.2 stays a label; the label of an inline choice becomes qti-label', async () => {
    const decl = `<responseDeclaration identifier="R" cardinality="single" baseType="identifier"/>
`;
    const r = convertQti2(
      item(
        `<p>Name <label xmlns="http://www.imsglobal.org/xsd/imsqtiv2p2_html5_v1p0">your town</label>, then pick <inlineChoiceInteraction responseIdentifier="R" shuffle="false"><label>Choose</label><inlineChoice identifier="A">a</inlineChoice><inlineChoice identifier="B">b</inlineChoice></inlineChoiceInteraction>.</p>`,
        decl,
      ),
    );
    expect(codes(r.report)).not.toContain('import.child-not-allowed');
    expect(r.output).toContain('<p>Name <label>your town</label>');
    expect(r.output).toContain('<qti-label>Choose</qti-label>');
    const v = await validateXsd({ 'i.xml': r.output ?? '' }, 'asi-3.0.1');
    expect(v['i.xml']?.errors).toEqual([]);
  });

  it('[import:el:label | info§5.82] a HTML5 label in a feedback block stands in its qti-content-body', async () => {
    const r = convertQti2(
      item(
        `<feedbackBlock outcomeIdentifier="FB" identifier="x" showHide="show"><p><label xmlns="http://www.imsglobal.org/xsd/imsqtiv2p2_html5_v1p0">Town</label></p></feedbackBlock>`,
        `<outcomeDeclaration identifier="FB" cardinality="single" baseType="identifier"/>\n`,
      ),
    );
    expect(r.output).toContain('<qti-content-body><p><label>Town</label></p></qti-content-body>');
    const v = await validateXsd({ 'i.xml': r.output ?? '' }, 'asi-3.0.1');
    expect(v['i.xml']?.errors).toEqual([]);
  });

  it('keeps text, comments and whitespace of the content', () => {
    const r = convertQti2(item(`<!-- note --><p>  keep   this </p>`));
    expect(r.output).toContain('<!-- note -->');
    expect(r.output).toContain('<p>  keep   this </p>');
  });
});

describe('the output is valid QTI 3.0.1', () => {
  it('validates against the ASI 3.0.1 schema when the report has no error', async () => {
    const cases: Record<string, string> = {
      choice: convertQti2(item(choice(), choiceDecl)).output ?? '',
      feedback:
        convertQti2(
          item(
            `<feedbackBlock outcomeIdentifier="FB" identifier="x" showHide="show"><p>Well done</p></feedbackBlock>`,
            `<outcomeDeclaration identifier="FB" cardinality="single" baseType="identifier"/>\n`,
          ),
        ).output ?? '',
      marker:
        convertQti2(item(`<infoControl title="Glossary"><p>Keep me</p></infoControl>`)).output ??
        '',
      markerInBlockquote:
        convertQti2(item(`<blockquote>${choice()}</blockquote>`, choiceDecl)).output ?? '',
      rubric:
        convertQti2(item(`<rubricBlock view="candidate"><p>r</p></rubricBlock>`)).output ?? '',
      template:
        convertQti2(
          item(choice(), choiceDecl).replace(
            '</assessmentItem>',
            '<responseProcessing template="http://www.imsglobal.org/question/qti_v2p2/rptemplates/match_correct"/></assessmentItem>',
          ),
        ).output ?? '',
    };
    const results = await validateXsd(cases, 'asi-3.0.1');
    for (const [name, r] of Object.entries(results))
      expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
  });
});

const intDecl = (id: string) =>
  `<outcomeDeclaration identifier="${id}" cardinality="single" baseType="integer"/>\n`;
const withRules = (decls: string, rules: string) =>
  item(choice(' maxChoices="1"'), choiceDecl + decls).replace(
    '</assessmentItem>',
    `<responseProcessing>${rules}</responseProcessing></assessmentItem>`,
  );
const int = (v: number) => `<baseValue baseType="integer">${String(v)}</baseValue>`;
const set = (id: string, e: string) => `<setOutcomeValue identifier="${id}">${e}</setOutcomeValue>`;
const baseType = (out: string | null, id: string): string | undefined =>
  parseXml(out ?? '')
    .root.children.flatMap((c) => (c.kind === 'element' ? [c] : []))
    .find((c) => c.name === 'qti-outcome-declaration' && c.attributes['identifier'] === id)
    ?.attributes['base-type'];
const problems = (out: string | null): string[] =>
  validate(parseDocument(out ?? ''))
    .filter((p) => p.severity === 'error')
    .map((p) => p.messageKey);

describe('an integer SCORE with rules of its own', () => {
  it('[import:rp-template-score-type | info§4.5] becomes a float together with the values and comparisons of its rules', () => {
    const r = convertQti2(
      withRules(
        intDecl('SCORE') + intDecl('MAXSCORE'),
        set('MAXSCORE', int(2)) +
          set('SCORE', `<sum><variable identifier="SCORE"/>${int(1)}</sum>`) +
          set('SCORE', `<sum>${int(1)}${int(1)}</sum>`) +
          `<responseCondition><responseIf><match><variable identifier="SCORE"/>${int(2)}</match>${set('SCORE', int(0))}</responseIf></responseCondition>`,
      ),
    );
    expect(r.output?.match(/base-type="integer"/g)).toBeNull();
    expect(r.output).toContain('<qti-base-value base-type="float">2</qti-base-value>');
    expect(problems(r.output)).toEqual([]);
    const m = r.report.messages.find((x) => x.code === 'import.base-type-changed');
    expect(m).toMatchObject({ level: 'info', variant: 'rules' });
    // Round trip: what is written is read and written again unchanged.
    expect(serializeXml(parseXml(r.output ?? ''))).toBe(r.output);
  });

  it('[import:rp-template-score-type | info§4.5] wraps a whole-number expression that is assigned to it', () => {
    const r = convertQti2(
      withRules(
        intDecl('SCORE') + intDecl('N'),
        set('N', int(3)) + set('SCORE', '<variable identifier="N"/>'),
      ),
    );
    expect(r.output).toContain('<qti-integer-to-float>');
    expect(baseType(r.output, 'N')).toBe('integer');
    expect(problems(r.output)).toEqual([]);
  });

  it('[import:rp-template-score-type | info§4.5] stays an integer when a rule needs a whole number', () => {
    const r = convertQti2(
      withRules(
        intDecl('SCORE') + intDecl('HALF'),
        set('SCORE', int(2)) +
          set('HALF', `<integerDivide><variable identifier="SCORE"/>${int(2)}</integerDivide>`),
      ),
    );
    expect(baseType(r.output, 'SCORE')).toBe('integer');
    expect(r.output).not.toContain('base-type="float"');
    expect(problems(r.output).filter((k) => !k.startsWith('validation.OUT-01'))).toEqual([]);
    const m = r.report.messages.find((x) => x.code === 'import.base-type-changed');
    expect(m).toMatchObject({ level: 'warning', variant: 'kept' });
    expect(m?.plain).toContain('need a whole number');
  });
});

describe('a scoring mistake that stands in the source', () => {
  const decl = (id: string, baseType: string) =>
    `<outcomeDeclaration identifier="${id}" cardinality="single" baseType="${baseType}"/>\n`;
  const said = (decls: string, rules: string) =>
    convertQti2(withRules(decls, rules)).report.messages.filter(
      (m) => m.code === 'import.source-error',
    );

  it('[info§4.5] says that a score that is no number has to be set up again', () => {
    const [m, ...more] = said(decl('SCORE', 'string'), '');
    expect(more).toEqual([]);
    expect(m).toMatchObject({ level: 'warning', variant: 'score-type' });
    expect(m?.line).toBeGreaterThan(1);
    expect(m?.plain).toContain('set up the score again in Scoring');
  });

  it('[info§5.130] names a rule that mixes whole and decimal numbers, and where it stands', () => {
    // HALF cannot become a float: another rule divides it as a whole number.
    const [m] = said(
      decl('MARK', 'integer') + decl('HALF', 'integer'),
      set('MARK', `<integerDivide><variable identifier="HALF"/>${int(2)}</integerDivide>`) +
        set('HALF', '<baseValue baseType="float">1.5</baseValue>'),
    );
    expect(m).toMatchObject({ level: 'warning', variant: 'rule-number' });
    expect(m?.text).toContain('HALF');
    expect(m?.line).toBeGreaterThan(1);
    expect(m?.plain).toContain('whole numbers and decimal numbers');
  });

  it('[info§5.130] tells apart a result that is missing, a missing table and another kind of value', () => {
    const variants = said(
      decl('A', 'identifier') + decl('B', 'integer'),
      set('A', int(1)) +
        set('NOPE', int(1)) +
        `<lookupOutcomeValue identifier="B">${int(1)}</lookupOutcomeValue>`,
    ).map((m) => m.variant);
    expect(variants).toEqual(['rule-type', 'rule-target', 'rule-table']);
  });

  it('[info§4.5] says nothing for a sound item, or twice about a kept integer score', () => {
    expect(
      said(decl('SCORE', 'float'), set('SCORE', '<baseValue baseType="float">1</baseValue>')),
    ).toEqual([]);
    expect(
      said(
        decl('SCORE', 'integer') + decl('HALF', 'integer'),
        set('HALF', `<integerDivide><variable identifier="SCORE"/>${int(2)}</integerDivide>`),
      ),
    ).toEqual([]);
  });
});

describe('a rule that mixes whole and decimal numbers', () => {
  const decl = (id: string, baseType: string) =>
    `<outcomeDeclaration identifier="${id}" cardinality="single" baseType="${baseType}"/>\n`;
  const float = (v: number) => `<baseValue baseType="float">${String(v)}</baseValue>`;
  const changed = (decls: string, rules: string) => {
    const r = convertQti2(withRules(decls, rules));
    return {
      out: r.output,
      said: r.report.messages
        .filter((m) => m.code === 'import.base-type-changed')
        .map((m) => m.variant),
      problems: problems(r.output),
    };
  };

  it('[info§5.130] writes a whole number that goes into a decimal result as a decimal number', () => {
    const r = changed(decl('MARK', 'float'), set('MARK', int(1)));
    expect(r.out).toContain('<qti-base-value base-type="float">1</qti-base-value>');
    expect(r.said).toEqual(['values']);
    expect(r.problems).toEqual([]);
  });

  it('[info§5.130] converts a whole-number expression with qti-integer-to-float', () => {
    const r = changed(
      decl('MARK', 'float'),
      set('MARK', `<integerDivide>${int(7)}${int(2)}</integerDivide>`),
    );
    expect(r.out).toContain('<qti-integer-to-float>');
    expect(r.problems).toEqual([]);
  });

  it('[info§5.130] declares a whole-number result as a float when a rule gives it decimals', () => {
    const r = changed(
      decl('N', 'integer') + decl('M', 'integer'),
      set('N', int(0)) +
        set('N', float(1.5)) +
        set('M', '<variable identifier="N"/>') +
        `<responseCondition><responseIf><match><variable identifier="N"/>${int(1)}</match>${set('N', int(2))}</responseIf></responseCondition>`,
    );
    expect(baseType(r.out, 'N')).toBe('float');
    expect(baseType(r.out, 'M')).toBe('float');
    expect(r.out).not.toContain('base-type="integer"');
    expect(r.said).toEqual(['result', 'result']);
    expect(r.problems).toEqual([]);
  });

  it('[info§5.130] leaves it when a rule needs the whole number, and still converts the score', () => {
    const r = changed(
      decl('SCORE', 'integer') + decl('HALF', 'integer') + decl('N', 'integer'),
      set('SCORE', int(1)) +
        set('HALF', float(1.5)) +
        set('N', `<integerDivide><variable identifier="HALF"/>${int(2)}</integerDivide>`),
    );
    expect(baseType(r.out, 'SCORE')).toBe('float');
    expect(baseType(r.out, 'HALF')).toBe('integer');
    expect(r.said).toEqual(['rules']);
    expect(r.problems).toEqual(['validation.RP-02.type-mismatch']);
  });
});
