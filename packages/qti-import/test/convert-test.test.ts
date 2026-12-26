import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allowedChildren, parseItem, parseXml, rp, type XmlElement } from '@qti3-editor/qti-model';
import { convertSection2, convertStimulus2, convertTest2, convertTestDocument } from '../src';
import { ELEMENT_MAP } from '../src/generated/mapping';
import { examples2Dir, requireCorpus, validateXsd } from './helpers';

const data = (f: string): string => readFileSync(join(import.meta.dirname, 'data', f), 'utf8');
const FULL = data('test22-full.xml');
const OPERATORS = data('test22-outcomes.xml');
const SECTION = data('section22.xml');
const STIMULUS = data('stimulus22.xml');
const MATCHTABLE = data('test22-matchtable.xml');

const valid = async (xml: string | null): Promise<string[]> => {
  const r = await validateXsd({ 'doc.xml': xml ?? '' }, 'asi-3.0.1');
  return r['doc.xml']?.errors ?? ['no result'];
};
const NS = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const names = (xml: string): Set<string> =>
  new Set([...xml.matchAll(/<([A-Za-z][\w-]*)[\s/>]/g)].map((m) => m[1] ?? ''));
const walk = (el: XmlElement, f: (e: XmlElement) => void): void => {
  f(el);
  for (const c of el.children) if (c.kind === 'element') walk(c, f);
};
const find = (el: XmlElement, name: string): XmlElement | undefined => {
  let found: XmlElement | undefined;
  walk(el, (e) => {
    if (!found && e.name === name) found = e;
  });
  return found;
};
const codes = (r: { report: { messages: readonly { code: string }[] } }): string[] =>
  r.report.messages.map((m) => m.code);

describe('assessmentTest', () => {
  const r = convertTest2(FULL);

  it('[info§4.4 Root_AssessmentTest] converts to qti-assessment-test; the result is XSD-valid', async () => {
    expect(r.output).toContain('<qti-assessment-test');
    expect(r.output).toContain('xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"');
    expect(r.output).toContain('tool-name="authoring"');
    expect(r.report.version).toBe('2.2');
    expect(await valid(r.output)).toEqual([]);
  });

  it('[info§5.157 Data_TestFeedback] only the wrapping of rubric blocks and feedback is reported (info)', () => {
    expect(r.report.counts).toEqual({ info: 3, warning: 0, error: 0 });
    expect(new Set(codes(r))).toEqual(new Set(['import.content-wrapped']));
    expect(r.report.draft).toBe(false);
  });

  // One test per element of the structure of the test that the mapping names.
  const STRUCTURE = [
    'assessmentTest',
    'testPart',
    'assessmentSection',
    'assessmentSectionRef',
    'assessmentItemRef',
    'itemSessionControl',
    'timeLimits',
    'preCondition',
    'branchRule',
    'selection',
    'ordering',
    'rubricBlock',
    'templateDefault',
    'variableMapping',
    'weight',
    'outcomeDeclaration',
    'defaultValue',
    'outcomeProcessing',
    'outcomeCondition',
    'outcomeIf',
    'outcomeElseIf',
    'outcomeElse',
    'setOutcomeValue',
    'exitTest',
    'testVariables',
    'testFeedback',
  ];
  // The title names the row of the import matrix; the scan of the coverage test expands `${name}`
  // over the literal list above (a computed ref in a title cannot be read).
  for (const name of STRUCTURE)
    it(`[import:el:${name}] <${name}> gets its QTI 3 element`, () => {
      expect(ELEMENT_MAP[name]).toBeDefined();
      expect(FULL).toContain(`<${name}`);
      expect(r.output).toContain(`<${ELEMENT_MAP[name] ?? ''}`);
      expect(r.output).not.toMatch(new RegExp(`<${name}[ />]`));
    });

  it('[info§4.5 Root_OutcomeDeclaration] attributes get their 3.0 names', () => {
    expect(r.output).toContain('normal-maximum="10"');
    expect(r.output).toContain('mastery-value="5.5"');
  });

  it('[info§7.19 Derived_ItemSessionControl] attributes are written as given and never added', () => {
    const doc = parseXml(
      convertTest2(
        FULL.replace(
          '<itemSessionControl maxAttempts="3"/>',
          '<itemSessionControl allowComment="true"/>',
        ),
      ).output ?? '',
    ).root;
    const all: XmlElement[] = [];
    walk(doc, (e) => {
      if (e.name === 'qti-item-session-control') all.push(e);
    });
    expect(
      all.find((e) => Object.keys(e.attributes).join() === 'allow-comment')?.attributes,
    ).toEqual({
      'allow-comment': 'true',
    });
    expect(all.find((e) => e.attributes['max-attempts'] === '1')?.attributes).toEqual({
      'max-attempts': '1',
    });
    const bare = convertTest2(
      FULL.replace('<itemSessionControl maxAttempts="1"/>', '<itemSessionControl/>'),
    ).output;
    expect(bare).toContain('<qti-item-session-control/>');
  });

  it('[info§7.40 Derived_TimeLimits] a negative time is not converted: warning, attribute left out, still valid', async () => {
    const out = convertTest2(FULL.replace('maxTime="3600"', 'maxTime="-5"'));
    const m = out.report.messages.find((x) => x.code === 'import.value-not-converted');
    expect(m?.level).toBe('warning');
    expect(m?.attribute).toBe('maxTime');
    expect(await valid(out.output)).toEqual([]);
  });

  it('[ADR 0063] an element of another vocabulary that 3.0 does not allow is left out with a warning; xi:include stays', async () => {
    const out = convertTest2(
      FULL.replace(
        '<assessmentItemRef identifier="I2" href="items/i2.xml"/>',
        '<assessmentItemRef identifier="I2" href="items/i2.xml"><x:note xmlns:x="urn:example">hi</x:note></assessmentItemRef>' +
          '<xi:include xmlns:xi="http://www.w3.org/2001/XInclude" href="sections/s9.xml"/>',
      ),
    );
    expect(out.output).not.toContain('urn:example');
    expect(out.output).toContain('include');
    const m = out.report.messages.find((x) => x.code === 'import.foreign-dropped');
    expect(m?.level).toBe('warning');
    expect(m?.path).toContain('/assessmentItemRef[2]/note');
    expect(await valid(out.output)).toEqual([]);
  });

  it('[info§4.4] QTI 2.1 tests are converted the same way', async () => {
    const out = convertTest2(FULL.replace(NS, 'http://www.imsglobal.org/xsd/imsqti_v2p1'));
    expect(out.report.version).toBe('2.1');
    expect(await valid(out.output)).toEqual([]);
  });
});

