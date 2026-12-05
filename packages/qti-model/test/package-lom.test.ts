import { describe, expect, it } from 'vitest';
import { cp, serializeXml, writePackage } from '../src';
import { validateXsd } from './helpers/validate';

const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);
const manifestXml = (pkg: cp.QtiPackage): string =>
  dec(writePackage(pkg).files.get('imsmanifest.xml'));

const FULL: cp.LomPatch = {
  title: { en: 'Fractions' },
  coverage: [{ en: 'Netherlands' }, { en: 'Primary school', nl: 'Basisschool' }],
  structure: 'atomic',
  aggregationLevel: '1',
  context: ['school'],
  difficulty: 'easy',
  endUserRoles: ['learner', 'teacher'],
  ageRanges: [{ '': '10-12' }],
  learningTime: 'PT30M',
  interactivityType: 'active',
  interactivityLevel: 'high',
  semanticDensity: 'medium',
  educationalDescription: { en: 'Practice', nl: 'Oefenen' },
  educationalLanguages: ['nl', 'en'],
  size: '2048',
  locations: ['https://example.org/q1'],
  duration: 'PT5M',
  installationRemarks: { en: 'Unzip first' },
  otherPlatformRequirements: { en: 'Needs a screen' },
  requirements: [
    {
      orComposites: [
        { type: 'operating system', name: 'ms-windows', minimumVersion: '10' },
        { type: 'browser', name: 'any' },
      ],
    },
  ],
  cost: false,
  contributors: [{ role: 'publisher', entities: ['Acme Press'], date: '2026-12-05' }],
  metadataIdentifiers: [{ catalog: 'URI', entry: 'https://example.org/meta/1' }],
  metadataContributors: [{ role: 'creator', entities: ['A. Teacher'], date: '2026-12-02' }],
  metadataSchemas: ['LOMv1.0'],
  metadataLanguage: 'nl',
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
      description: { en: 'Maths' },
      keywords: [{ en: 'fractions', nl: 'breuken' }],
    },
    { purpose: 'educational level', paths: [{ taxons: [{ entry: { '': 'Year 6' } }] }] },
  ],
  annotations: [
    {
      entity: 'A. Teacher',
      date: '2026-12-01',
      description: { en: 'Used in class', nl: 'In de klas gebruikt' },
    },
  ],
  relations: [
    {
      kind: 'isbasedon',
      identifiers: [{ catalog: 'URI', entry: 'https://example.org/orig' }],
      description: { en: 'Original' },
    },
  ],
};

const make = (): cp.QtiPackage => cp.createPackage({ identifier: 'P' });

describe('the rest of the LOM profile (ADR 0051 §2; md§2.7)', () => {
  it('writes every field, reads it back, and the manifest is XSD-valid', async () => {
    const pkg = make();
    expect(cp.setLom(pkg, 'manifest', FULL).filter((m) => m.severity === 'error')).toEqual([]);
    const read = cp.readLomRecords(pkg, 'manifest')[0]?.fields;
    expect(read).toMatchObject(FULL);
    for (const [name, r] of Object.entries(await validateXsd({ manifest: manifestXml(pkg) })))
      expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
  });

  it('writing what is already there changes nothing, byte for byte', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', FULL);
    const before = serializeXml(pkg.manifest);
    cp.setLom(pkg, 'manifest', FULL);
    cp.setLom(pkg, 'manifest', {
      classifications: [...(FULL.classifications ?? [])].map((c) => ({ ...c })),
    });
    expect(serializeXml(pkg.manifest)).toBe(before);
  });

  it('a change to one entry keeps the other elements as they are, with their language and extensions', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', FULL);
    // give the second classification a language and a foreign element, as a file from elsewhere would
    const lom = cp.readLomRecords(pkg, 'manifest');
    expect(lom).toHaveLength(1);
    const xml = manifestXml(pkg).replace(
      '<lom:string>Year 6</lom:string>',
      '<lom:string language="nl">Year 6</lom:string>',
    );
    const reopened = cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(xml)]]))
      .package as cp.QtiPackage;
    const next = [...(cp.readLomRecords(reopened, 'manifest')[0]?.fields.classifications ?? [])];
    next[0] = { ...(next[0] as cp.LomClassification), description: { en: 'Mathematics' } };
    cp.setLom(reopened, 'manifest', { classifications: next });
    const out = manifestXml(reopened);
    expect(out).toContain('language="nl">Year 6');
    expect(out).toContain('Mathematics</lom:string>');
    expect(out).not.toContain('>Maths<');
    expect(
      cp.readLomRecords(reopened, 'manifest')[0]?.fields.classifications?.[0]?.description,
    ).toEqual({ en: 'Mathematics' });
  });

  it('an empty value removes the field and the category it empties; the author role is left to `authors`', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', { ...FULL, authors: ['Jo'] });
    cp.setLom(pkg, 'manifest', Object.fromEntries(cp.LOM_EXTRA_KEYS.map((k) => [k, undefined])));
    const fields = cp.readLomRecords(pkg, 'manifest')[0]?.fields;
    expect(fields?.authors).toEqual(['Jo']);
    for (const k of cp.LOM_EXTRA_KEYS) expect(fields).not.toHaveProperty(k);
    const xml = manifestXml(pkg);
    expect(xml).not.toContain('<lom:educational');
    expect(xml).not.toContain('<lom:metaMetadata');
    expect(xml).not.toContain('<lom:relation');
    expect(xml).not.toContain('<lom:technical');
    expect(xml).not.toContain('<lom:classification');
    expect(xml).toContain('Jo');
  });

  it('an unknown element in a category stays when its fields change', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', { difficulty: 'easy' });
    const xml = manifestXml(pkg).replace(
      '</lom:educational>',
      '<x:note xmlns:x="urn:x">keep</x:note></lom:educational>',
    );
    const reopened = cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(xml)]]))
      .package as cp.QtiPackage;
    cp.setLom(reopened, 'manifest', { difficulty: 'medium', context: ['school'] });
    const out = manifestXml(reopened);
    expect(out).toContain('keep</x:note>');
    expect(cp.readLomRecords(reopened, 'manifest')[0]?.fields).toMatchObject({
      difficulty: 'medium',
      context: ['school'],
    });
  });
});

