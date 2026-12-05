import { describe, expect, it } from 'vitest';
import { cp, createElement, createItem, text, writePackage, type QtiPackage } from '../src';
import { validateXsd } from './helpers/validate';

const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);
const img = (src: string) => createElement('img', { src, alt: 'a' });

function item(id: string, src?: string) {
  const doc = createItem({ identifier: id, title: `Item ${id}`, lang: 'en' });
  doc.root.children.push(
    createElement('qti-item-body', {}, [
      createElement('p', {}, [text('x '), ...(src ? [img(src)] : [])]),
    ]),
  );
  return doc;
}

function build(count = 3): QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addFile(pkg, 'media/pic.png', new Uint8Array([1]));
  cp.addFile(pkg, 'media/Other.png', new Uint8Array([2]));
  for (let i = 1; i <= count; i++)
    cp.addItem(pkg, item(`q${String(i)}`, i === 1 ? '../media/pic.png' : undefined), {
      path: `items/q${String(i)}.xml`,
    });
  cp.finalizePackage(pkg);
  return pkg;
}
const itemIds = (pkg: QtiPackage): string[] =>
  cp
    .getResources(pkg.manifest.root)
    .filter((r) => r.files.some((f) => f.startsWith('items/')))
    .map((r) => r.identifier);

async function expectValid(pkg: QtiPackage): Promise<void> {
  const out = writePackage(pkg);
  const docs: Record<string, string> = { manifest: dec(out.files.get('imsmanifest.xml')) };
  for (const [p, b] of out.files) if (p.startsWith('items/')) docs[p] = dec(b);
  for (const [name, r] of Object.entries(await validateXsd(docs)))
    expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
}

describe('checkFileName / renameFileChecked (ADR 0051 §4; impl§6, xs:anyURI)', () => {
  it('keeps the extension: adds it when missing, refuses another one', () => {
    const pkg = build();
    expect(cp.checkFileName(pkg, 'media/pic.png', 'photo')).toMatchObject({
      ok: true,
      to: 'media/photo.png',
    });
    expect(cp.checkFileName(pkg, 'media/pic.png', 'photo.PNG').to).toBe('media/photo.png');
    const bad = cp.checkFileName(pkg, 'media/pic.png', 'photo.jpg');
    expect(bad.ok).toBe(false);
    expect(bad.messages[0]).toMatchObject({
      code: 'cp.rename-extension',
      params: { extension: '.png' },
    });
  });

  it('refuses forbidden characters, empty and reserved names, and names that differ only in capitals', () => {
    const pkg = build();
    for (const name of ['a/b', 'a:b', 'a*b', 'a?b', 'a"b', 'a<b', 'a|b', 'a\\b', 'a.', 'a ', ''])
      expect(cp.checkFileName(pkg, 'media/pic.png', name).ok, JSON.stringify(name)).toBe(false);
    expect(cp.checkFileName(pkg, 'media/pic.png', 'CON').messages[0]?.code).toBe(
      'cp.rename-reserved-name',
    );
    expect(cp.checkFileName(pkg, 'media/pic.png', 'other').messages[0]).toMatchObject({
      code: 'cp.rename-case-conflict',
      params: { other: 'media/Other.png' },
    });
    expect(cp.checkFileName(pkg, 'media/pic.png', 'Other').messages[0]?.code).toBe(
      'cp.file-exists',
    );
    // changing only the capitals of the file itself is fine
    expect(cp.checkFileName(pkg, 'media/pic.png', 'PIC').ok).toBe(true);
    expect(cp.checkFileName(pkg, 'imsmanifest.xml', 'x.xml').ok).toBe(false);
    expect(cp.checkFileName(pkg, 'nope.png', 'x.png').messages[0]?.code).toBe('cp.file-missing');
  });

  it('warns about a space with a hyphen proposal and, when kept, writes %20 everywhere and stays valid', async () => {
    const pkg = build();
    const check = cp.checkFileName(pkg, 'media/pic.png', 'my  photo');
    expect(check).toMatchObject({
      ok: true,
      to: 'media/my  photo.png',
      suggestion: 'my-photo.png',
    });
    expect(check.messages).toEqual([
      expect.objectContaining({
        code: 'cp.rename-space',
        severity: 'warning',
        params: { path: 'media/my  photo.png', suggestion: 'media/my-photo.png' },
      }),
    ]);
    const done = cp.renameFileChecked(pkg, 'media/pic.png', 'my photo');
    expect(done).toMatchObject({ renamed: true, documents: ['items/q1.xml'] });
    expect(pkg.files.has('media/my photo.png')).toBe(true);
    expect(dec(pkg.files.get('items/q1.xml'))).toContain('src="../media/my%20photo.png"');
    const out = writePackage(pkg);
    expect(out.files.has('media/my photo.png')).toBe(true);
    expect(dec(out.files.get('imsmanifest.xml'))).toContain('href="media/my%20photo.png"');
    // only the unrelated, unreferenced file is left over (PKG-01); nothing is dangling
    expect(cp.checkPackage(pkg).map((m) => m.params?.['path'])).toEqual(['media/Other.png']);
    await expectValid(pkg);
  });

  it('changes nothing when the check has an error', () => {
    const pkg = build();
    const before = [...pkg.files.keys()];
    const r = cp.renameFileChecked(pkg, 'media/pic.png', 'a/b');
    expect(r).toMatchObject({ ok: false, renamed: false, documents: [] });
    expect([...pkg.files.keys()]).toEqual(before);
    expect(cp.renameFileChecked(pkg, 'media/pic.png', 'pic').renamed).toBe(false);
  });

  it('has an English text for every message it gives', () => {
    for (const code of [
      'cp.rename-empty',
      'cp.rename-forbidden-character',
      'cp.rename-reserved-name',
      'cp.rename-extension',
      'cp.rename-case-conflict',
      'cp.rename-space',
    ])
      expect(cp.packageMessagesEn[code], code).toBeTruthy();
  });
});

