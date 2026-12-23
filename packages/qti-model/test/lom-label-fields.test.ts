import { describe, expect, it } from 'vitest';
import { cp, serializeXml, writePackage } from '../src';
import { validateXsd } from './helpers/validate';

// The list lines of the package label (contributor, metaBy, metaId) and how the label gets them from the model:
// every key of LOM_LINES names a LomFields member, a role the label offers is in the vocabulary, a line the
// label shows is written where md§2.7 puts it (lifeCycle/contribute, metaMetadata/contribute, metaMetadata/identifier).
const make = (): cp.QtiPackage => cp.createPackage({ identifier: 'P' });
const manifestXml = (pkg: cp.QtiPackage): string =>
  cp.bytesToText(writePackage(pkg).files.get('imsmanifest.xml') as Uint8Array);
const fieldsOf = (pkg: cp.QtiPackage): cp.LomFields =>
  cp.readLomRecords(pkg, 'manifest')[0]?.fields as cp.LomFields;

describe('lines of the label that are lists (md§2.7.2, md§2.7.3)', () => {
  it('[md§2.7.2] contributors keep role, every entity and date, in order, next to the authors', () => {
    const pkg = make();
    const list: cp.LomContributor[] = [
      { role: 'publisher', entities: ['Acme Press', 'Beta BV'], date: '2026-12-05' },
      { role: 'editor', entities: ['E. Ditor'] },
      { role: 'unknown-role-from-elsewhere', entities: ['X'] },
    ];
    expect(cp.setLom(pkg, 'manifest', { authors: ['Jo'], contributors: list })).toEqual([]);
    expect(fieldsOf(pkg).contributors).toEqual(list);
    expect(fieldsOf(pkg).authors).toEqual(['Jo']);
    // the second round trip changes nothing
    const again = cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(manifestXml(pkg))]]))
      .package as cp.QtiPackage;
    expect(serializeXml(again.manifest)).toBe(serializeXml(pkg.manifest));
  });

  it('[md§2.7.2] a contributor row without a role is not written, and one with the role author stays with authors', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', {
      authors: ['Jo'],
      contributors: [
        { role: '', entities: ['Nobody'] },
        { role: 'author', entities: ['Not here'] },
        { role: 'publisher', entities: ['P'] },
      ],
    });
    expect(fieldsOf(pkg).contributors).toEqual([{ role: 'publisher', entities: ['P'] }]);
    expect(fieldsOf(pkg).authors).toEqual(['Jo']);
  });

  it('[md§2.7.3] metaId and metaBy: several of each, written in metaMetadata, valid for the XSD', async () => {
    const pkg = make();
    const patch: cp.LomPatch = {
      metadataIdentifiers: [
        { catalog: 'URI', entry: 'https://example.org/m/1' },
        { entry: 'no-catalog' },
      ],
      metadataContributors: [
        { role: 'creator', entities: ['A. Teacher'], date: '2026-12-02' },
        { role: 'validator', entities: ['V. Alidator', 'W. Second'] },
      ],
    };
    cp.setLom(pkg, 'manifest', { title: { en: 'T' }, ...patch });
    const f = fieldsOf(pkg);
    expect(f.metadataIdentifiers).toEqual(patch.metadataIdentifiers);
    expect(f.metadataContributors).toEqual(patch.metadataContributors);
    const xml = manifestXml(pkg);
    expect(xml.indexOf('<lom:metaMetadata')).toBeGreaterThan(xml.indexOf('</lom:general>'));
    expect(xml).toContain('<lom:metaMetadata>');
    for (const [name, r] of Object.entries(await validateXsd({ manifest: xml })))
      expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
  });

  it('removing the last row of each list removes the field again', () => {
    const pkg = make();
    cp.setLom(pkg, 'manifest', {
      title: { en: 'T' },
      contributors: [{ role: 'publisher', entities: ['P'] }],
      metadataIdentifiers: [{ entry: 'x' }],
      metadataContributors: [{ role: 'creator', entities: ['C'] }],
    });
    cp.setLom(pkg, 'manifest', {
      contributors: [],
      metadataIdentifiers: [],
      metadataContributors: [],
    });
    const f = fieldsOf(pkg);
    for (const k of ['contributors', 'metadataIdentifiers', 'metadataContributors'] as const)
      expect(f[k] ?? []).toEqual([]);
    expect(manifestXml(pkg)).not.toContain('<lom:metaMetadata');
  });
});

describe('the table of the label lines and the model (ADR 0051)', () => {
  it('every key is unique and names a member that LomFields can hold', () => {
    const keys = cp.LOM_LINES.map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const l of cp.LOM_LINES) {
      expect(cp.lomLineFor(l.element)).toBeDefined();
      expect(typeof l.field).toBe('string');
    }
  });

  it('the roles the label offers for contributors are in the vocabulary of the model', () => {
    expect(cp.LOM_VOCABULARIES.roleLifeCycle).toContain('publisher');
    expect(cp.LOM_VOCABULARIES.roleMetaMetadata).toEqual(['creator', 'validator']);
    expect(cp.lomLineFor('metaMetadata/contribute')?.vocabulary).toBe('roleMetaMetadata');
  });
});
