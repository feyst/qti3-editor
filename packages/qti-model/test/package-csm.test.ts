import { describe, expect, it } from 'vitest';
import { cp, createItem, writePackage, type XmlElement } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * Curriculum Standards Metadata (`csm:curriculumStandardsMetadataSet`): impl§6.4 (CASE example),
 * impl§2.1.3, the CSM 1.1 XSD as imported by CP 3.0.1 (`ManifestMetadataDType`,
 * `ResourceMetadataDType`: at most one set, after `schema`/`schemaversion` or `qtiMetadata`, before
 * `lom`). ADR 0051 (aanvulling CSM).
 */
const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);
const manifestXml = (pkg: cp.QtiPackage): string =>
  dec(writePackage(pkg).files.get('imsmanifest.xml'));
const reopen = (xml: string): cp.QtiPackage =>
  cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(xml)]])).package as cp.QtiPackage;
const valid = async (xml: string): Promise<void> => {
  expect((await validateXsd({ m: xml })).m).toMatchObject({ valid: true, schema: 'cp-3.0.1' });
};
const withItem = (): { pkg: cp.QtiPackage; id: string } => {
  const pkg = cp.createPackage({ identifier: 'P' });
  const r = cp.addItem(pkg, createItem({ identifier: 'q1', title: 'Q1', lang: 'nl' }), {
    path: 'items/q1.xml',
  });
  return { pkg, id: r.identifier };
};

const GOALS: cp.CurriculumStandards = {
  resourceLabel: 'Fractions',
  resourcePartId: 'RESPONSE',
  goals: [
    {
      provider: 'CASE',
      region: 'NL',
      version: '2024',
      label: 'Add fractions',
      uri: 'https://example.org/CFItems/a1',
      guid: 'a1',
    },
    { provider: 'CASE', region: 'NL', version: '2024', guid: 'a2' },
    { provider: 'CASE', region: 'BE', guid: 'b1' },
    { provider: 'Other', guid: 'o1', label: 'Other list' },
    { guid: 'plain' },
  ],
};

