import { describe, expect, it } from 'vitest';
import { cp, serializeXml, writePackage, type XmlElement } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * Tests that bind the packaging rows of the coverage matrix to the spec (md§2.7 LOM profile, impl§6
 * content packaging, impl§6.6 AfA DRD, CP 3.0.1 XSD). A title starts with the ids of the rows it
 * covers, so the matrix can link them (`packages/conformance/src/coverage.ts`).
 */
const make = (): cp.QtiPackage => cp.createPackage({ identifier: 'P' });
const manifestXml = (pkg: cp.QtiPackage): string =>
  cp.bytesToText(writePackage(pkg).files.get('imsmanifest.xml') as Uint8Array);
const reopen = (xml: string): cp.QtiPackage =>
  cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(xml)]])).package as cp.QtiPackage;

/**
 * Writes `patch` into the manifest LOM, then checks: no errors, every `lom:<name>` element is in the
 * output, the output is valid against CP 3.0.1 (which imports the loose LOM binding), and a reopened
 * package reads the same fields back.
 */
async function lomRoundTrip(patch: cp.LomPatch, names: readonly string[]): Promise<string> {
  const pkg = make();
  expect(cp.setLom(pkg, 'manifest', patch).filter((m) => m.severity === 'error')).toEqual([]);
  const xml = manifestXml(pkg);
  for (const n of names) expect(xml, `<lom:${n}`).toContain(`<lom:${n}`);
  const r = (await validateXsd({ m: xml })).m;
  expect(r).toMatchObject({ valid: true, schema: 'cp-3.0.1' });
  expect(cp.readLomRecords(reopen(xml), 'manifest')[0]?.fields).toMatchObject(patch);
  return xml;
}

describe('manifest structure (impl§6, CP 3.0.1 XSD)', () => {
  it('[cp-3.0.1:imscp:organizations | cp-3.0.1:imscp:resources | cp-3.0.1:imscp:resource/@identifier | cp-3.0.1:imscp:resource/@type] impl§6: an empty organizations, a resources element, and a resource with identifier and type, valid against CP 3.0.1', async () => {
    const pkg = make();
    cp.addFile(pkg, 'a.png', new Uint8Array([1]));
    cp.addResource(pkg.manifest.root, {
      identifier: 'RES1',
      type: 'webcontent',
      href: 'a.png',
      files: ['a.png'],
    });
    const xml = manifestXml(pkg);
    expect(xml).toMatch(/<organizations\s*\/>/);
    expect(xml).toContain('<resources>');
    expect(xml).toContain('identifier="RES1"');
    expect(xml).toContain('type="webcontent"');
    expect((await validateXsd({ m: xml })).m).toMatchObject({ valid: true, schema: 'cp-3.0.1' });
    const back = cp.getResources(reopen(xml).manifest.root);
    expect(back.map((r) => [r.identifier, r.type])).toEqual([['RES1', 'webcontent']]);
    expect(cp.checkPackage(reopen(xml)).filter((m) => m.severity === 'error')).toEqual([]);
  });

  it('[cp-3.0.1:imscp:manifest/@xml:base | cp-3.0.1:imscp:resources/@xml:base | cp-3.0.1:imscp:resource/@xml:base] CP 3.0.1 (read and kept, not edited): an opened package with xml:base keeps it and its files when it is saved', async () => {
    const manifest = `<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M" xml:base="m/"><organizations/><resources xml:base="r/"><resource identifier="R" type="webcontent" href="f.png" xml:base="x/"><file href="f.png"/></resource></resources></manifest>`;
    const png = new Uint8Array([9, 8, 7]);
    const opened = cp.openPackageData({
      files: [
        { path: 'imsmanifest.xml', bytes: cp.textToBytes(manifest) },
        { path: 'm/r/x/f.png', bytes: png },
      ],
    });
    expect(opened.messages.filter((m) => m.severity === 'error')).toEqual([]);
    const saved = cp.toPackageData(opened.opened?.package as cp.QtiPackage).data;
    const byPath = new Map(saved.files.map((f) => [f.path, f.bytes]));
    expect([...(byPath.get('m/r/x/f.png') ?? [])]).toEqual([9, 8, 7]);
    const xml = cp.bytesToText(byPath.get('imsmanifest.xml') as Uint8Array);
    expect(xml).toContain('xml:base="m/"');
    expect(xml).toContain('xml:base="r/"');
    expect(xml).toContain('xml:base="x/"');
    expect(saved.files.length).toBe(2);
    const result = (await validateXsd({ m: xml })).m;
    expect(result?.errors).toEqual([]);
    expect((await validateXsd({ m: xml })).m).toMatchObject({ valid: true });
  });

  it('[cp-3.0.1:imscp:manifest/@xml:base | cp-3.0.1:imscp:resources/@xml:base | cp-3.0.1:imscp:resource/@xml:base] impl§6: xml:base on manifest, resources and resource add up to the directory of a file, and survive a round trip', async () => {
    const pkg = make();
    cp.addFile(pkg, 'm/r/x/f.png', new Uint8Array([1]));
    // the resource is added before the bases are set: `addResource` takes package paths, relative to the base there is
    const resource = cp.addResource(pkg.manifest.root, {
      identifier: 'R',
      type: 'webcontent',
      href: 'f.png',
      files: ['f.png'],
    });
    pkg.manifest.root.attributes['xml:base'] = 'm/';
    resource.attributes['xml:base'] = 'x/';
    const resources = pkg.manifest.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
    ) as XmlElement;
    resources.attributes['xml:base'] = 'r/';
    const info = cp.getResources(pkg.manifest.root)[0] as cp.ResourceInfo;
    expect(cp.resourceFilePaths(pkg.manifest.root, info)).toEqual(['m/r/x/f.png']);
    expect(cp.checkPackage(pkg).filter((m) => m.severity === 'error')).toEqual([]);
    const xml = manifestXml(pkg);
    const again = reopen(xml);
    expect(serializeXml(again.manifest)).toBe(serializeXml(pkg.manifest));
    expect(
      cp.resourceFilePaths(
        again.manifest.root,
        cp.getResources(again.manifest.root)[0] as cp.ResourceInfo,
      ),
    ).toEqual(['m/r/x/f.png']);
    expect((await validateXsd({ m: xml })).m).toMatchObject({ valid: true });
  });
});