describe('the operators and rules of outcome processing', () => {
  const r = convertTest2(OPERATORS);
  const used = names(OPERATORS);

  it('[info§5.102 Data_OutcomeProcessing] the whole file is converted without a message and is XSD-valid', async () => {
    // The fixture assigns every operator to one float outcome: a whole number is written as a float
    // (info§5.130), the other kinds of value are source mistakes (RP-02).
    expect(
      r.report.messages.filter((m) => m.code !== 'import.source-error' && m.variant !== 'values'),
    ).toEqual([]);
    expect(await valid(r.output)).toEqual([]);
  });

  const operators = [...used].filter(
    (n) =>
      ELEMENT_MAP[n] !== undefined &&
      !['assessmentTest', 'testPart', 'assessmentSection', 'assessmentItemRef'].includes(n),
  );
  // Computed from the file, so no spec ref in the title: the import matrix rows of these elements
  // are covered by mapping.test.ts (every element row).
  for (const name of operators)
    it(`<${name}> gets its QTI 3 element`, () => {
      expect(r.output).toContain(`<${ELEMENT_MAP[name] ?? ''}`);
      expect(r.output).not.toMatch(new RegExp(`<${name}[ />]`));
    });

  it('every element that 3.0 allows in a test outside rubric and feedback content has a fixture here', () => {
    const stop = new Set([
      'qti-rubric-block',
      'qti-test-feedback',
      'qti-stimulus-body',
      'qti-catalog-info',
    ]);
    const reached = new Set<string>();
    const queue = ['qti-assessment-test', 'qti-assessment-section', 'qti-assessment-stimulus'];
    for (let n = queue.pop(); n !== undefined; n = queue.pop()) {
      if (reached.has(n)) continue;
      reached.add(n);
      if (stop.has(n)) continue;
      for (const c of allowedChildren(n))
        if ((c.ns === null || c.ns?.includes('asi')) && c.name.startsWith('qti-'))
          queue.push(c.name);
    }
    const from2 = new Map(Object.entries(ELEMENT_MAP).map(([a, b]) => [b, a]));
    // No 2.x counterpart: the CAT reference elements (tested below) and what 3.0 added.
    const only3 = new Set([
      'qti-adaptive-selection',
      'qti-adaptive-engine-ref',
      'qti-adaptive-settings-ref',
      'qti-usagedata-ref',
      'qti-metadata-ref',
      'qti-context-declaration',
      // Never written by the import: a match table becomes an interpolation table (ADR 0065).
      'qti-match-table',
      'qti-match-table-entry',
      'qti-catalog-info',
    ]);
    const covered = new Set([
      ...names(FULL),
      ...names(OPERATORS),
      ...names(SECTION),
      ...names(STIMULUS),
      ...names(MATCHTABLE),
    ]);
    const missing = [...reached]
      .filter((n) => !only3.has(n))
      .map((n) => from2.get(n) ?? `?${n}`)
      .filter((n) => !covered.has(n));
    expect(missing).toEqual([]);
  });
});