describe('curriculum standards metadata (impl§6.4; CSM 1.1)', () => {
  it('[cp-3.0.1:csm:GUID | cp-3.0.1:csm:caseItemURI | cp-3.0.1:csm:curriculumStandardsMetadata | cp-3.0.1:csm:curriculumStandardsMetadata/@providerId | cp-3.0.1:csm:curriculumStandardsMetadataSet | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourceLabel | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourcePartId | cp-3.0.1:csm:label | cp-3.0.1:csm:labelledGUID | cp-3.0.1:csm:setOfGUIDs | cp-3.0.1:csm:setOfGUIDs/@region | cp-3.0.1:csm:setOfGUIDs/@version] impl§6.4: every element and attribute round trips on the manifest, XSD-valid, and the reopened package reads the same', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    expect(cp.setCurriculumStandards(pkg, 'manifest', GOALS)).toEqual([]);
    const xml = manifestXml(pkg);
    for (const n of [
      'curriculumStandardsMetadataSet',
      'curriculumStandardsMetadata',
      'setOfGUIDs',
      'labelledGUID',
      'label',
      'caseItemURI',
      'GUID',
    ])
      expect(xml, n).toContain(`<csm:${n}`);
    for (const a of [
      'resourceLabel="Fractions"',
      'resourcePartId="RESPONSE"',
      'providerId="CASE"',
      'region="NL"',
      'version="2024"',
    ])
      expect(xml, a).toContain(a);
    await valid(xml);
    const back = cp.readCurriculumStandards(reopen(xml), 'manifest');
    expect(back?.resourceLabel).toBe('Fractions');
    expect(back?.resourcePartId).toBe('RESPONSE');
    expect([...(back?.goals ?? [])].sort((a, b) => a.guid.localeCompare(b.guid))).toEqual(
      [...GOALS.goals].sort((a, b) => a.guid.localeCompare(b.guid)),
    );
  });

  it('[cp-3.0.1:csm:GUID | cp-3.0.1:csm:caseItemURI | cp-3.0.1:csm:curriculumStandardsMetadata | cp-3.0.1:csm:curriculumStandardsMetadata/@providerId | cp-3.0.1:csm:curriculumStandardsMetadataSet | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourceLabel | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourcePartId | cp-3.0.1:csm:label | cp-3.0.1:csm:labelledGUID | cp-3.0.1:csm:setOfGUIDs | cp-3.0.1:csm:setOfGUIDs/@region | cp-3.0.1:csm:setOfGUIDs/@version] impl§6.4: reading and writing a package unchanged is byte for byte lossless', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.setCurriculumStandards(pkg, 'manifest', GOALS);
    const xml = manifestXml(pkg);
    expect(manifestXml(reopen(xml))).toBe(xml);
    const again = reopen(xml);
    cp.setCurriculumStandards(
      again,
      'manifest',
      cp.readCurriculumStandards(again, 'manifest') as cp.CurriculumStandards,
    );
    expect(manifestXml(again)).toBe(xml);
  });

  it('[cp-3.0.1:csm:curriculumStandardsMetadata | cp-3.0.1:csm:curriculumStandardsMetadata/@providerId | cp-3.0.1:csm:setOfGUIDs | cp-3.0.1:csm:setOfGUIDs/@region | cp-3.0.1:csm:setOfGUIDs/@version | cp-3.0.1:csm:labelledGUID] impl§6.4: goals of one provider, region and version share a setOfGUIDs, a provider has one curriculumStandardsMetadata', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.setCurriculumStandards(pkg, 'manifest', GOALS);
    const xml = manifestXml(pkg);
    const count = (re: RegExp): number => xml.match(re)?.length ?? 0;
    expect(count(/<csm:curriculumStandardsMetadata[ >]/g)).toBe(3); // CASE, Other, none
    expect(count(/<csm:setOfGUIDs[ >]/g)).toBe(4); // CASE NL 2024, CASE BE, Other, none
    expect(count(/<csm:labelledGUID>/g)).toBe(5);
    expect(xml).toMatch(
      /<csm:setOfGUIDs region="NL" version="2024">(?:(?!<\/csm:setOfGUIDs>)[\s\S])*a1(?:(?!<\/csm:setOfGUIDs>)[\s\S])*a2/,
    );
  });

  it('[cp-3.0.1:csm:labelledGUID | cp-3.0.1:csm:label | cp-3.0.1:csm:caseItemURI | cp-3.0.1:csm:GUID] impl§6.4 (CASE example): a goal has an optional label and address and a required code, in that order', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.setCurriculumStandards(pkg, 'manifest', {
      goals: [{ label: 'L', uri: 'https://example.org/CFItems/x', guid: ' x-1 ' }],
    });
    const xml = manifestXml(pkg);
    expect(xml).toMatch(
      /<csm:label>L<\/csm:label>\s*<csm:caseItemURI>https:\/\/example.org\/CFItems\/x<\/csm:caseItemURI>\s*<csm:GUID>x-1<\/csm:GUID>/,
    );
    await valid(xml);
  });

  it('[cp-3.0.1:csm:GUID | cp-3.0.1:csm:labelledGUID] impl§6.4: a goal without a GUID is not written (the schema requires it), and no goals removes the set and the empty metadata of a resource', () => {
    const { pkg, id } = withItem();
    const owner = { resource: id };
    cp.setCurriculumStandards(pkg, owner, { goals: [{ guid: '  ', label: 'no code' }] });
    expect(manifestXml(pkg)).not.toContain('csm:');
    cp.setCurriculumStandards(pkg, owner, { goals: [{ guid: 'g' }] });
    expect(cp.readCurriculumStandards(pkg, owner)?.goals).toEqual([{ guid: 'g' }]);
    cp.setCurriculumStandards(pkg, owner, { goals: [] });
    expect(cp.readCurriculumStandards(pkg, owner)).toBeUndefined();
    expect(manifestXml(pkg)).not.toContain('csm:');
  });

  it('[cp-3.0.1:csm:curriculumStandardsMetadataSet | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourceLabel | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourcePartId] impl§6.4: on a resource the set stands after qtiMetadata and before lom, there is only one, and the other resources are untouched', async () => {
    const { pkg, id } = withItem();
    cp.setLom(pkg, { resource: id }, { title: { en: 'Q1' } });
    cp.setCurriculumStandards(
      pkg,
      { resource: id },
      { resourcePartId: 'RESPONSE', goals: [{ guid: 'g1' }] },
    );
    cp.setCurriculumStandards(
      pkg,
      { resource: id },
      { resourceLabel: 'Part', goals: [{ guid: 'g2' }] },
    );
    const xml = manifestXml(pkg);
    expect(xml.match(/<csm:curriculumStandardsMetadataSet[ >]/g)).toHaveLength(1);
    const at = (s: string): number => xml.indexOf(s);
    expect(at('<qtim:qtiMetadata')).toBeLessThan(at('<csm:curriculumStandardsMetadataSet'));
    expect(at('<csm:curriculumStandardsMetadataSet')).toBeLessThan(at('<lom:lom'));
    expect(cp.readCurriculumStandards(pkg, { resource: id })).toEqual({
      resourceLabel: 'Part',
      goals: [{ guid: 'g2' }],
    });
    expect(cp.readCurriculumStandards(pkg, 'manifest')).toBeUndefined();
    await valid(xml);
    // changing the LOM afterwards does not move the set
    cp.setLom(pkg, { resource: id }, { title: { en: 'Q1b' } });
    expect(manifestXml(pkg).indexOf('<csm:curriculumStandardsMetadataSet')).toBeLessThan(
      manifestXml(pkg).indexOf('<lom:lom'),
    );
  });

  it('[cp-3.0.1:csm:GUID | cp-3.0.1:csm:caseItemURI | cp-3.0.1:csm:curriculumStandardsMetadata | cp-3.0.1:csm:curriculumStandardsMetadata/@providerId | cp-3.0.1:csm:curriculumStandardsMetadataSet | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourceLabel | cp-3.0.1:csm:curriculumStandardsMetadataSet/@resourcePartId | cp-3.0.1:csm:label | cp-3.0.1:csm:labelledGUID | cp-3.0.1:csm:setOfGUIDs | cp-3.0.1:csm:setOfGUIDs/@region | cp-3.0.1:csm:setOfGUIDs/@version] impl§6.4 (ADR 0051 aanvulling CSM, point 2): a set as it arrived keeps its layout (separate sets with equal provider, region and version) until a goal is added or changed', async () => {
    const { pkg, id } = withItem();
    cp.setCurriculumStandards(pkg, { resource: id }, { goals: [{ guid: 'a', provider: 'CASE' }] });
    const one = manifestXml(pkg);
    const set = /<csm:setOfGUIDs>[\s\S]*?<\/csm:setOfGUIDs>/.exec(one)?.[0] as string;
    const second = set.replace('>a<', '>b<');
    const arrived = reopen(one.replace(set, set + second));
    const owner = { resource: id };
    const read = cp.readCurriculumStandards(arrived, owner) as cp.CurriculumStandards;
    expect(read.goals.map((g) => g.guid)).toEqual(['a', 'b']);
    const before = manifestXml(arrived);
    expect(before.match(/<csm:setOfGUIDs>/g)).toHaveLength(2);
    // writing back what was read changes nothing
    cp.setCurriculumStandards(arrived, owner, read);
    expect(manifestXml(arrived)).toBe(before);
    // a changed goal writes the merged form
    cp.setCurriculumStandards(arrived, owner, {
      goals: [...read.goals, { guid: 'c', provider: 'CASE' }],
    });
    expect(manifestXml(arrived).match(/<csm:setOfGUIDs>/g)).toHaveLength(1);
    await valid(manifestXml(arrived));
  });
});

describe('qtim:qtiMetadata with toolVendor (md§2.3, md§2.5.1)', () => {
  it('[md-3.0:qtim:qtiMetadata | md-3.0:qtim:toolVendor] md§2.5.1#Derived_String256: toolVendor is a manual value written with the derived metadata, cut at 256 characters, read back, XSD-valid', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addItem(pkg, createItem({ identifier: 'q1', title: 'Q1', lang: 'nl' }), {
      path: 'items/q1.xml',
      manual: { toolVendor: 'V'.repeat(300) },
    });
    const xml = manifestXml(pkg);
    expect(xml).toContain(`<qtim:toolVendor>${'V'.repeat(256)}</qtim:toolVendor>`);
    await valid(xml);
    const meta = cp
      .getResources(reopen(xml).manifest.root)[0]
      ?.element.children.find(
        (c): c is XmlElement => c.kind === 'element' && c.name === 'metadata',
      );
    const q = meta?.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qtiMetadata',
    ) as XmlElement;
    expect(cp.readQtiMetadata(q).toolVendor).toBe('V'.repeat(256));
  });
});
