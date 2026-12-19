import { describe, expect, it } from 'vitest';
import { cp, parseDocument, parseStimulus } from '../src';
import { validateXsd } from './helpers/validate';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (id: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${NS}" identifier="${id}" title="${id}" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;
const bytes = (s: string): Uint8Array => cp.textToBytes(s);

function sample(): Map<string, Uint8Array> {
  const pkg = cp.createPackage({ identifier: 'P' });
  cp.addItem(pkg, parseDocument(item('q1')) as never, { path: 'items/q1.xml' });
  return new Map(cp.writePackage(pkg).files);
}

describe('a package zipped with its folder (impl§6, PKG-01)', () => {
  it('opens with the folder left out and says so', () => {
    const wrapped = [...sample()].map(([p, b]) => [`Mijn toets/${p}`, b] as const);
    const r = cp.readPackage(wrapped);
    expect(r.package).toBeDefined();
    expect([...(r.package?.files.keys() ?? [])]).toEqual(['items/q1.xml']);
    expect(r.messages.find((m) => m.code === 'cp.wrapper-folder')?.params).toEqual({
      folder: 'Mijn toets',
    });
    expect(r.messages.some((m) => m.code === 'cp.no-manifest')).toBe(false);
  });

  it('also through openPackageData, and writes without the folder', () => {
    const data = {
      files: [...sample()].map(([path, b]) => ({ path: `a\\b/${path}`, bytes: b })),
    };
    const o = cp.openPackageData(data);
    expect(o.opened?.kind).toBe('package');
    const out = cp.toPackageData(o.opened?.package as cp.QtiPackage).data.files.map((f) => f.path);
    expect(out).toContain('imsmanifest.xml');
    expect(out.every((p) => !p.startsWith('a/'))).toBe(true);
  });

  it('leaves a package with a manifest at the root, and two manifests, alone', () => {
    expect(cp.wrapperFolder(['imsmanifest.xml', 'x/imsmanifest.xml'])).toBeUndefined();
    expect(cp.wrapperFolder(['a/imsmanifest.xml', 'b/imsmanifest.xml'])).toBeUndefined();
    expect(cp.wrapperFolder(['a/imsmanifest.xml', 'a/i.xml'])).toBe('a/');
    expect(cp.wrapperFolder(['q.xml'])).toBeUndefined();
  });
});

describe('the same path twice (ADR 0013)', () => {
  it('is reported, not dropped silently', () => {
    const files = [...sample()];
    files.push(['items\\q1.xml', bytes(item('other'))]);
    const r = cp.readPackage(files);
    expect(r.messages.find((m) => m.code === 'cp.duplicate-path')?.params).toEqual({
      path: 'items/q1.xml',
    });
  });
});

describe('checkPackageNames (ADR 0051 §4, PKG-02)', () => {
  const pkgWith = (...paths: string[]): cp.QtiPackage => {
    const pkg = cp.createPackage({ identifier: 'P' });
    for (const p of paths) pkg.files.set(p, new Uint8Array([1]));
    return pkg;
  };
  const codes = (pkg: cp.QtiPackage): string[] => cp.checkPackageNames(pkg).map((m) => m.code);

  it('is quiet for plain names', () => {
    expect(cp.checkPackageNames(pkgWith('items/q1.xml', 'media/a-b_c.png'))).toEqual([]);
  });

  it('reports forbidden characters, reserved names and trailing dots or spaces as errors, per path', () => {
    const m = cp.checkPackageNames(pkgWith('a/b:c.png', 'CON.xml', 'dir.x/nul', 'end. ', 'ok.xml'));
    expect(m.map((x) => [x.code, x.severity])).toEqual([
      ['cp.rename-forbidden-character', 'error'],
      ['cp.rename-reserved-name', 'error'],
      ['cp.rename-reserved-name', 'error'],
      ['cp.rename-forbidden-character', 'error'],
    ]);
    expect(m[0]?.params?.['path']).toBe('a/b:c.png');
  });

  it('reports capitals-only differences, also in folder names, and spaces as a warning with a proposal', () => {
    expect(codes(pkgWith('Img/a.png', 'img/b.png'))).toContain('cp.case-conflict');
    const m = cp.checkPackageNames(pkgWith('media/my pic.png'));
    expect(m).toEqual([
      {
        code: 'cp.rename-space',
        severity: 'warning',
        params: { path: 'media/my pic.png', suggestion: 'media/my-pic.png' },
      },
    ]);
  });

  it('warns about a name over 255 bytes and a path over 240 characters', () => {
    expect(codes(pkgWith(`${'é'.repeat(130)}.png`))).toContain('cp.name-too-long');
    expect(codes(pkgWith(`${'a/'.repeat(125)}x.png`))).toContain('cp.name-too-long');
  });

  it('is part of the save report and changes nothing', () => {
    const pkg = pkgWith('a/CON.png');
    const r = cp.saveReport(pkg);
    expect(r.names.map((m) => m.code)).toEqual(['cp.rename-reserved-name']);
    expect(r.empty).toBe(false);
    expect([...pkg.files.keys()]).toEqual(['a/CON.png']);
  });
});

describe('a space in a name is written as %20 in every href (ADR 0051 §4)', () => {
  const stim = `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-stimulus xmlns="${NS}" identifier="s" title="s"><qti-stimulus-body><img src="my%20pic.png" alt=""/></qti-stimulus-body></qti-assessment-stimulus>`;

  it('encodeHref escapes what a URI reference cannot hold and nothing else', () => {
    expect(cp.encodeHref('a b/100%.png')).toBe('a%20b/100%25.png');
    expect(cp.encodeHref('é/x_y-z.png')).toBe('é/x_y-z.png');
  });

  it('[cp-3.0.1:imscp:resource/@href | cp-3.0.1:imscp:file/@href] resource and file hrefs of an item, a stimulus, an imported file and a media file; XSD-valid, resolved back', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addStimulus(pkg, parseStimulus(stim), { path: 'stimuli/my story.xml' });
    cp.importFile(pkg, { path: 'items/vraag 1.xml', bytes: bytes(item('q1')) });
    cp.addTypedResource(pkg, {
      href: 'sections/part 1.xml',
      type: 'imsqti_section_xmlv3p0',
      data: `<qti-assessment-section xmlns="${NS}" identifier="s1" title="S" visible="true"/>`,
    });
    pkg.files.set('stimuli/my pic.png', new Uint8Array([1]));
    cp.finalizePackage(pkg);
    const xml = cp.bytesToText(cp.writePackage(pkg).files.get('imsmanifest.xml') as Uint8Array);
    expect(xml).toContain('href="stimuli/my%20story.xml"');
    expect(xml).toContain('href="items/vraag%201.xml"');
    expect(xml).toContain('href="sections/part%201.xml"');
    expect(xml).toContain('href="stimuli/my%20pic.png"');
    expect(xml).not.toMatch(/href="[^"]* [^"]*"/);
    // read back: every resource file is found under the name with the space
    const back = cp.readPackage(new Map(cp.writePackage(pkg).files)).package as cp.QtiPackage;
    for (const r of cp.getResources(back.manifest.root))
      for (const f of cp.resourceFilePaths(back.manifest.root, r))
        expect(back.files.has(f)).toBe(true);
    expect(cp.checkPackage(back).filter((m) => m.severity === 'error')).toEqual([]);
    for (const [name, r] of Object.entries(await validateXsd({ manifest: xml })))
      expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
  });
});