describe('AfA DRD in a CP 3.0.0 variant (impl§6.6, ADR 0009, ADR 0015)', () => {
  const DRD = 'http://www.imsglobal.org/xsd/imsafa_v3p0';
  const afa = [
    ['accessMode', 'visual'],
    ['accessModeAdapted', 'auditory'],
    ['adaptationType', 'captions'],
    ['adaptationDetail', 'subtitle'],
    ['adaptationMediaType', 'video'],
    ['atInteroperable', 'true'],
    ['apiInteroperable', 'true'],
    ['controlFlexibility', 'fullKeyboardControl'],
    ['displayTransformability', 'fontSize'],
    ['educationalComplexityOfAdaptation', 'lower'],
    ['educationalLevelOfAdaptation', 'primary'],
    ['hasAdaptation', 'R2'],
    ['isAdaptationOf', 'R1'],
    ['isFullAdaptationOf', 'R1'],
    ['isPartialAdaptationOf', 'R1'],
    ['languageOfAdaptation', 'nl'],
  ] as const;
  const xml = (): string =>
    `<manifest xmlns="${cp.CP_NAMESPACE}" xmlns:cpext="${cp.CP_EXTENSION_NAMESPACE}" xmlns:drd="${DRD}" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="R1" type="imsqti_item_xmlv3p0" href="i.xml"><file href="i.xml"/><cpext:variant identifier="V1" identifierref="R2"><cpext:metadata><drd:accessForAllResource>${afa
      .map(([n, v]) => `<drd:${n}>${v}</drd:${n}>`)
      .join(
        '',
      )}<drd:hazard>flashing</drd:hazard></drd:accessForAllResource></cpext:metadata></cpext:variant></resource><resource identifier="R2" type="webcontent" href="a.mp4"><file href="a.mp4"/></resource></resources></manifest>`;

  it('[cp-3.0.1:cpext:variant | cp-3.0.1:cpext:variant/@identifier | cp-3.0.1:cpext:variant/@identifierref | cp-3.0.1:cpext:metadata] impl§6 (CP 3.0.0): a variant is read with its identifier and the resource it varies, and kept when the manifest is written as read', () => {
    const doc = cp.parseManifest(xml());
    const r = cp.getResources(doc.root)[0];
    expect(r?.variants).toHaveLength(1);
    expect(r?.variants[0]?.attributes).toMatchObject({ identifier: 'V1', identifierref: 'R2' });
    const kept = cp.writeManifest(doc, { cpVersion: 'preserve' }).xml;
    expect(kept).toContain('<cpext:variant identifier="V1" identifierref="R2">');
    expect(kept).toContain('<cpext:metadata>');
  });

  it('[cp-3.0.1:afa:accessForAllResource | cp-3.0.1:afa:accessMode | cp-3.0.1:afa:accessModeAdapted | cp-3.0.1:afa:adaptationType | cp-3.0.1:afa:adaptationDetail | cp-3.0.1:afa:adaptationMediaType | cp-3.0.1:afa:atInteroperable | cp-3.0.1:afa:apiInteroperable | cp-3.0.1:afa:controlFlexibility | cp-3.0.1:afa:displayTransformability | cp-3.0.1:afa:educationalComplexityOfAdaptation | cp-3.0.1:afa:educationalLevelOfAdaptation | cp-3.0.1:afa:hasAdaptation | cp-3.0.1:afa:hazard | cp-3.0.1:afa:isAdaptationOf | cp-3.0.1:afa:isFullAdaptationOf | cp-3.0.1:afa:isPartialAdaptationOf | cp-3.0.1:afa:languageOfAdaptation] impl§6.6: AfA DRD values are kept when read as 3.0.0, and named one by one when the upgrade to 3.0.1 has to drop them', () => {
    const doc = cp.parseManifest(xml());
    const kept = cp.writeManifest(doc, { cpVersion: 'preserve' }).xml;
    for (const [n] of afa) expect(kept).toContain(`<drd:${n}>`);
    expect(kept).toContain('<drd:hazard>flashing</drd:hazard>');
    const dropped = cp.upgradeManifest(doc).messages.find((m) => m.code === 'cp.variant-dropped');
    expect(dropped?.params?.['fields']).toBe(
      [...afa.map(([n, v]) => `${n}=${v}`), 'hazard=flashing'].join('; '),
    );
    expect(dropped?.params).toMatchObject({ variants: 'V1', variantOf: 'R2' });
  });
});

