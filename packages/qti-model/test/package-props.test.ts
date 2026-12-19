import { describe, expect, it } from 'vitest';
import { cp, serializeXml, writePackage } from '../src';
import { validateXsd } from './helpers/validate';

const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);
const manifestXml = (pkg: cp.QtiPackage): string =>
  dec(writePackage(pkg).files.get('imsmanifest.xml'));
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

async function expectValid(pkg: cp.QtiPackage): Promise<void> {
  for (const [name, r] of Object.entries(await validateXsd({ manifest: manifestXml(pkg) })))
    expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
}

function build(): cp.QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  pkg.files.set('media/a.png', new Uint8Array([1]));
  pkg.files.set('media/b.png', new Uint8Array([2]));
  pkg.files.set(
    'items/q.xml',
    cp.textToBytes(
      `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`,
    ),
  );
  cp.addResource(pkg.manifest.root, {
    identifier: 'R1',
    type: 'webcontent',
    href: 'media/a.png',
    files: ['media/a.png', 'media/b.png'],
  });
  cp.addResource(pkg.manifest.root, {
    identifier: 'R2',
    type: 'webcontent',
    files: ['media/c.png'],
  });
  cp.addResource(pkg.manifest.root, {
    identifier: 'R3',
    type: 'imsqti_item_xmlv3p0',
    href: 'items/q.xml',
    files: ['items/q.xml'],
    dependencies: ['R1'],
  });
  pkg.files.set('media/c.png', new Uint8Array([3]));
  return pkg;
}
const resource = (pkg: cp.QtiPackage, id: string) =>
  cp.getResources(pkg.manifest.root).find((r) => r.identifier === id);

describe('setPackageProperties (ADR 0051 label)', () => {
  it('[cp-3.0.1] sets the identifier, the title and other LOM fields in one step, XSD-valid', async () => {
    const pkg = build();
    const r = cp.setPackageProperties(pkg, {
      identifier: 'Toets-1',
      title: { nl: 'Breuken' },
      lom: { version: { nl: '2' }, status: 'draft' },
    });
    expect(r).toEqual({ ok: true, messages: [] });
    expect(pkg.manifest.root.attributes['identifier']).toBe('Toets-1');
    expect(cp.readLomRecords(pkg, 'manifest')[0]?.fields).toMatchObject({
      title: { nl: 'Breuken' },
      version: { nl: '2' },
      status: 'draft',
    });
    await expectValid(pkg);
  });

  it('refuses a name that is no xs:ID or is a resource identifier, and then changes nothing at all', () => {
    const pkg = build();
    const before = serializeXml(pkg.manifest);
    for (const identifier of ['1x', 'a b', 'a:b', '', 'R1']) {
      const r = cp.setPackageProperties(pkg, { identifier, title: { nl: 'x' } });
      expect(r.ok).toBe(false);
      expect(r.messages[0]?.code).toBe(
        identifier === 'R1' ? 'cp.package-identifier-taken' : 'cp.package-identifier-invalid',
      );
    }
    expect(serializeXml(pkg.manifest)).toBe(before);
  });
});

describe('setResourceType', () => {
  it('[cp-3.0.1:imscp:resource/@type] changes the type, writes the XSD name of a Guide spelling, and refuses an unknown type', async () => {
    const pkg = build();
    expect(cp.setResourceType(pkg, 'R2', 'imsqti_responseprocessing_xmlv3p0')).toEqual({
      ok: true,
      messages: [],
    });
    expect(resource(pkg, 'R2')?.type).toBe('imsqti_resprocessing_xmlv3p0');
    const bad = cp.setResourceType(pkg, 'R2', 'nonsense');
    expect(bad.messages[0]?.code).toBe('cp.resource-type-unknown');
    expect(resource(pkg, 'R2')?.type).toBe('imsqti_resprocessing_xmlv3p0');
    expect(cp.setResourceType(pkg, 'nope', 'webcontent').messages[0]?.code).toBe(
      'cp.resource-unknown',
    );
    await expectValid(pkg);
  });

  it('warns when the file is a QTI document of another kind than the type says, but sets it', () => {
    const pkg = build();
    const r = cp.setResourceType(pkg, 'R3', 'imsqti_test_xmlv3p0');
    expect(r.ok).toBe(true);
    expect(r.messages[0]).toMatchObject({
      code: 'cp.resource-type-mismatch',
      severity: 'warning',
      params: { kind: 'item' },
    });
    expect(resource(pkg, 'R3')?.type).toBe('imsqti_test_xmlv3p0');
    expect(cp.setResourceType(pkg, 'R3', 'imsqti_item_xmlv3p0').messages).toEqual([]);
  });
});