describe('Set for 200 rows (ADR 0051; md§2.7, md§2.3)', () => {
  it('sets one LOM field on every row, reports unchanged and failed rows, and stays valid', async () => {
    const pkg = build(4);
    const rows = itemIds(pkg).map((resource) => ({ resource }));
    const first = cp.setLomForRows(pkg, [...rows, { resource: 'missing' }], { status: 'draft' });
    expect(first.changed).toEqual(itemIds(pkg));
    expect(first.unchanged).toEqual([]);
    expect(first.failed).toEqual([
      { row: 'missing', messages: [expect.objectContaining({ code: 'cp.resource-unknown' })] },
    ]);
    const second = cp.setLomForRows(pkg, rows, { status: 'draft' });
    expect(second).toEqual({ changed: [], unchanged: itemIds(pkg), kept: [], failed: [] });
    await expectValid(pkg);
  });

  it('does not overwrite a differing value unless asked (ADR 0050: nothing is overwritten without you)', () => {
    const pkg = build(3);
    const [a, b, c] = itemIds(pkg) as [string, string, string];
    const rows = [a, b, c].map((resource) => ({ resource }));
    cp.setLom(pkg, { resource: a }, { version: { en: '2' } });
    cp.setLom(pkg, { resource: b }, { version: { en: '1' } });
    const kept = cp.setLomForRows(pkg, rows, { version: { en: '1' } });
    expect(kept.kept).toEqual([{ row: a, fields: ['version'] }]);
    expect(kept.changed).toEqual([c]);
    expect(kept.unchanged).toEqual([b]);
    expect(cp.readLomRecords(pkg, { resource: a })[0]?.fields.version).toEqual({ en: '2' });
    // removing a value is overwriting too
    expect(
      cp.setLomForRows(pkg, [rows[0] as { resource: string }], { version: {} }).kept,
    ).toHaveLength(1);
    const forced = cp.setLomForRows(pkg, rows, { version: { en: '1' } }, { overwrite: true });
    expect(forced.changed).toEqual([a]);
    expect(forced.kept).toEqual([]);
    expect(cp.readLomRecords(pkg, { resource: a })[0]?.fields.version).toEqual({ en: '1' });
  });

  it('does not overwrite a differing toolVendor or scoringMode unless asked', () => {
    const pkg = build(2);
    const [a, b] = itemIds(pkg) as [string, string];
    cp.setManualMetadataForRows(pkg, [a], { toolVendor: 'Old', scoringMode: ['human'] });
    const r = cp.setManualMetadataForRows(pkg, [a, b], {
      toolVendor: 'New',
      scoringMode: ['externalmachine'],
    });
    expect(r.kept).toEqual([{ row: a, fields: ['toolVendor', 'scoringMode'] }]);
    expect(r.changed).toEqual([b]);
    const forced = cp.setManualMetadataForRows(
      pkg,
      [a, b],
      { toolVendor: 'New', scoringMode: ['externalmachine'] },
      { overwrite: true },
    );
    expect(forced.changed).toEqual([a]);
    expect(forced.kept).toEqual([]);
  });

  it('groups what the rows say, so that "Different" can be shown', () => {
    const pkg = build(3);
    const [a, b, c] = itemIds(pkg) as [string, string, string];
    cp.setLom(pkg, { resource: a }, { version: { en: '1' } });
    cp.setLom(pkg, { resource: b }, { version: { en: '1' } });
    const g = cp.lomValueGroups(
      pkg,
      [a, b, c].map((resource) => ({ resource })),
      'version',
    );
    expect(g.same).toBe(false);
    expect(g.groups.map((x) => x.rows)).toEqual([[a, b], [c]]);
    cp.setLomForRows(pkg, [{ resource: c }], { version: { en: '1' } });
    expect(
      cp.lomValueGroups(
        pkg,
        [a, b, c].map((resource) => ({ resource })),
        'version',
      ).same,
    ).toBe(true);
  });

  it('sets toolVendor and scoringMode on the items of the given resources', async () => {
    const pkg = build(3);
    const all = itemIds(pkg);
    const r = cp.setManualMetadataForRows(pkg, [...all, 'missing'], {
      toolVendor: 'V',
      scoringMode: ['human'],
    });
    expect(r.changed).toEqual(all);
    expect(r.failed.map((f) => f.row)).toEqual(['missing']);
    const xml = dec(writePackage(pkg).files.get('imsmanifest.xml'));
    expect(xml.match(/<qtim:toolVendor>V<\/qtim:toolVendor>/g)).toHaveLength(all.length);
    expect(
      cp.setManualMetadataForRows(pkg, all, { toolVendor: 'V', scoringMode: ['human'] }),
    ).toEqual({
      changed: [],
      unchanged: all,
      kept: [],
      failed: [],
    });
    await expectValid(pkg);
  });

  it('handles 200 rows quickly', () => {
    const pkg = build(200);
    const rows = itemIds(pkg).map((resource) => ({ resource }));
    const t0 = performance.now();
    const r = cp.setLomForRows(pkg, rows, { status: 'draft' });
    expect(r.changed).toHaveLength(200);
    expect(performance.now() - t0).toBeLessThan(3000);
  });
});