describe('the LOM profile (md§2.7; CP 3.0.1 imports the loose LOM binding)', () => {
  it('[cp-3.0.1:lom:coverage | cp-3.0.1:lom:structure | cp-3.0.1:lom:aggregationLevel] md§2.7.1: coverage, structure and aggregationLevel round trip', async () => {
    await lomRoundTrip(
      {
        coverage: [{ en: 'Netherlands' }, { nl: 'Basisschool' }],
        structure: 'atomic',
        aggregationLevel: '1',
      },
      ['coverage', 'structure', 'aggregationLevel'],
    );
  });

  it('[cp-3.0.1:lom:version | cp-3.0.1:lom:status | cp-3.0.1:lom:contribute[ContributeLifeCycle.Type] | cp-3.0.1:lom:role[RoleLifeCycle.Type] | cp-3.0.1:lom:entity | cp-3.0.1:lom:date | cp-3.0.1:lom:dateTime] md§2.7.2: version, status and a contribution with role, entity and date round trip', async () => {
    await lomRoundTrip(
      {
        version: { en: '1.2' },
        status: 'final',
        contributors: [{ role: 'publisher', entities: ['Acme Press'], date: '2026-12-05' }],
      },
      ['version', 'status', 'contribute', 'role', 'entity', 'date', 'dateTime'],
    );
  });

  it('[cp-3.0.1:lom:metaMetadata | cp-3.0.1:lom:contribute[ContributeMetaMetadata.Type] | cp-3.0.1:lom:role[RoleMetaMetadata.Type] | cp-3.0.1:lom:metadataschema | cp-3.0.1:lom:identifier | cp-3.0.1:lom:catalog | cp-3.0.1:lom:entry[CharacterString.Type] | cp-3.0.1:lom:language] md§2.7.3: the metadata record has identifier, contribution (creator, validator), schema and language', async () => {
    await lomRoundTrip(
      {
        metadataIdentifiers: [{ catalog: 'URI', entry: 'https://example.org/meta/1' }],
        metadataContributors: [
          { role: 'creator', entities: ['A. Teacher'], date: '2026-12-02' },
          { role: 'validator', entities: ['B. Checker'] },
        ],
        metadataSchemas: ['LOMv1.0'],
        metadataLanguage: 'nl',
      },
      [
        'metaMetadata',
        'contribute',
        'role',
        'metadataschema',
        'identifier',
        'catalog',
        'entry',
        'language',
      ],
    );
  });

  it('[cp-3.0.1:lom:technical | cp-3.0.1:lom:format | cp-3.0.1:lom:size | cp-3.0.1:lom:location | cp-3.0.1:lom:otherPlatformRequirements | cp-3.0.1:lom:installationRemarks | cp-3.0.1:lom:duration[Duration.Type] | cp-3.0.1:lom:duration[CharacterString.Type]] md§2.7.4: format, size, location, remarks and duration round trip', async () => {
    await lomRoundTrip(
      {
        format: 'text/x-imsqti-item-xml',
        size: '2048',
        locations: ['https://example.org/q1'],
        otherPlatformRequirements: { en: 'Needs a screen' },
        installationRemarks: { en: 'Unzip first' },
        duration: 'PT5M',
      },
      [
        'technical',
        'format',
        'size',
        'location',
        'otherPlatformRequirements',
        'installationRemarks',
        'duration',
      ],
    );
  });

  it('[cp-3.0.1:lom:requirement | cp-3.0.1:lom:orComposite | cp-3.0.1:lom:type | cp-3.0.1:lom:name | cp-3.0.1:lom:minimumVersion | cp-3.0.1:lom:maximumVersion] md§2.7.4: a requirement has alternatives with type, name and a version range', async () => {
    await lomRoundTrip(
      {
        requirements: [
          {
            orComposites: [
              {
                type: 'operating system',
                name: 'ms-windows',
                minimumVersion: '10',
                maximumVersion: '11',
              },
              { type: 'browser', name: 'any' },
            ],
          },
        ],
      },
      ['requirement', 'orComposite', 'type', 'name', 'minimumVersion', 'maximumVersion'],
    );
  });

  it('[cp-3.0.1:lom:learningResourceType | cp-3.0.1:lom:context | cp-3.0.1:lom:difficulty | cp-3.0.1:lom:intendedEndUserRole | cp-3.0.1:lom:typicalAgeRange | cp-3.0.1:lom:typicalLearningTime | cp-3.0.1:lom:interactivityType | cp-3.0.1:lom:interactivityLevel | cp-3.0.1:lom:semanticDensity] md§2.7.5: the educational fields round trip, those the profile advises against too', async () => {
    await lomRoundTrip(
      {
        learningResourceType: 'exercise',
        context: ['school', 'training'],
        difficulty: 'easy',
        endUserRoles: ['learner', 'teacher'],
        ageRanges: [{ '': '10-12' }],
        learningTime: 'PT30M',
        interactivityType: 'active',
        interactivityLevel: 'high',
        semanticDensity: 'medium',
      },
      [
        'learningResourceType',
        'context',
        'difficulty',
        'intendedEndUserRole',
        'typicalAgeRange',
        'typicalLearningTime',
        'interactivityType',
        'interactivityLevel',
        'semanticDensity',
      ],
    );
  });

  it('[cp-3.0.1:lom:cost | cp-3.0.1:lom:copyrightAndOtherRestrictions] md§2.7.6: cost and copyright are yes/no vocabulary values', async () => {
    const xml = await lomRoundTrip({ cost: false, copyright: true }, [
      'cost',
      'copyrightAndOtherRestrictions',
    ]);
    expect(xml).toMatch(
      /<lom:cost>\s*<lom:source>LOMv1.0<\/lom:source>\s*<lom:value>no<\/lom:value>/,
    );
  });

  it('[cp-3.0.1:lom:relation | cp-3.0.1:lom:kind | cp-3.0.1:lom:resource] md§2.7.7: a relation has a kind and a resource', async () => {
    await lomRoundTrip(
      {
        relations: [
          {
            kind: 'ispartof',
            identifiers: [{ catalog: 'URI', entry: 'https://example.org/orig' }],
            description: { en: 'Original' },
          },
        ],
      },
      ['relation', 'kind', 'resource'],
    );
  });

  it('[cp-3.0.1:lom:annotation] md§2.7.8: an annotation has an entity, a date and a description', async () => {
    await lomRoundTrip(
      {
        annotations: [
          { entity: 'A. Teacher', date: '2026-12-01', description: { en: 'Used in class' } },
        ],
      },
      ['annotation', 'entity', 'dateTime'],
    );
  });

  it('[cp-3.0.1:lom:classification | cp-3.0.1:lom:purpose | cp-3.0.1:lom:taxonPath | cp-3.0.1:lom:taxon | cp-3.0.1:lom:id | cp-3.0.1:lom:source[LangString.Type] | cp-3.0.1:lom:entry[LangString.Type]] md§2.7.9: a classification has a purpose and a taxon path with source, id and entry', async () => {
    await lomRoundTrip(
      {
        classifications: [
          {
            purpose: 'discipline',
            paths: [
              {
                source: { en: 'CSCOPE' },
                taxons: [
                  { id: 'M1', entry: { en: 'Mathematics', nl: 'Wiskunde' } },
                  { id: 'M1.2', entry: { en: 'Fractions' } },
                ],
              },
            ],
          },
        ],
      },
      ['classification', 'purpose', 'taxonPath', 'source', 'taxon', 'id', 'entry'],
    );
  });

  it('[cp-3.0.1:lom:lom/@{##other}* | cp-3.0.1:lom:general/@{##other}* | cp-3.0.1:lom:lifeCycle/@{##other}* | cp-3.0.1:lom:title/@{##other}* | cp-3.0.1:lom:status/@{##other}* | cp-3.0.1:lom:string/@{##other}*] md§2.7 (anyAttribute ##other): attributes of another namespace on LOM elements stay when the record is changed', async () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', {
      title: { en: 'Fractions' },
      status: 'draft',
      version: { en: '1' },
    });
    const marked = manifestXml(pkg)
      .replace(
        /<lom:(lom|general|lifeCycle|title|status|string|value|version)(?=[\s>])/g,
        '<lom:$1 x:keep="1"',
      )
      .replace('<manifest ', '<manifest xmlns:x="urn:example:ext" ');
    const reopened = reopen(marked);
    cp.setLom(reopened, 'manifest', { status: 'final', title: { en: 'Fractions 2' } });
    const out = manifestXml(reopened);
    expect(out.match(/x:keep="1"/g)?.length).toBe(marked.match(/x:keep="1"/g)?.length);
    expect(out).toContain('Fractions 2');
    expect(out).toContain('final');
    expect((await validateXsd({ m: out })).m).toMatchObject({ valid: true });
  });

  it('[cp-3.0.1:lom:lom/@{##other}* | cp-3.0.1:lom:general/@{##other}* | cp-3.0.1:lom:title/@{##other}* | cp-3.0.1:lom:string/@{##other}* | cp-3.0.1:lom:lifeCycle/@{##other}* | cp-3.0.1:lom:status/@{##other}*] CP 3.0.1 (anyAttribute ##other, read and kept, not edited): foreign attributes on LOM elements survive an open and save without any change to the record', async () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', { title: { en: 'Fractions' }, status: 'draft' });
    const marked = manifestXml(pkg)
      .replace(/<lom:(lom|general|lifeCycle|title|status|string)(?=[\s>])/g, '<lom:$1 x:keep="1"')
      .replace('<manifest ', '<manifest xmlns:x="urn:example:ext" ');
    const out = manifestXml(reopen(marked));
    expect(out.match(/x:keep="1"/g)?.length).toBe(marked.match(/x:keep="1"/g)?.length);
    expect(out).toContain('xmlns:x="urn:example:ext"');
    expect((await validateXsd({ m: out })).m).toMatchObject({ valid: true });
  });
});