describe('lookup tables (ADR 0065)', () => {
  const matchTest = (table: string): string =>
    MATCHTABLE.replace(/<matchTable.*<\/matchTable>/s, table);
  /** The result of a lookup the way info§5.78 describes it: the first entry with source value at most the value. */
  const interpolate = (table: XmlElement, x: number): string | undefined => {
    for (const e of table.children)
      if (e.kind === 'element' && Number(e.attributes['source-value']) <= x)
        return e.attributes['target-value'];
    return table.attributes['default-value'];
  };

  it('[import:el:matchTable | info§5.78 | info§5.90] a match table is written as an interpolation table and is XSD-valid', async () => {
    const r = convertTest2(MATCHTABLE);
    expect(r.output).not.toContain('qti-match-table');
    expect(r.output).toContain('<qti-interpolation-table default-value="0">');
    expect(codes(r)).toEqual(['import.match-table-converted']);
    expect(r.report.messages[0]?.level).toBe('info');
    expect(r.report.messages[0]?.text).toContain('of X');
    expect(await valid(r.output)).toEqual([]);
  });

  it('[import:el:matchTable | info§5.78 | info§5.90] the interpolation table gives the same answer as the match table for every whole number', async () => {
    const r = convertTest2(
      matchTest(
        '<matchTable defaultValue="none"><matchTableEntry sourceValue="3" targetValue="c"/><matchTableEntry sourceValue="1" targetValue="a"/><matchTableEntry sourceValue="2" targetValue="b"/><matchTableEntry sourceValue="-4" targetValue="z"/><matchTableEntry sourceValue="9" targetValue="n"/></matchTable>',
      ),
    );
    const table = find(parseXml(r.output ?? '').root, 'qti-interpolation-table');
    const expected = new Map([
      [3, 'c'],
      [1, 'a'],
      [2, 'b'],
      [-4, 'z'],
      [9, 'n'],
    ]);
    for (let x = -8; x <= 14; x++)
      expect(interpolate(table as XmlElement, x)).toBe(expected.get(x) ?? 'none');
    // Adjacent sources get no extra entry between them.
    const sources = table?.children
      .filter((c): c is XmlElement => c.kind === 'element')
      .map((c) => c.attributes['source-value']);
    expect(sources).toEqual(['10', '9', '4', '3', '2', '1', '-3', '-4']);
    expect(await valid(r.output)).toEqual([]);
  });

  it('[import:el:matchTable | info§5.78 | info§5.90] the rp engine gives the same outcome for the match table and the converted interpolation table', () => {
    const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
    const entries: Array<[number, string]> = [
      [3, 'c'],
      [1, 'a'],
      [2, 'b'],
      [-4, 'z'],
      [9, 'n'],
      [12, 'p'],
    ];
    const match = `<qti-match-table default-value="none">${entries
      .map(([k, v]) => `<qti-match-table-entry source-value="${String(k)}" target-value="${v}"/>`)
      .join('')}</qti-match-table>`;
    const converted = convertTest2(
      matchTest(
        `<matchTable defaultValue="none">${entries
          .map(([k, v]) => `<matchTableEntry sourceValue="${String(k)}" targetValue="${v}"/>`)
          .join('')}</matchTable>`,
      ),
    ).output?.match(/<qti-interpolation-table.*<\/qti-interpolation-table>/s)?.[0];
    expect(converted).toBeDefined();
    const run = (table: string, n: number): unknown => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${ASI}" identifier="i" title="t" adaptive="false" time-dependent="false">
<qti-response-declaration identifier="N" cardinality="single" base-type="integer"/>
<qti-outcome-declaration identifier="OUT" cardinality="single" base-type="string">${table}</qti-outcome-declaration>
<qti-item-body><p>x</p></qti-item-body>
<qti-response-processing><qti-lookup-outcome-value identifier="OUT"><qti-variable identifier="N"/></qti-lookup-outcome-value></qti-response-processing>
</qti-assessment-item>`;
      const result = rp.runResponseProcessing(parseItem(xml).root, {
        responses: {
          N: rp.decodeValue({
            cardinality: 'single',
            baseType: 'integer',
            value: n,
          }),
        },
        templateValues: {},
        random: rp.seededRandom(1),
      });
      return rp.encodeValue(result.outcomes['OUT'] ?? null);
    };
    for (let n = -8; n <= 16; n++) {
      const want = entries.find(([k]) => k === n)?.[1] ?? 'none';
      const viaMatch = run(match, n);
      expect(viaMatch).toMatchObject({ value: want });
      expect(run(converted ?? '', n)).toEqual(viaMatch);
    }
  });

  it('[import:el:matchTable | info§5.78 | info§5.90] a match table without a default value cannot be expressed: error, the table is left out, the test is a draft', async () => {
    const r = convertTest2(
      matchTest('<matchTable><matchTableEntry sourceValue="1" targetValue="10"/></matchTable>'),
    );
    expect(r.report.draft).toBe(true);
    const m = r.report.messages[0];
    expect(m?.level).toBe('error');
    expect(m?.code).toBe('import.element-not-converted');
    expect(r.output).not.toContain('qti-match-table');
    expect(r.output).not.toContain('qti-interpolation-table');
    expect(await valid(r.output)).toEqual([]);
  });
});

describe('adaptive selection (IMS CAT)', () => {
  const CAT = join(
    examples2Dir,
    'CAT/CAT_Test01_Adaptive_CitoCat/CAT_Test01_Adaptive_CitoCat/tests/i15211325298566765/test.xml',
  );
  const have = requireCorpus(CAT);

  it.runIf(have)(
    '[info§4.4] the official CitoCat test: selection becomes qti-adaptive-selection, XSD-valid',
    async () => {
      const r = convertTest2(readFileSync(CAT, 'utf8'));
      expect(codes(r)).toEqual(['import.adaptive-selection']);
      expect(r.report.messages[0]?.level).toBe('info');
      const sel = find(parseXml(r.output ?? '').root, 'qti-adaptive-selection');
      expect(
        sel?.children.filter((c): c is XmlElement => c.kind === 'element').map((c) => c.name),
      ).toEqual([
        'qti-adaptive-engine-ref',
        'qti-adaptive-settings-ref',
        'qti-usagedata-ref',
        'qti-metadata-ref',
      ]);
      expect(r.output).not.toContain('qti-selection');
      expect(r.output).toContain('href="cat/assessmentSection-2_settings.data"');
      expect(await valid(r.output)).toEqual([]);
    },
  );

  it.runIf(have)(
    '[info§4.4] an ordering next to the adaptive selection is left out with a warning',
    async () => {
      const src = readFileSync(CAT, 'utf8').replace(
        '</selection>',
        '</selection><ordering shuffle="true"/>',
      );
      const r = convertTest2(src);
      expect(r.report.messages.map((m) => m.level)).toEqual(['info', 'warning']);
      expect(await valid(r.output)).toEqual([]);
    },
  );

  it.runIf(have)(
    '[info§4.4] other elements of the CAT namespace are left out with a warning',
    () => {
      const src = readFileSync(CAT, 'utf8').replace(
        '</adaptiveItemSelection>',
        '<other identifier="o" href="x"/></adaptiveItemSelection>',
      );
      const r = convertTest2(src);
      expect(new Set(codes(r))).toEqual(
        new Set(['import.foreign-dropped', 'import.adaptive-selection']),
      );
    },
  );
});

// EchoAdapt writes the same selection in the namespace of TAO, "a temporary namespace" by its own
// comment: without it the section played as an ordinary draw of one question, with no note.
describe('adaptive selection in the temporary namespace of the EchoAdapt example', () => {
  const ECHO = join(
    examples2Dir,
    'CAT/CAT_Test01_Adaptive_EchoAdapt/CAT_Test01_Adaptive_EchoAdapt/tests/i15211325298566765/test.xml',
  );

  it.runIf(requireCorpus(ECHO))(
    '[info§4.4] the official EchoAdapt test: selection becomes qti-adaptive-selection, XSD-valid',
    async () => {
      const r = convertTest2(readFileSync(ECHO, 'utf8'));
      expect(codes(r)).toEqual(['import.adaptive-selection']);
      const sel = find(parseXml(r.output ?? '').root, 'qti-adaptive-selection');
      expect(
        sel?.children.filter((c): c is XmlElement => c.kind === 'element').map((c) => c.name),
      ).toEqual([
        'qti-adaptive-engine-ref',
        'qti-adaptive-settings-ref',
        'qti-usagedata-ref',
        'qti-metadata-ref',
      ]);
      expect(r.output).not.toContain('qti-selection');
      expect(await valid(r.output)).toEqual([]);
    },
  );
});

describe('assessmentSection (a file of its own)', () => {
  it('[info§4.2 Root_AssessmentSection] converts to qti-assessment-section; XSD-valid', async () => {
    const r = convertSection2(SECTION);
    expect(r.output).toContain('<qti-assessment-section');
    expect(r.output).toContain('<qti-rubric-block');
    expect(r.output).toContain('<qti-assessment-item-ref');
    expect(r.report.counts).toEqual({ info: 1, warning: 0, error: 0 });
    expect(await valid(r.output)).toEqual([]);
  });

  it('[info§7.5 Derived_AssessmentSectionRef] a section file with a nested section and a reference is valid', async () => {
    const r = convertSection2(
      SECTION.replace(
        '</assessmentSection>',
        '<assessmentSection identifier="N" title="n" visible="false"><assessmentItemRef identifier="J2" href="j2.xml"/></assessmentSection><assessmentSectionRef identifier="R" href="other.xml"/></assessmentSection>',
      ),
    );
    expect(r.output).toContain('<qti-assessment-section-ref');
    expect(await valid(r.output)).toEqual([]);
  });
});

describe('assessmentStimulus', () => {
  it('[info§4.3 Root_AssessmentStimulus] converts to qti-assessment-stimulus with stylesheet and body; XSD-valid', async () => {
    const r = convertStimulus2(STIMULUS);
    expect(r.output).toContain('<qti-assessment-stimulus');
    expect(r.output).toContain('<qti-stylesheet');
    expect(r.output).toContain('<qti-stimulus-body');
    expect(r.report.messages).toEqual([]);
    expect(await valid(r.output)).toEqual([]);
  });

  it('[info§5.137 Data_StimulusBody] an interaction in the body is not allowed in 3.0; it is reported, the rest stays', async () => {
    const r = convertStimulus2(
      STIMULUS.replace(
        '</stimulusBody>',
        '<choiceInteraction responseIdentifier="R" maxChoices="1"><simpleChoice identifier="A">a</simpleChoice></choiceInteraction></stimulusBody>',
      ),
    );
    expect(r.report.draft).toBe(true);
    expect(r.output).toContain('Title');
    expect(await valid(r.output)).toEqual([]);
  });
});

describe('what is not a test document', () => {
  it('[ADR 0063] a document of another kind, 3.0 or not XML gets an error and no output', () => {
    const wrong = convertTestDocument(SECTION, 'test');
    expect(wrong.output).toBeNull();
    expect(codes(wrong)).toEqual(['import.wrong-root']);
    expect(wrong.report.messages[0]?.text).toContain('assessmentSection');
    expect(
      convertTest2('<assessmentTest xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"/>').report
        .messages[0]?.code,
    ).toBe('import.already-qti3');
    expect(convertTest2('<a').report.messages[0]?.code).toBe('import.not-xml');
  });
});

describe('the official 2.2 tests', () => {
  const files = [
    'CAT/CAT_Test01_Adaptive_EchoAdapt/test.xml',
    'CAT/CAT_Test01_Adaptive_EchoAdapt/CAT_Test01_Adaptive_EchoAdapt/tests/i15211325298566765/test.xml',
    'CAT/CAT_Test01_Adaptive_CitoCat/CAT_Test01_Adaptive_CitoCat/tests/i15211325298566765/test.xml',
  ];
  for (const f of files)
    it.runIf(requireCorpus(join(examples2Dir, f)))(
      `[info§4.4] ${f} converts without errors and is XSD-valid`,
      async () => {
        const r = convertTest2(readFileSync(join(examples2Dir, f), 'utf8'));
        expect(r.report.counts.error).toBe(0);
        expect(await valid(r.output)).toEqual([]);
      },
    );
});