describe('metadata of one file of a resource (impl§6.3, `file/metadata`)', () => {
  const withFile = (): cp.QtiPackage => {
    const pkg = make();
    cp.addFile(pkg, 'media/a b.png', new Uint8Array([1]));
    cp.addFile(pkg, 'media/c.png', new Uint8Array([2]));
    cp.addResource(pkg.manifest.root, {
      identifier: 'R1',
      type: 'webcontent',
      href: 'media/a b.png',
      files: ['media/a b.png', 'media/c.png'],
    });
    return pkg;
  };

  it('reads and sets LOM and curriculum standards on the file, XSD-valid, and removes them again', async () => {
    const pkg = withFile();
    const owner = { resource: 'R1', file: 'media/a b.png' };
    expect(cp.setLom(pkg, owner, { title: { en: 'Photo' }, rights: { en: 'CC-BY' } })).toEqual([]);
    expect(
      cp.setCurriculumStandards(pkg, owner, { goals: [{ guid: 'g1', provider: 'CASE' }] }),
    ).toEqual([]);
    expect(cp.readLomRecords(pkg, owner)[0]?.fields.title).toEqual({ en: 'Photo' });
    expect(cp.readCurriculumStandards(pkg, owner)?.goals[0]?.guid).toBe('g1');
    // the other file and the resource itself are untouched
    expect(cp.readLomRecords(pkg, { resource: 'R1', file: 'media/c.png' })).toEqual([]);
    expect(cp.readLomRecords(pkg, { resource: 'R1' })).toEqual([]);
    const xml = manifestXml(pkg);
    expect(xml).toMatch(/<file href="media\/a%20b.png"><metadata>/);
    for (const [name, r] of Object.entries(await validateXsd({ manifest: xml })))
      expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
    cp.setLom(pkg, owner, { title: {}, rights: {} });
    cp.setCurriculumStandards(pkg, owner, { goals: [] });
    expect(manifestXml(pkg)).toContain('<file href="media/a%20b.png"/>');
  });

  it('an unknown resource or file is an error, and nothing changes', () => {
    const pkg = withFile();
    const before = serializeXml(pkg.manifest);
    expect(cp.setLom(pkg, { resource: 'nope', file: 'x' }, { title: { en: 'x' } })[0]?.code).toBe(
      'cp.resource-unknown',
    );
    expect(
      cp.setLom(pkg, { resource: 'R1', file: 'media/zzz.png' }, { title: { en: 'x' } })[0],
    ).toMatchObject({
      code: 'cp.file-missing',
      params: { resource: 'R1', path: 'media/zzz.png' },
    });
    expect(serializeXml(pkg.manifest)).toBe(before);
  });
});

