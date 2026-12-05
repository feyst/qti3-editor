import { describe, expect, it } from 'vitest';
import { cp } from '../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const bytes = (s: string): Uint8Array => cp.textToBytes(s);
const item = `<?xml version="1.0"?>\n<qti-assessment-item   xmlns="${NS}" identifier="q1" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;
const res = (pkg: cp.QtiPackage, path: string) =>
  cp.getResources(pkg.manifest.root).find((r) => r.files.includes(path));

describe('importFile (impl§6, PKG-01..04, ADR 0013)', () => {
  it('chooses the kind on the content, not the extension', () => {
    expect(cp.detectKind(bytes(item))).toBe('item');
    expect(cp.detectKind(bytes(`<qti-assessment-stimulus xmlns="${NS}" identifier="s"/>`))).toBe(
      'stimulus',
    );
    expect(cp.detectKind(bytes(`<qti-assessment-test xmlns="${NS}" identifier="t"/>`))).toBe(
      'test',
    );
    expect(cp.detectKind(bytes(`<qti-assessment-section xmlns="${NS}" identifier="s"/>`))).toBe(
      'section',
    );
    expect(
      cp.detectKind(
        bytes('<usageData xmlns="http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0"/>'),
      ),
    ).toBe('usage-data');
    // impl§6.2, info§2.12: any other ASI element is an inclusion fragment
    expect(cp.detectKind(bytes(`<div xmlns="${NS}"><p>x</p></div>`))).toBe('fragment');
    expect(cp.detectKind(bytes(`<qti-choice-interaction xmlns="${NS}"/>`))).toBe('fragment');
    expect(cp.detectKind(bytes('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe('file');
    expect(cp.detectKind(bytes('not xml'))).toBe('file');
    expect(cp.detectKind(new Uint8Array([0x89, 0x50]))).toBe('file');
    // same local name, wrong namespace
    expect(cp.detectKind(bytes('<qti-assessment-item identifier="q"/>'))).toBe('file');
  });

  it('imports a fragment as an imsqti_fragment_xmlv3p0 resource with a dependency (impl§6.2)', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.importFile(pkg, { path: 'items/q1.xml', bytes: bytes(item) });
    const owner = res(pkg, 'items/q1.xml')?.identifier;
    const frag = `<div xmlns="${NS}"><p>shared</p></div>`;
    const r = cp.importFile(pkg, {
      path: 'fragments/f1.xml',
      bytes: bytes(frag),
      ...(owner === undefined ? {} : { dependencyOf: owner }),
    });
    expect(r).toMatchObject({ ok: true, kind: 'fragment' });
    expect(res(pkg, 'fragments/f1.xml')?.type).toBe('imsqti_fragment_xmlv3p0');
    expect(new TextDecoder().decode(pkg.files.get('fragments/f1.xml'))).toBe(frag);
    expect(res(pkg, 'items/q1.xml')?.dependencies).toContain(r.identifier);
    expect(
      cp.importFile(pkg, { path: 'fragments/f2.txt', bytes: bytes(frag) }).messages[0]?.code,
    ).toBe('cp.import-extension');
  });

  it('imports an item as a resource with its own bytes, whatever the file was called before', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const r = cp.importFile(pkg, { path: 'items/q1.xml', bytes: bytes(item) });
    expect(r).toMatchObject({ ok: true, kind: 'item', identifier: 'RES-q1' });
    expect(res(pkg, 'items/q1.xml')?.type).toBe('imsqti_item_xmlv3p0');
    expect(cp.bytesToText(pkg.files.get('items/q1.xml') as Uint8Array)).toBe(item);
  });

  it('refuses a QTI document without a .xml name and an existing or clashing name; nothing changes', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.importFile(pkg, { path: 'items/q1.xml', bytes: bytes(item) });
    const before = pkg.files.size;
    expect(cp.importFile(pkg, { path: 'items/q2.txt', bytes: bytes(item) }).messages[0]?.code).toBe(
      'cp.import-extension',
    );
    expect(cp.importFile(pkg, { path: 'items/q1.xml', bytes: bytes(item) }).messages[0]?.code).toBe(
      'cp.file-exists',
    );
    expect(cp.importFile(pkg, { path: 'items/Q1.XML', bytes: bytes(item) }).messages[0]?.code).toBe(
      'cp.rename-case-conflict',
    );
    expect(cp.importFile(pkg, { path: 'a/b?.xml', bytes: bytes(item) }).ok).toBe(false);
    expect(pkg.files.size).toBe(before);
    expect(cp.getResources(pkg.manifest.root)).toHaveLength(1);
  });

  it('imports a section with the dependency of the test, a test, a stimulus and usage data', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const t = cp.importFile(pkg, {
      path: 'tests/t.xml',
      bytes: bytes(`<qti-assessment-test xmlns="${NS}" identifier="t1"/>`),
    });
    expect(t).toMatchObject({ kind: 'test', identifier: 'RES-t1' });
    const s = cp.importFile(pkg, {
      path: 'sections/s.xml',
      bytes: bytes(
        `<qti-assessment-section xmlns="${NS}" identifier="s1" title="S" visible="true"/>`,
      ),
      dependencyOf: 'RES-t1',
    });
    expect(s).toMatchObject({ ok: true, kind: 'section' });
    expect(
      cp.importFile(pkg, {
        path: 'st.xml',
        bytes: bytes(`<qti-assessment-stimulus xmlns="${NS}" identifier="st" title="x"/>`),
      }).kind,
    ).toBe('stimulus');
    expect(
      cp.importFile(pkg, {
        path: 'u.xml',
        bytes: bytes('<usageData xmlns="http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0"/>'),
      }).kind,
    ).toBe('usage-data');
    expect(res(pkg, 'u.xml')?.type).toBe('qtiusagedata/xml');
    expect(
      cp.importFile(pkg, {
        path: 'x/y.xml',
        bytes: bytes('<qti-assessment-section xmlns="' + NS + '" identifier="z"/>'),
        dependencyOf: 'nope',
      }).ok,
    ).toBe(false);
  });

  it('keeps an invalid item as it came, as a resource, so the validator can report it (ADR 0013)', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const odd = `<qti-assessment-item xmlns="${NS}" identifier="bad" mystery="1"><qti-item-body><nonsense/></qti-item-body></qti-assessment-item>`;
    const r = cp.importFile(pkg, { path: 'bad.xml', bytes: bytes(odd) });
    expect(r.ok).toBe(true);
    expect(cp.bytesToText(pkg.files.get('bad.xml') as Uint8Array)).toBe(odd);
    expect(res(pkg, 'bad.xml')).toBeDefined();
  });

  it('puts a plain file in the package without a resource, and warns about a space', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const r = cp.importFile(pkg, { path: 'media/my pic.png', bytes: new Uint8Array([1, 2]) });
    expect(r).toMatchObject({ ok: true, kind: 'file', identifier: undefined });
    expect(r.messages.some((m) => m.code === 'cp.rename-space')).toBe(true);
    expect(pkg.files.has('media/my pic.png')).toBe(true);
  });
});
