import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertManifest, convertPackage, convertResourceType, convertUsageData } from '../src';
import { runXmllint } from '@qti3-editor/xmllint-runner';
import { examples2Dir, repoRoot, requireCorpus, validateXsd } from './helpers';

const CP2 = 'http://www.imsglobal.org/xsd/imscp_v1p1';
const manifest = (
  resources: string,
  schema = 'QTIv2.2 Package',
  extra = '',
  attrs = '',
): string => `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="${CP2}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="M1" xsi:schemaLocation="${CP2} http://www.imsglobal.org/xsd/qti/qtiv2p2/qtiv2p2_imscpv1p2_v1p0.xsd"${attrs}>
<metadata><schema>${schema}</schema><schemaversion>1.0.0</schemaversion>${extra}</metadata>
<organizations/>
<resources>${resources}</resources>
</manifest>`;

const kids = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && (!name || c.name === name));
const resourcesOf = (out: string | null): XmlElement[] => {
  expect(out).not.toBeNull();
  return kids(kids(parseXml(out ?? '').root, 'resources')[0] as XmlElement, 'resource');
};
const valid = async (xml: string | null): Promise<string[]> => {
  const r = await validateXsd({ 'imsmanifest.xml': xml ?? '' }, 'cp-3.0.1');
  return r['imsmanifest.xml']?.errors ?? ['no result'];
};

// [cp-3.0.1:imscp:resource/@type] one case per 2.x resource type.
const TYPES: Array<[string, string]> = [
  ['imsqti_item_xmlv2p1', 'imsqti_item_xmlv3p0'],
  ['imsqti_item_xmlv2p2', 'imsqti_item_xmlv3p0'],
  ['imsqti_test_xmlv2p1', 'imsqti_test_xmlv3p0'],
  ['imsqti_test_xmlv2p2', 'imsqti_test_xmlv3p0'],
  ['imsqti_section_xmlv2p1', 'imsqti_section_xmlv3p0'],
  ['imsqti_section_xmlv2p2', 'imsqti_section_xmlv3p0'],
  ['imsqti_stimulus_xmlv2p2', 'imsqti_stimulus_xmlv3p0'],
  ['imsqti_fragment_xmlv2p2', 'imsqti_fragment_xmlv3p0'],
  ['imsqti_outcomes_xmlv2p2', 'imsqti_outcomes_xmlv3p0'],
  ['imsqti_rptemplate_xmlv2p2', 'imsqti_rptemplate_xmlv3p0'],
  ['imsqti_resprocessing_xmlv2p1', 'imsqti_resprocessing_xmlv3p0'],
  ['imsqti_usagedata_xmlv2p2', 'qtiusagedata/xml'],
  ['webcontent', 'webcontent'],
];

describe('resource types', () => {
  for (const [from, to] of TYPES)
    it(`[cp-3.0.1:imscp:resource/@type] ${from} becomes ${to} and the manifest is XSD-valid`, async () => {
      expect(convertResourceType(from)).toBe(to);
      const r = convertManifest(
        manifest(
          `<resource identifier="r1" type="${from}" href="a/r1.xml"><file href="a/r1.xml"/></resource>`,
        ),
      );
      expect(resourcesOf(r.output)[0]?.attributes['type']).toBe(to);
      expect(await valid(r.output)).toEqual([]);
      expect(r.report.counts.error).toBe(0);
    });
});