describe('another metadata record in a file (ADR 0041 §3)', () => {
  const NSLOM = 'http://ltsc.ieee.org/xsd/LOM';
  const lomFile = (lang: string, title: string): string =>
    `<lom xmlns="${NSLOM}"><general><title><string language="${lang}">${title}</string></title></general><metaMetadata><language>${lang}</language></metaMetadata></lom>`;
  const open = (embedded = false): cp.QtiPackage => {
    const md = embedded
      ? `<metadata><lom xmlns="${NSLOM}"><general><title><string>x</string></title></general></lom></metadata>`
      : '';
    const xml = `<manifest xmlns="${cp.CP_NAMESPACE}" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.1</schemaversion></metadata><organizations/><resources><resource identifier="R1" type="webcontent" href="a.png">${md}<file href="a.png"/><dependency identifierref="RL"/></resource><resource identifier="RL" type="resourcemetadata/xml" href="meta/nl.xml"><file href="meta/nl.xml"/></resource></resources></manifest>`;
    return cp.readPackage(
      new Map([
        ['imsmanifest.xml', cp.textToBytes(xml)],
        ['a.png', new Uint8Array([1])],
        ['meta/nl.xml', cp.textToBytes(lomFile('nl', 'Titel'))],
      ]),
    ).package as cp.QtiPackage;
  };

  it('adds a record per language, with its resource and dependency, and the existing one stays', () => {
    const pkg = open();
    const r = cp.addExternalLom(pkg, 'R1', {
      path: 'meta/en.xml',
      language: 'en',
      fields: { title: { en: 'Title' } },
    });
    expect(r.messages).toEqual([]);
    expect(r.identifier).toBe('RES-en');
    const records = cp.readLomRecords(pkg, { resource: 'R1' });
    expect(records.map((x) => [x.source, x.language])).toEqual([
      ['meta/nl.xml', 'nl'],
      ['meta/en.xml', 'en'],
    ]);
    expect(records[1]?.fields.title).toEqual({ en: 'Title' });
    expect(cp.getResources(pkg.manifest.root)[0]?.dependencies).toEqual(['RL', 'RES-en']);
    expect(cp.getResources(pkg.manifest.root)[2]?.type).toBe('resourcemetadata/xml');
    // finalising keeps the dependency on a metadata resource
    cp.finalizePackage(pkg);
    expect(cp.getResources(pkg.manifest.root)[0]?.dependencies).toContain('RES-en');
    expect(cp.checkPackage(pkg).filter((m) => m.severity === 'error')).toEqual([]);
  });

  it('refuses a second record in one language, an embedded record next to it, and a bad name', () => {
    const pkg = open();
    expect(
      cp.addExternalLom(pkg, 'R1', { path: 'meta/x.xml', language: 'nl' }).messages[0]?.code,
    ).toBe('cp.lom-language-exists');
    expect(
      cp.addExternalLom(pkg, 'R1', { path: 'meta/nl.xml', language: 'en' }).messages[0]?.code,
    ).toBe('cp.file-exists');
    expect(
      cp.addExternalLom(pkg, 'R1', { path: 'm/a:b.xml', language: 'en' }).identifier,
    ).toBeUndefined();
    expect(
      cp.addExternalLom(pkg, 'nope', { path: 'm/x.xml', language: 'en' }).messages[0]?.code,
    ).toBe('cp.resource-unknown');
    expect(
      cp.addExternalLom(open(true), 'R1', { path: 'meta/en.xml', language: 'en' }).messages[0]
        ?.code,
    ).toBe('cp.lom-not-external');
    expect(
      cp.addExternalLom(make(), 'R1', { path: 'meta/en.xml', language: 'en' }).messages[0]?.code,
    ).toBe('cp.resource-unknown');
  });
});