describe('addTypedResource (impl§6; CP 3.0.1 XSD resource/@type lists both types)', () => {
  const withTest = (): { pkg: QtiPackage; testId: string } => {
    const pkg = build(2);
    // the test refers to its section (the dependency on a section is kept only while it does)
    const test = cp.addTest(
      pkg,
      '<qti-assessment-test><qti-test-part><qti-assessment-section-ref identifier="s1" href="../sections/part-1.xml"/></qti-test-part></qti-assessment-test>',
      { path: 'tests/t1.xml' },
    );
    return { pkg, testId: test.identifier };
  };

  it.each([
    ['imsqti_section_xmlv3p0', 'sections/part-1.xml'],
    ['qtiusagedata/xml', 'usage/usage.xml'],
  ] as const)(
    'adds a %s file as a resource of its own type and a dependency of the test',
    async (type, href) => {
      const { pkg, testId } = withTest();
      const r = cp.addTypedResource(pkg, { href, type, data: '<x/>', dependencyOf: testId });
      expect(r.messages).toEqual([]);
      const added = cp.getResources(pkg.manifest.root).find((x) => x.identifier === r.identifier);
      expect(added).toMatchObject({ type, href, files: [href] });
      const test = cp.getResources(pkg.manifest.root).find((x) => x.identifier === testId);
      expect(test?.dependencies).toContain(r.identifier);
      expect(dec(pkg.files.get(href))).toBe('<x/>');
      // the manifest is valid against the CP XSD, and the file travels with the package
      const xml = dec(writePackage(pkg).files.get('imsmanifest.xml'));
      expect((await validateXsd({ manifest: xml }))['manifest']).toMatchObject({ valid: true });
      expect(cp.checkPackage(pkg).filter((m) => m.severity === 'error')).toEqual([]);
      const { data } = cp.toPackageData(pkg);
      expect(data.files.map((f) => f.path)).toContain(href);
      // finalising keeps the resource and the dependency
      const kept = cp.getResources(pkg.manifest.root);
      expect(kept.find((x) => x.identifier === r.identifier)?.type).toBe(type);
      expect(kept.find((x) => x.identifier === testId)?.dependencies).toContain(r.identifier);
    },
  );

  it('makes the identifier unique and works without a test', () => {
    const { pkg } = withTest();
    const a = cp.addTypedResource(pkg, {
      href: 'sections/a.xml',
      type: 'imsqti_section_xmlv3p0',
      data: '<a/>',
      identifier: 'S',
    });
    const b = cp.addTypedResource(pkg, {
      href: 'sections/b.xml',
      type: 'imsqti_section_xmlv3p0',
      data: '<b/>',
      identifier: 'S',
    });
    expect([a.identifier, b.identifier]).toEqual(['S', 'S-2']);
  });

  it('refuses, and changes nothing, for a bad name, a taken name, a test that is not one, or another type', () => {
    const { pkg } = withTest();
    const before = [...pkg.files.keys()];
    const base = { type: 'qtiusagedata/xml', data: '<x/>' } as const;
    expect(cp.addTypedResource(pkg, { ...base, href: 'usage/a:b.xml' }).messages[0]?.code).toBe(
      'cp.rename-forbidden-character',
    );
    expect(cp.addTypedResource(pkg, { ...base, href: '../x.xml' }).messages[0]?.code).toBe(
      'cp.unsafe-path',
    );
    expect(cp.addTypedResource(pkg, { ...base, href: 'items/q1.xml' }).messages[0]?.code).toBe(
      'cp.file-exists',
    );
    expect(cp.addTypedResource(pkg, { ...base, href: 'items/Q1.XML' }).messages[0]?.code).toBe(
      'cp.rename-case-conflict',
    );
    expect(
      cp.addTypedResource(pkg, { ...base, href: 'u/x.xml', dependencyOf: 'nope' }).messages[0]
        ?.code,
    ).toBe('cp.resource-unknown');
    const item = cp.getResources(pkg.manifest.root)[0]?.identifier ?? '';
    expect(
      cp.addTypedResource(pkg, { ...base, href: 'u/x.xml', dependencyOf: item }).messages[0]?.code,
    ).toBe('cp.typed-resource-not-test');
    expect(
      cp.addTypedResource(pkg, { ...base, type: 'imsqti_item_xmlv3p0' as never, href: 'u/x.xml' })
        .messages[0]?.code,
    ).toBe('cp.typed-resource-type');
    expect([...pkg.files.keys()]).toEqual(before);
  });

  it('warns about a space in the name but adds the file', () => {
    const { pkg } = withTest();
    const r = cp.addTypedResource(pkg, {
      href: 'usage/my usage.xml',
      type: 'qtiusagedata/xml',
      data: '<x/>',
    });
    expect(r.identifier).toBeDefined();
    expect(r.messages).toEqual([
      expect.objectContaining({ code: 'cp.rename-space', severity: 'warning' }),
    ]);
  });
});