describe('the LOM profile, attributes of another namespace on every element (md§2.7, loose binding)', () => {
  it('[cp-3.0.1:lom:catalog/@{##other}* | cp-3.0.1:lom:contribute[ContributeLifeCycle.Type]/@{##other}* | cp-3.0.1:lom:contribute[ContributeMetaMetadata.Type]/@{##other}* | cp-3.0.1:lom:copyrightAndOtherRestrictions/@{##other}* | cp-3.0.1:lom:cost/@{##other}* | cp-3.0.1:lom:coverage/@{##other}* | cp-3.0.1:lom:date/@{##other}* | cp-3.0.1:lom:dateTime/@{##other}* | cp-3.0.1:lom:description/@{##other}* | cp-3.0.1:lom:difficulty/@{##other}* | cp-3.0.1:lom:duration[CharacterString.Type]/@{##other}* | cp-3.0.1:lom:duration[Duration.Type]/@{##other}* | cp-3.0.1:lom:educational/@{##other}* | cp-3.0.1:lom:entity/@{##other}* | cp-3.0.1:lom:entry[CharacterString.Type]/@{##other}* | cp-3.0.1:lom:entry[LangString.Type]/@{##other}* | cp-3.0.1:lom:format/@{##other}* | cp-3.0.1:lom:id/@{##other}* | cp-3.0.1:lom:identifier/@{##other}* | cp-3.0.1:lom:installationRemarks/@{##other}* | cp-3.0.1:lom:intendedEndUserRole/@{##other}* | cp-3.0.1:lom:interactivityLevel/@{##other}* | cp-3.0.1:lom:interactivityType/@{##other}* | cp-3.0.1:lom:keyword/@{##other}* | cp-3.0.1:lom:kind/@{##other}* | cp-3.0.1:lom:language/@{##other}* | cp-3.0.1:lom:learningResourceType/@{##other}* | cp-3.0.1:lom:location/@{##other}* | cp-3.0.1:lom:maximumVersion/@{##other}* | cp-3.0.1:lom:metadataschema/@{##other}* | cp-3.0.1:lom:metaMetadata/@{##other}* | cp-3.0.1:lom:minimumVersion/@{##other}* | cp-3.0.1:lom:name/@{##other}* | cp-3.0.1:lom:orComposite/@{##other}* | cp-3.0.1:lom:otherPlatformRequirements/@{##other}* | cp-3.0.1:lom:purpose/@{##other}* | cp-3.0.1:lom:relation/@{##other}* | cp-3.0.1:lom:requirement/@{##other}* | cp-3.0.1:lom:resource/@{##other}* | cp-3.0.1:lom:rights/@{##other}* | cp-3.0.1:lom:role[RoleLifeCycle.Type]/@{##other}* | cp-3.0.1:lom:role[RoleMetaMetadata.Type]/@{##other}* | cp-3.0.1:lom:semanticDensity/@{##other}* | cp-3.0.1:lom:size/@{##other}* | cp-3.0.1:lom:source[CharacterString.Type]/@{##other}* | cp-3.0.1:lom:source[LangString.Type]/@{##other}* | cp-3.0.1:lom:structure/@{##other}* | cp-3.0.1:lom:taxon/@{##other}* | cp-3.0.1:lom:taxonPath/@{##other}* | cp-3.0.1:lom:technical/@{##other}* | cp-3.0.1:lom:type/@{##other}* | cp-3.0.1:lom:typicalAgeRange/@{##other}* | cp-3.0.1:lom:typicalLearningTime/@{##other}* | cp-3.0.1:lom:value/@{##other}* | cp-3.0.1:lom:version/@{##other}* | cp-3.0.1:lom:annotation/@{##other}* | cp-3.0.1:lom:classification/@{##other}* | cp-3.0.1:lom:context/@{##other}*] md§2.7 (anyAttribute ##other): a record with an x:keep attribute on every element is read and written without losing one, also after a change to every group', async () => {
    const pkg = make();
    const FULL: cp.LomPatch = {
      title: { en: 'T' },
      description: { en: 'D' },
      keywords: [{ en: 'k' }].reduce<Record<string, string[]>>(
        (a, k) => ({ ...a, en: [k.en] }),
        {},
      ),
      languages: ['nl'],
      coverage: [{ en: 'NL' }],
      structure: 'atomic',
      aggregationLevel: '1',
      version: { en: '1' },
      status: 'draft',
      authors: ['Jo'],
      contributors: [{ role: 'publisher', entities: ['P'], date: '2026-12-05' }],
      metadataIdentifiers: [{ catalog: 'URI', entry: 'm' }],
      metadataContributors: [{ role: 'creator', entities: ['C'], date: '2026-12-02' }],
      metadataSchemas: ['LOMv1.0'],
      metadataLanguage: 'nl',
      format: 'application/xml',
      size: '1',
      locations: ['https://example.org'],
      requirements: [
        {
          orComposites: [
            { type: 'browser', name: 'any', minimumVersion: '1', maximumVersion: '2' },
          ],
        },
      ],
      installationRemarks: { en: 'i' },
      otherPlatformRequirements: { en: 'o' },
      duration: 'PT1M',
      learningResourceType: 'exercise',
      context: ['school'],
      difficulty: 'easy',
      endUserRoles: ['learner'],
      ageRanges: [{ '': '10-12' }],
      learningTime: 'PT1M',
      interactivityType: 'active',
      interactivityLevel: 'high',
      semanticDensity: 'low',
      educationalDescription: { en: 'e' },
      educationalLanguages: ['nl'],
      copyright: true,
      cost: false,
      rights: { en: 'r' },
      relations: [{ kind: 'ispartof', identifiers: [{ catalog: 'URI', entry: 'x' }] }],
      annotations: [{ entity: 'A', date: '2026-12-01', description: { en: 'a' } }],
      classifications: [
        {
          purpose: 'discipline',
          paths: [{ source: { en: 'S' }, taxons: [{ id: '1', entry: { en: 'E' } }] }],
        },
      ],
    };
    cp.setLom(pkg, 'manifest', FULL);
    const plain = manifestXml(pkg);
    const lomStart = plain.indexOf('<lom:lom');
    const head = plain.slice(0, lomStart);
    // The loose binding gives aggregationLevel no anyAttribute (the only LOM element without one).
    const tail = plain
      .slice(lomStart)
      .replace(/<lom:(?!aggregationLevel)([A-Za-z]+)(?=[\s>/])/g, '<lom:$1 x:keep="1"');
    const marked = (head + tail).replace('<manifest ', '<manifest xmlns:x="urn:example:ext" ');
    const count = marked.match(/x:keep="1"/g)?.length ?? 0;
    expect(count).toBeGreaterThan(60);
    const reopened = reopen(marked);
    // reading and writing without a change loses nothing
    expect(manifestXml(reopened).match(/x:keep="1"/g)?.length).toBe(count);
    // a change in every group keeps the attributes of what stays
    cp.setLom(reopened, 'manifest', {
      title: { en: 'T2' },
      status: 'final',
      size: '2',
      difficulty: 'medium',
      cost: true,
      coverage: [{ en: 'NL' }, { en: 'BE' }],
    });
    const out = manifestXml(reopened);
    expect((out.match(/x:keep="1"/g)?.length ?? 0) >= count).toBe(true);
    const v = (await validateXsd({ m: out })).m;
    expect(v?.errors.slice(0, 5)).toEqual([]);
    expect(cp.readLomRecords(reopen(out), 'manifest')[0]?.fields).toMatchObject({
      title: { en: 'T2' },
      status: 'final',
      size: '2',
      difficulty: 'medium',
      cost: true,
    });
  });
});