describe('moveFileToResource', () => {
  it('moves a file entry to another resource; the href of the old one goes, the target without href takes it as its href', async () => {
    const pkg = build();
    const r = cp.moveFileToResource(pkg, 'media/a.png', 'R2');
    expect(r).toEqual({ ok: true, removedResources: [], messages: [] });
    expect(resource(pkg, 'R1')?.files).toEqual(['media/b.png']);
    expect(resource(pkg, 'R1')?.href).toBeUndefined();
    expect(resource(pkg, 'R2')?.files).toEqual(['media/c.png', 'media/a.png']);
    expect(resource(pkg, 'R2')?.href).toBe('media/a.png');
    await expectValid(pkg);
  });

  it('keeps a space as %20 in the new entry', () => {
    const pkg = build();
    pkg.files.set('media/my pic.png', new Uint8Array([9]));
    cp.addResource(pkg.manifest.root, {
      identifier: 'R4',
      type: 'webcontent',
      files: ['media/my pic.png'],
    });
    cp.addResource(pkg.manifest.root, {
      identifier: 'R5',
      type: 'webcontent',
      files: ['media/b.png'],
    });
    expect(
      cp.moveFileToResource(pkg, 'media/my pic.png', 'R5', { removeEmpty: true }).removedResources,
    ).toEqual(['R4']);
    expect(resource(pkg, 'R5')?.files).toEqual(['media/b.png', 'media/my%20pic.png']);
    expect(
      cp.resourceFilePaths(pkg.manifest.root, resource(pkg, 'R5') as cp.ResourceInfo),
    ).toContain('media/my pic.png');
  });

  it('refuses to leave a resource without a file unless asked; then the resource and the dependencies on it go', async () => {
    const pkg = build();
    const before = serializeXml(pkg.manifest);
    expect(cp.moveFileToResource(pkg, 'media/c.png', 'R1').messages[0]?.code).toBe(
      'cp.move-last-file',
    );
    expect(serializeXml(pkg.manifest)).toBe(before);
    const r = cp.moveFileToResource(pkg, 'media/c.png', 'R1', { removeEmpty: true });
    expect(r).toMatchObject({ ok: true, removedResources: ['R2'] });
    expect(resource(pkg, 'R2')).toBeUndefined();
    expect(resource(pkg, 'R1')?.files).toContain('media/c.png');
    await expectValid(pkg);
  });

  it('refuses an unknown resource or file and the resource the file is in already', () => {
    const pkg = build();
    expect(cp.moveFileToResource(pkg, 'media/a.png', 'nope').messages[0]?.code).toBe(
      'cp.resource-unknown',
    );
    expect(cp.moveFileToResource(pkg, 'media/zzz.png', 'R1').messages[0]?.code).toBe(
      'cp.file-missing',
    );
    expect(cp.moveFileToResource(pkg, 'media/a.png', 'R1').messages[0]?.code).toBe(
      'cp.move-same-resource',
    );
  });
});

describe('removeOrganizations (PKG-01)', () => {
  it('takes the organizations out and keeps the required element', () => {
    const xml = `<manifest xmlns="${cp.CP_NAMESPACE}" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.1</schemaversion></metadata><organizations><organization identifier="O1"/><organization identifier="O2"/></organizations><resources/></manifest>`;
    const pkg = cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(xml)]]))
      .package as cp.QtiPackage;
    const r = cp.removeOrganizations(pkg);
    expect(r.removed).toBe(2);
    expect(r.messages[0]?.code).toBe('cp.organizations-removed');
    expect(manifestXml(pkg)).toContain('<organizations/>');
    expect(cp.removeOrganizations(pkg)).toEqual({ removed: 0, messages: [] });
  });
});