describe('the manifest', () => {
  it('[cp-3.0.1] namespace, schema, schemaversion and schema location are 3.0.1; info for the type', async () => {
    const r = convertManifest(manifest(''));
    expect(r.output).toContain('http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1');
    expect(r.output).toContain('<schema>QTI Package</schema>');
    expect(r.output).toContain('<schemaversion>3.0.1</schemaversion>');
    expect(r.output).not.toContain('qtiv2p2');
    expect(r.report.version).toBe('2.2');
    expect(r.report.messages.map((m) => m.code)).toEqual(['import.manifest-schema']);
    expect(await valid(r.output)).toEqual([]);
  });

  it.each([
    ['QTIv2.1 Package', 'QTI Package'],
    ['QTIv2.1 Item Bank Package', 'QTI Item Bank'],
    ['QTIv2.2 Item Bank Package', 'QTI Item Bank'],
    ['QTIv2.2 Object Bank Package', 'QTI Object Bank'],
  ])('[cp-3.0.1] %s is %s', async (from, to) => {
    const r = convertManifest(manifest('', from));
    expect(r.output).toContain(`<schema>${to}</schema>`);
    expect(await valid(r.output)).toEqual([]);
  });

  it('[ADR 0063] input that is no 2.x manifest or already 3.0 gives no output and an error', () => {
    expect(convertManifest('<a/>').output).toBeNull();
    expect(convertManifest('<x').report.messages[0]?.code).toBe('import.not-xml');
    const three = convertManifest(
      manifest('').replace(CP2, 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1'),
    );
    expect(three.output).toBeNull();
    expect(three.report.messages[0]?.code).toBe('import.already-qti3');
  });

  it('[cp-3.0.1] a resource without file gets the href as file; a doubled file is listed once', async () => {
    const r = convertManifest(
      manifest(
        `<resource identifier="a" type="imsqti_item_xmlv2p2" href="a.xml"/>
<resource identifier="b" type="imsqti_item_xmlv2p2" href="b.xml"><file href="b.xml"/><file href="img/x.png"/><file href="img/x.png"/></resource>`,
      ),
    );
    const [a, b] = resourcesOf(r.output);
    expect(kids(a as XmlElement, 'file').map((f) => f.attributes['href'])).toEqual(['a.xml']);
    expect(kids(b as XmlElement, 'file').map((f) => f.attributes['href'])).toEqual([
      'b.xml',
      'img/x.png',
    ]);
    expect(await valid(r.output)).toEqual([]);
  });

  it('[cp-3.0.1] dependencies stay; one on a missing or omitted resource is dropped with a warning', async () => {
    const r = convertManifest(
      manifest(
        `<resource identifier="t" type="imsqti_test_xmlv2p2" href="t.xml"><file href="t.xml"/><dependency identifierref="i1"/><dependency identifierref="i1"/><dependency identifierref="gone"/><dependency identifierref="i2"/></resource>
<resource identifier="i1" type="imsqti_item_xmlv2p2" href="i1.xml"><file href="i1.xml"/></resource>
<resource identifier="i2" type="imsqti_item_xmlv2p2" href="i2.xml"><file href="i2.xml"/></resource>`,
      ),
      { omit: new Map([['i2', 'broken']]) },
    );
    const t = resourcesOf(r.output)[0] as XmlElement;
    expect(kids(t, 'dependency').map((d) => d.attributes['identifierref'])).toEqual(['i1']);
    expect(resourcesOf(r.output).map((x) => x.attributes['identifier'])).toEqual(['t', 'i1']);
    const codes = r.report.messages.map((m) => m.code);
    expect(codes.filter((c) => c === 'import.dependency-dropped')).toHaveLength(2);
    expect(codes).toContain('import.resource-not-converted');
    expect(await valid(r.output)).toEqual([]);
  });

  it('[cp-3.0.1:imscp:metadata[ResourceMetadataDType]] LOM is kept, qtiMetadata moves to the 3.0 namespace, order follows the XSD', async () => {
    const lom = `<lom xmlns="http://ltsc.ieee.org/xsd/LOM"><general><title><string language="en">Sum</string></title></general></lom>`;
    const qm = `<qtiMetadata xmlns="http://www.imsglobal.org/xsd/imsqti_metadata_v2p2"><timeDependent>false</timeDependent><interactionType>choiceInteraction</interactionType><toolName>x</toolName></qtiMetadata>`;
    const r = convertManifest(
      manifest(
        `<resource identifier="a" type="imsqti_item_xmlv2p2" href="a.xml"><metadata>${lom}${qm}</metadata><file href="a.xml"/></resource>`,
      ),
    );
    const md = kids(resourcesOf(r.output)[0] as XmlElement, 'metadata')[0] as XmlElement;
    expect(kids(md).map((c) => c.name)).toEqual(['qtiMetadata', 'lom']);
    expect(kids(md)[0]?.ns).toBe('http://www.imsglobal.org/xsd/imsqti_metadata_v3p0');
    expect(r.output).toContain('Sum');
    expect(r.output).not.toContain('imsqti_metadata_v2p');
    expect(r.report.messages.map((m) => m.code)).toEqual(['import.manifest-schema']);
    expect(await valid(r.output)).toEqual([]);
  });

  it('[cp-3.0.1] metadata with a prefix (qtim:) and the 2.1 namespace is converted too', async () => {
    const r = convertManifest(
      manifest(
        `<resource identifier="a" type="imsqti_item_xmlv2p1" href="a.xml"><metadata><qtim:qtiMetadata xmlns:qtim="http://www.imsglobal.org/xsd/imsqti_metadata_v2p1"><qtim:feedbackType>adaptive</qtim:feedbackType></qtim:qtiMetadata></metadata><file href="a.xml"/></resource>`,
        'QTIv2.1 Package',
      ),
    );
    expect(r.output).toContain('imsqti_metadata_v3p0');
    expect(r.output).not.toContain('v2p1"');
    expect(await valid(r.output)).toEqual([]);
  });

  it('[cp-3.0.1] metadata 3.0 has no place for is dropped and reported: legacy imsmd, a second lom, variant', async () => {
    const legacy = `<lom xmlns="http://www.imsglobal.org/xsd/imsmd_v1p2"><general><title><langstring>x</langstring></title></general></lom>`;
    const lom = `<lom xmlns="http://ltsc.ieee.org/xsd/LOM"/>`;
    const r = convertManifest(
      manifest(
        `<resource identifier="a" type="imsqti_item_xmlv2p2" href="a.xml"><metadata>${legacy}${lom}${lom}</metadata><file href="a.xml"/><variant xmlns="http://www.imsglobal.org/xsd/qti/qtiv2p1/imscp_extensionv1p2" identifier="v"/></resource>`,
      ),
    );
    const codes = r.report.messages.map((m) => m.code);
    expect(codes).toContain('import.legacy-metadata');
    expect(codes.filter((c) => c === 'import.manifest-dropped')).toHaveLength(2);
    expect(r.report.counts.warning).toBe(3);
    expect(await valid(r.output)).toEqual([]);
  });

  it('[cp-3.0.1] organizations content and unknown attributes are dropped with a warning', async () => {
    const r = convertManifest(
      manifest('', 'QTIv2.2 Package', '', ' version="1.1"').replace(
        '<organizations/>',
        '<organizations><organization identifier="o"/></organizations>',
      ),
    );
    expect(r.report.messages.filter((m) => m.level === 'warning')).toHaveLength(2);
    expect(r.output).not.toContain('<organization ');
    expect(await valid(r.output)).toEqual([]);
  });

  it('[ADR 0063] position: a message names the line of the resource in the 2.x manifest', () => {
    const r = convertManifest(
      manifest(
        '\n<resource identifier="a" type="imsqti_item_xmlv2p2" href="a.xml"/>',
        'QTIv2.2 Package',
      ),
      { omit: new Map([['a', 'x']]) },
    );
    const m = r.report.messages.find((x) => x.code === 'import.resource-not-converted');
    expect(m?.line).toBe(6);
  });
});

describe('usage data', () => {
  it('[QTI 3.0 usage data] the namespace moves and the schema location with it; a foreign file stays with a warning', () => {
    const u = `<usageData xmlns="http://www.imsglobal.org/xsd/imsqti_usagedata_v2p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqti_usagedata_v2p2 x.xsd"><ordinaryStatistic name="p"><targetObject identifier="i1"/><value baseType="float"><value>0.5</value></value></ordinaryStatistic></usageData>`;
    const r = convertUsageData(u);
    expect(r.output).toContain('imsqti_usagedata_v3p0');
    expect(r.output).not.toContain('v2p2');
    expect(r.report.messages[0]?.level).toBe('info');
    const foreign = convertUsageData('<stats/>');
    expect(foreign.output).toBe('<stats/>');
    expect(foreign.report.messages[0]?.level).toBe('warning');
  });
});

describe('the whole package', () => {
  const item = (id: string) =>
    `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="${id}" title="t" adaptive="false" timeDependent="false">
<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"><correctResponse><value>A</value></correctResponse></responseDeclaration>
<itemBody><choiceInteraction responseIdentifier="RESPONSE" shuffle="false" maxChoices="1"><prompt>Pick</prompt><simpleChoice identifier="A">a</simpleChoice><simpleChoice identifier="B">b</simpleChoice></choiceInteraction></itemBody>
</assessmentItem>`;
  const enc = (s: string) => new TextEncoder().encode(s);

  it('[ADR 0063] items are converted, other files stay, an unconverted test is left out with its dependants fixed', async () => {
    const files = new Map<string, Uint8Array>([
      [
        'imsmanifest.xml',
        enc(
          manifest(
            `<resource identifier="i1" type="imsqti_item_xmlv2p2" href="items/i1.xml"><file href="items/i1.xml"/><file href="img/a.png"/></resource>
<resource identifier="t1" type="imsqti_rptemplate_xmlv2p2" href="t1.xml"><file href="t1.xml"/><dependency identifierref="i1"/></resource>
<resource identifier="u1" type="imsqti_usagedata_xmlv2p2" href="u1.xml"><file href="u1.xml"/></resource>`,
          ),
        ),
      ],
      ['items/i1.xml', enc(item('i1'))],
      ['img/a.png', new Uint8Array([1, 2, 3])],
      ['t1.xml', enc('<responseProcessing xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2"/>')],
      ['u1.xml', enc('<usageData xmlns="http://www.imsglobal.org/xsd/imsqti_usagedata_v2p2"/>')],
    ]);
    const before = new Map(files);
    const r = convertPackage(files);
    expect(files).toEqual(before);
    expect(r.files).not.toBeNull();
    const out = r.files as Map<string, Uint8Array>;
    expect(out.get('img/a.png')).toEqual(new Uint8Array([1, 2, 3]));
    expect(new TextDecoder().decode(out.get('items/i1.xml'))).toContain('qti-assessment-item');
    expect(out.has('t1.xml')).toBe(false);
    expect(r.report.omitted).toEqual(['t1']);
    const m = new TextDecoder().decode(out.get('imsmanifest.xml'));
    expect(m).toContain('qtiusagedata/xml');
    expect(m).not.toContain('t1.xml');
    expect(await valid(m)).toEqual([]);
    expect(r.report.counts.error).toBeGreaterThan(0);
    expect(Object.keys(r.report.documents)).toEqual(['items/i1.xml', 'u1.xml']);
  });

  it('[ADR 0063] a document converter can be injected (tests, sections arrive later)', () => {
    const files = new Map<string, Uint8Array>([
      [
        'imsmanifest.xml',
        enc(
          manifest(
            `<resource identifier="t1" type="imsqti_test_xmlv2p2" href="t1.xml"><file href="t1.xml"/></resource>`,
          ),
        ),
      ],
      ['t1.xml', enc('<old/>')],
    ]);
    const r = convertPackage(files, {
      convertDocument: (_xml, kind) => ({
        output: `<new kind="${kind}"/>`,
        report: {
          version: '2.2',
          messages: [],
          counts: { info: 0, warning: 0, error: 0 },
          draft: true,
        },
      }),
    });
    expect(new TextDecoder().decode(r.files?.get('t1.xml'))).toBe('<new kind="test"/>');
    expect(r.report.drafts).toEqual(['t1.xml']);
    expect(r.report.omitted).toEqual([]);
  });

  it('[ADR 0063] a resource type that names only the version (imsqti_v2p1) is the type of its document', () => {
    const bytes = (t: string): Uint8Array => new TextEncoder().encode(t);
    const list = (type: string): Uint8Array =>
      bytes(
        `<manifest xmlns="${CP2}" identifier="M"><metadata/><organizations/><resources><resource identifier="R" type="${type}" href="a%20b.xml"><file href="a%20b.xml"/></resource></resources></manifest>`,
      );
    const item = bytes(
      '<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p1" identifier="i" title="t" adaptive="false" timeDependent="false"><itemBody><p>x</p></itemBody></assessmentItem>',
    );
    const convert = (type: string, document: Uint8Array) =>
      convertPackage(
        new Map([
          ['imsmanifest.xml', list(type)],
          ['a b.xml', document],
        ]),
      );
    const { files, report } = convert('imsqti_v2p1', item);
    expect(report.version).toBe('2.1');
    expect(report.omitted).toEqual([]);
    const out = resourcesOf(new TextDecoder().decode(files?.get('imsmanifest.xml')));
    expect(out.map((r) => r.attributes['type'])).toEqual(['imsqti_item_xmlv3p0']);
    expect(new TextDecoder().decode(files?.get('a b.xml'))).toContain('<qti-assessment-item');
    // A file that is no QTI 2.x document does not become one because of the type.
    expect(convert('imsqti_v2p1', bytes('<other/>')).files).toBeNull();
  });

  it('[ADR 0063] no manifest or no 2.x package gives no files and an error', () => {
    expect(convertPackage(new Map()).files).toBeNull();
    expect(convertPackage(new Map([['imsmanifest.xml', enc('<a/>')]])).files).toBeNull();
  });
});

describe('the official 2.2 example packages', () => {
  const dirs = [
    'items',
    'CAT/CAT_Test01_Adaptive_CitoCat/CAT_Test01_Adaptive_CitoCat',
    'CAT/CAT_Test01_Adaptive_EchoAdapt/CAT_Test01_Adaptive_EchoAdapt',
  ];
  for (const d of dirs)
    it.runIf(requireCorpus(join(examples2Dir, d, 'imsmanifest.xml')))(
      `[cp-3.0.1] the manifest of ${d} converts to an XSD-valid one`,
      async () => {
        const text = readFileSync(join(examples2Dir, d, 'imsmanifest.xml'), 'utf8');
        const r = convertManifest(text);
        expect(r.output).not.toBeNull();
        expect(r.report.counts.error).toBe(0);
        expect(await valid(r.output)).toEqual([]);
      },
    );
});

// ---- usage data and the CAT files -----------------------------------------------------------

const USAGE_XSD = readFileSync(
  join(
    repoRoot,
    'spec/xsd/purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_usagedatav3p0_v1p0.xsd',
  ),
  'utf8',
);
const validUsage = async (xml: string): Promise<string[]> => {
  const r = await runXmllint({
    xml: [{ fileName: 'u.xml', contents: xml }],
    schema: [{ fileName: 'usage.xsd', contents: USAGE_XSD }],
  });
  return r.errors.map((e) => e.rawMessage);
};
const usage = (ns: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<usageData xmlns="${ns}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" glossary="http://example.org/g">
  <ordinaryStatistic name="p_value" glossary="http://example.org/g#p" context="http://example.org/ctx" caseCount="120" stdError="0.1" stdDeviation="0.3" lastUpdated="2020-01-31">
    <targetObject identifier="item1" partIdentifier="part1"/>
    <value baseType="float" fieldIdentifier="mean">0.75</value>
  </ordinaryStatistic>
  <categorizedStatistic name="choiceShare" context="http://example.org/ctx">
    <targetObject identifier="item2"/>
    <targetObject identifier="item3"/>
    <mapping lowerBound="0" upperBound="1" defaultValue="0.1">
      <mapEntry mapKey="A" mappedValue="0.6" caseSensitive="true"/>
      <mapEntry mapKey="B" mappedValue="0.4"/>
    </mapping>
  </categorizedStatistic>
</usageData>`;

describe('usage data (qtiusagedata/xml)', () => {
  // Unchanged between 2.1, 2.2 and 3.0 (imsqti_usagedata_v2p1.xsd, _v2p2.xsd, imsqti_usagedatav3p0_v1p0.xsd), but for the
  // optional objectType of 3.0 and the namespace.
  for (const [v, ns] of [
    ['2.1', 'http://www.imsglobal.org/xsd/imsqti_usagedata_v2p1'],
    ['2.2', 'http://www.imsglobal.org/xsd/imsqti_usagedata_v2p2'],
  ] as const)
    it(`[cp-3.0.1:imscp:resource/@type | qtiusagedata/xml] usage data of QTI ${v} gets the 3.0 namespace, keeps every element and attribute, and is valid`, async () => {
      const r = convertUsageData(usage(ns));
      expect(r.output).not.toBeNull();
      expect(r.output).toContain('http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0');
      expect(r.output).not.toContain('usagedata_v2');
      for (const keep of [
        'caseCount="120"',
        'stdError="0.1"',
        'lastUpdated="2020-01-31"',
        'partIdentifier="part1"',
        'fieldIdentifier="mean"',
        'caseSensitive="true"',
        'defaultValue="0.1"',
        '>0.75<',
      ])
        expect(r.output).toContain(keep);
      expect(await validUsage(r.output ?? '')).toEqual([]);
      expect(r.report.messages.map((m) => m.level)).toEqual(['info']);
    });

  it('[ADR 0063] an empty usage-data file is kept; a file that is not XML is an error', () => {
    const empty = convertUsageData('');
    expect(empty.output).toBe('');
    expect(empty.report.messages[0]?.level).toBe('info');
    expect(convertUsageData('<usageData').output).toBeNull();
  });
});

describe('the CAT files of a test (IMS CAT)', () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const test = `<?xml version="1.0" encoding="UTF-8"?>
<assessmentTest xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="T" title="t">
 <testPart identifier="P" navigationMode="linear" submissionMode="individual">
  <assessmentSection identifier="S" title="s" visible="true">
   <selection><adaptiveItemSelection xmlns="https://purl.imsglobal.org/spec/cat/v1p0/schema/xsd/qtiv2-ais.xsd">
     <adaptiveEngineRef identifier="engine" href="https://cat.example.org"/>
     <adaptiveSettingsRef identifier="settings" href="cat/settings.data"/>
     <qtiUsagedataRef identifier="usagedata" href="cat/usage.xml"/>
     <qtiMetadataRef identifier="metadata" href="cat/meta.json"/>
   </adaptiveItemSelection></selection>
   <assessmentItemRef identifier="I1" href="../items/i1.xml"/>
  </assessmentSection>
 </testPart>
</assessmentTest>`;
  const files = (): Map<string, Uint8Array> =>
    new Map<string, Uint8Array>([
      [
        'imsmanifest.xml',
        enc(
          manifest(
            `<resource identifier="t" type="imsqti_test_xmlv2p2" href="tests/t/test.xml"><file href="tests/t/test.xml"/><file href="tests/t/cat/settings.data"/><file href="tests/t/cat/usage.xml"/><file href="tests/t/cat/meta.json"/></resource>`,
          ),
        ),
      ],
      ['tests/t/test.xml', enc(test.replace('../items/i1.xml', '../../items/i1.xml'))],
      ['tests/t/cat/settings.data', enc('{"stopCondition":"x"}')],
      ['tests/t/cat/usage.xml', enc(usage('http://www.imsglobal.org/xsd/imsqti_usagedata_v2p2'))],
      ['tests/t/cat/meta.json', enc('[]')],
    ]);

  it('[info§4.4] the usage data a test refers to is converted; settings and metadata are kept byte for byte', async () => {
    const r = convertPackage(files());
    const out = r.files as Map<string, Uint8Array>;
    expect(new TextDecoder().decode(out.get('tests/t/cat/usage.xml'))).toContain('usagedata_v3p0');
    expect(await validUsage(new TextDecoder().decode(out.get('tests/t/cat/usage.xml')))).toEqual(
      [],
    );
    expect(out.get('tests/t/cat/settings.data')).toEqual(enc('{"stopCondition":"x"}'));
    expect(out.get('tests/t/cat/meta.json')).toEqual(enc('[]'));
    expect(new TextDecoder().decode(out.get('tests/t/test.xml'))).toContain(
      'qti-adaptive-selection',
    );
    expect(r.report.documents['tests/t/cat/settings.data']?.messages[0]?.code).toBe(
      'import.cat-file-kept',
    );
    expect(r.report.documents['tests/t/cat/meta.json']?.messages[0]?.code).toBe(
      'import.cat-file-kept',
    );
    expect(r.report.documents['tests/t/cat/usage.xml']?.messages[0]?.code).toBe('import.usagedata');
    expect(r.report.counts.error).toBe(0);
    expect(await valid(new TextDecoder().decode(out.get('imsmanifest.xml')))).toEqual([]);
  });
});

describe('the official CitoCat package', () => {
  const dir = join(examples2Dir, 'CAT/CAT_Test01_Adaptive_CitoCat/CAT_Test01_Adaptive_CitoCat');
  const have = requireCorpus(join(dir, 'imsmanifest.xml'));
  const read = (d: string, base = ''): Map<string, Uint8Array> => {
    const out = new Map<string, Uint8Array>();
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) for (const [k, v] of read(p, `${base}${f}/`)) out.set(k, v);
      else out.set(`${base}${f}`, new Uint8Array(readFileSync(p)));
    }
    return out;
  };
  it.runIf(have)(
    '[ADR 0063] converts: valid manifest, the test with its adaptive selection, the files kept',
    async () => {
      const input = read(dir);
      const r = convertPackage(input);
      const out = r.files as Map<string, Uint8Array>;
      const text = (p: string): string => new TextDecoder().decode(out.get(p));
      expect(await valid(text('imsmanifest.xml'))).toEqual([]);
      const test = 'tests/i15211325298566765/test.xml';
      expect(text(test)).toContain('qti-adaptive-selection');
      expect(r.report.omitted).toEqual([]);
      expect(out.get('tests/i15211325298566765/cat/assessmentSection-2_usagedata.xml')).toEqual(
        input.get('tests/i15211325298566765/cat/assessmentSection-2_usagedata.xml'),
      );
      expect(text('items/i15211309494372699/style/custom/tao-user-styles.css')).toBe(
        new TextDecoder().decode(
          input.get('items/i15211309494372699/style/custom/tao-user-styles.css'),
        ),
      );
    },
  );
});
