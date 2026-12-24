import { describe, expect, it } from 'vitest';
import { cp, parseDocument } from '../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;
const bytes = (s: string): Uint8Array => cp.textToBytes(s);
const codes = (r: { messages: cp.PackageMessage[] }): string[] => r.messages.map((m) => m.code);

function sample(): Array<[string, Uint8Array]> {
  const pkg = cp.createPackage({ identifier: 'P' });
  cp.addItem(pkg, parseDocument(item('q1')) as never, { path: 'items/q1.xml' });
  return [...cp.writePackage(pkg).files];
}

describe('a package from outside: where the manifest is (impl§6, PKG-01)', () => {
  it('says which folder holds the manifest when it is two levels down, and still opens nothing silently', () => {
    const deep = sample().map(([p, b]) => [`outer/inner/${p}`, b] as const);
    const r = cp.readPackage(deep);
    // the manifest is found (one wrapper folder, however deep) or the problem is named: never a blank result
    if (r.package === undefined) expect(codes(r)).toContain('cp.no-manifest');
    else expect(codes(r)).toContain('cp.wrapper-folder');
  });

  it('names the manifest it ignored when it is not in the root and there are two', () => {
    const files = [
      ...sample().map(([p, b]) => [`a/${p}`, b] as const),
      ...sample().map(([p, b]) => [`b/${p}`, b] as const),
    ];
    const r = cp.readPackage(files);
    expect(r.package).toBeUndefined();
    const m = r.messages.find((x) => x.code === 'cp.no-manifest');
    expect(m).toBeDefined();
    expect(codes(r).filter((c) => c === 'cp.nested-manifest').length).toBe(2);
  });

  it('finds a manifest whose name differs in capitals (Windows and macOS do not care)', () => {
    const files = sample().map(
      ([p, b]) => [p === 'imsmanifest.xml' ? 'IMSManifest.XML' : p, b] as const,
    );
    const r = cp.readPackage(files);
    expect(r.package).toBeDefined();
    expect(codes(r)).not.toContain('cp.no-manifest');
    expect(codes(r)).toContain('cp.manifest-name-case');
  });

  it('with no manifest at all returns no package and an error, not an exception', () => {
    const r = cp.readPackage([['items/q1.xml', bytes(item('q1'))]]);
    expect(r.package).toBeUndefined();
    expect(r.messages.find((m) => m.code === 'cp.no-manifest')?.severity).toBe('error');
  });

  it('an unsafe entry is reported with its path and the rest of the package still opens', () => {
    const files = [...sample(), ['../evil.xml', bytes('x')] as [string, Uint8Array]];
    const r = cp.readPackage(files);
    expect(r.package).toBeDefined();
    expect(r.messages.find((m) => m.code === 'cp.unsafe-path')?.params).toEqual({
      path: '../evil.xml',
    });
    expect(r.package?.files.has('evil.xml')).toBe(false);
  });

  it('a manifest that is not XML gives an error message, not an exception', () => {
    const r = cp.readPackage([['imsmanifest.xml', bytes('PK\u0003\u0004 not xml')]]);
    expect(r.package).toBeUndefined();
    expect(r.messages.some((m) => m.severity === 'error')).toBe(true);
  });
});

describe('hrefs with %-coding and spaces (impl§6; RFC 3986)', () => {
  const MANIFEST = (href: string, fileHref: string): string =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/><resources><resource identifier="r1" type="imsqti_item_xmlv3p0" href="${href}"><file href="${fileHref}"/></resource></resources></manifest>`;
  const open = (path: string, href: string, fileHref = href) =>
    cp.readPackage([
      ['imsmanifest.xml', bytes(MANIFEST(href, fileHref))],
      [path, bytes(item('q1'))],
    ]);

  it.each([
    ['items/my item.xml', 'items/my%20item.xml'],
    ['items/een één.xml', 'items/een%20%C3%A9%C3%A9n.xml'],
    ['items/a+b.xml', 'items/a+b.xml'],
    ['items/100%.xml', 'items/100%25.xml'],
    ['items/a#b.xml', 'items/a%23b.xml'],
    ['items/a?b.xml', 'items/a%3Fb.xml'],
  ])('finds %s through %s', (path, href) => {
    const r = open(path, href);
    expect(codes(r)).not.toContain('cp.missing-file');
    expect(codes(r)).not.toContain('cp.unreferenced-file');
  });

  it('a space written raw in the href (not valid, but common) also finds the file', () => {
    const r = open('items/my item.xml', 'items/my item.xml');
    expect(codes(r)).not.toContain('cp.missing-file');
  });

  it('a stray % does not throw and is taken literally', () => {
    const r = open('items/50% off.xml', 'items/50% off.xml');
    expect(codes(r)).not.toContain('cp.missing-file');
  });

  it('writes the href encoded again, so the package stays valid (round trip)', () => {
    const r = open('items/my item.xml', 'items/my%20item.xml');
    const out = cp.writePackage(r.package as cp.QtiPackage);
    const manifest = new TextDecoder().decode(new Map(out.files).get('imsmanifest.xml'));
    expect(manifest).toContain('items/my%20item.xml');
    expect(manifest).not.toContain('my item');
  });
});

describe('the manifest named in capitals by Windows or macOS (impl§6.1)', () => {
  const asData = (files: Array<[string, Uint8Array]>) => ({
    files: files.map(([path, b]) => ({ path, bytes: b })),
  });

  it.each(['IMSMANIFEST.XML', 'ImsManifest.xml', 'IMSmanifest.XML'])(
    '[impl§6.1] %s at the root opens as the package, with a message that it was renamed',
    (name) => {
      const files = sample().map(
        ([p, b]) => [p === 'imsmanifest.xml' ? name : p, b] as [string, Uint8Array],
      );
      const r = cp.openPackageData(asData(files));
      expect(r.opened?.kind).toBe('package');
      expect(codes(r)).toContain('cp.manifest-name-case');
      expect(r.opened?.package.files.has('items/q1.xml')).toBe(true);
    },
  );

  it('[impl§6.1] inside one folder it opens too, and the folder is taken off', () => {
    const files = sample().map(
      ([p, b]) =>
        [`Exam/${p === 'imsmanifest.xml' ? 'IMSManifest.XML' : p}`, b] as [string, Uint8Array],
    );
    const r = cp.openPackageData(asData(files));
    expect(r.opened?.kind).toBe('package');
    expect(codes(r)).toEqual(
      expect.arrayContaining(['cp.manifest-name-case', 'cp.wrapper-folder']),
    );
  });

  it('entriesAtRoot gives paths as the reader sees them and drops unsafe ones', () => {
    const rooted = cp.entriesAtRoot([
      { path: 'Pack\\IMSMANIFEST.XML' },
      { path: 'Pack/items/a.xml' },
      { path: '../evil.xml' },
    ]);
    expect(rooted.map((f) => f.path)).toEqual(['imsmanifest.xml', 'items/a.xml']);
  });
});