describe('what a change leaves alone (ADR 0013, ADR 0038)', () => {
  const reopen = (pkg: cp.QtiPackage, edit: (xml: string) => string): cp.QtiPackage =>
    cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(edit(manifestXml(pkg)))]]))
      .package as cp.QtiPackage;

  it('keeps the languages of the strings of a classification and the elements it does not know', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', FULL);
    const reopened = reopen(pkg, (xml) =>
      xml
        .replace(
          '<lom:string language="en">Maths</lom:string>',
          '<lom:string language="en" x="1">Maths</lom:string><lom:string language="fr">Maths FR</lom:string>',
        )
        .replace(
          '</lom:classification>',
          '<x:note xmlns:x="urn:x">keep</x:note></lom:classification>',
        ),
    );
    const fields = cp.readLomRecords(reopened, 'manifest')[0]?.fields;
    const next = [...(fields?.classifications ?? [])];
    // change the English text only; the French string is not mentioned in the model's value
    next[0] = {
      ...(next[0] as cp.LomClassification),
      description: { ...(next[0]?.description ?? {}), en: 'Mathematics' },
    };
    cp.setLom(reopened, 'manifest', { classifications: next });
    const out = manifestXml(reopened);
    expect(out).toContain('language="en" x="1">Mathematics</lom:string>');
    expect(out).toContain('language="fr">Maths FR</lom:string>');
    expect(out).toContain('keep</x:note>');
  });

  it('never sets a language that was not there: a text without a language stays without one', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', {
      annotations: [{ entity: 'T', description: { '': 'plain' } }],
    });
    const reopened = reopen(pkg, (x) => x);
    const next = [
      { entity: 'T', description: { '': 'plain, changed' } } satisfies cp.LomAnnotation,
    ];
    cp.setLom(reopened, 'manifest', { annotations: next });
    expect(manifestXml(reopened)).toContain('<lom:string>plain, changed</lom:string>');
    expect(manifestXml(reopened)).not.toContain('language=');
  });

  it('a field that may occur once leaves the surplus elements of a record alone; reading shows the first', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', { difficulty: 'easy' });
    const reopened = reopen(pkg, (xml) =>
      xml.replace(
        '</lom:educational>',
        '<lom:difficulty><lom:source>LOMv1.0</lom:source><lom:value>difficult</lom:value></lom:difficulty></lom:educational>',
      ),
    );
    expect(cp.readLomRecords(reopened, 'manifest')[0]?.fields.difficulty).toBe('easy');
    const before = serializeXml(reopened.manifest);
    cp.setLom(reopened, 'manifest', { difficulty: 'easy' });
    expect(serializeXml(reopened.manifest)).toBe(before);
    cp.setLom(reopened, 'manifest', { difficulty: 'medium' });
    expect(manifestXml(reopened)).toContain('>medium<');
    expect(manifestXml(reopened)).toContain('>difficult<');
    cp.setLom(reopened, 'manifest', { difficulty: undefined });
    expect(manifestXml(reopened)).not.toContain('<lom:difficulty');
  });

  it('the groups of the profile that the first version lacked: coverage, structure, metadata record, requirements, educational extras', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', FULL);
    const f = cp.readLomRecords(pkg, 'manifest')[0]?.fields;
    expect(f?.coverage).toEqual([
      { en: 'Netherlands' },
      { en: 'Primary school', nl: 'Basisschool' },
    ]);
    expect(f).toMatchObject({
      structure: 'atomic',
      aggregationLevel: '1',
      metadataLanguage: 'nl',
      interactivityType: 'active',
      interactivityLevel: 'high',
      semanticDensity: 'medium',
      educationalLanguages: ['nl', 'en'],
      installationRemarks: { en: 'Unzip first' },
    });
    expect(f?.requirements?.[0]?.orComposites).toHaveLength(2);
    expect(manifestXml(pkg)).toContain('<lom:metadataschema>LOMv1.0</lom:metadataschema>');
  });
});

describe('checkLomMultiplicity (md§2.7)', () => {
  it('warns about an element that occurs too often or a relation without kind or resource, and changes nothing', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', {
      difficulty: 'easy',
      relations: [{ kind: 'references', identifiers: [{ entry: 'x' }] }],
    });
    expect(cp.checkLomMultiplicity(pkg, 'manifest')).toEqual([]);
    const xml = manifestXml(pkg)
      .replace(
        '</lom:educational>',
        '<lom:difficulty><lom:value>hard</lom:value></lom:difficulty></lom:educational>',
      )
      .replace('</lom:relation>', '</lom:relation><lom:relation><lom:resource/></lom:relation>');
    const reopened = cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(xml)]]))
      .package as cp.QtiPackage;
    const before = serializeXml(reopened.manifest);
    const w = cp.checkLomMultiplicity(reopened, 'manifest');
    expect(w.map((m) => [m.code, m.severity, m.params?.['element'], m.params?.['count']])).toEqual([
      ['cp.lom-multiple', 'warning', 'educational/difficulty', '2'],
      ['cp.lom-multiple', 'warning', 'relation/kind', '0'],
    ]);
    expect(serializeXml(reopened.manifest)).toBe(before);
    expect(cp.packageMessagesEn['cp.lom-multiple']).toBeTruthy();
  });
});
