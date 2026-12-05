import { describe, expect, it } from 'vitest';
import { cp, serializeXml, writePackage } from '../src';
import { validateXsd } from './helpers/validate';

const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);
const manifestXml = (pkg: cp.QtiPackage): string =>
  dec(writePackage(pkg).files.get('imsmanifest.xml'));

const FULL: cp.LomPatch = {
  title: { en: 'Fractions' },
  context: ['school'],
  difficulty: 'easy',
  endUserRoles: ['learner', 'teacher'],
  ageRanges: ['10-12'],
  learningTime: 'PT30M',
  size: '2048',
  locations: ['https://example.org/q1'],
  duration: 'PT5M',
  cost: false,
  contributors: [{ role: 'publisher', entities: ['Acme Press'], date: '2026-12-05' }],
  metadataSchemas: ['LOMv1.0'],
  classifications: [
    {
      purpose: 'discipline',
      paths: [
        {
          source: 'CSCOPE',
          taxons: [
            { id: 'M1', entry: 'Mathematics' },
            { id: 'M1.2', entry: 'Fractions' },
          ],
        },
      ],
      description: 'Maths',
      keywords: ['fractions'],
    },
    { purpose: 'educational level', paths: [{ taxons: [{ entry: 'Year 6' }] }] },
  ],
  annotations: [{ entity: 'A. Teacher', date: '2026-12-01', description: 'Used in class' }],
  relations: [
    {
      kind: 'isbasedon',
      identifiers: [{ catalog: 'URI', entry: 'https://example.org/orig' }],
      description: 'Original',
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
    const next = [...(FULL.classifications ?? [])];
    next[0] = { ...(next[0] as cp.LomClassification), description: 'Mathematics' };
    cp.setLom(reopened, 'manifest', { classifications: next });
    const out = manifestXml(reopened);
    expect(out).toContain('language="nl">Year 6');
    expect(out).toContain('Mathematics</lom:string>');
    expect(out).not.toContain('>Maths<');
    expect(
      cp.readLomRecords(reopened, 'manifest')[0]?.fields.classifications?.[0]?.description,
    ).toBe('Mathematics');
  });

  it('an empty value removes the field and the category it empties; the author role is left to `authors`', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', { ...FULL, authors: ['Jo'] });
    cp.setLom(pkg, 'manifest', {
      context: [],
      difficulty: undefined,
      endUserRoles: [],
      ageRanges: [],
      learningTime: '',
      size: undefined,
      locations: [],
      duration: undefined,
      cost: undefined,
      contributors: [],
      metadataSchemas: [],
      classifications: [],
      annotations: [],
      relations: [],
    });
    const fields = cp.readLomRecords(pkg, 'manifest')[0]?.fields;
    expect(fields?.authors).toEqual(['Jo']);
    for (const k of [
      'context',
      'difficulty',
      'size',
      'cost',
      'contributors',
      'classifications',
      'annotations',
      'relations',
    ])
      expect(fields).not.toHaveProperty(k);
    const xml = manifestXml(pkg);
    expect(xml).not.toContain('<lom:educational');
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
