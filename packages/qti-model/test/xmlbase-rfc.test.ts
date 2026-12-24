import { describe, expect, it } from 'vitest';
import { cp, parseItem, validatePackage, parseDocument, type XmlElement } from '../src';
import { resolvePackagePath as resolveInValidation, resourceBase } from '../src/validation/refs';

// `xml:base` is read as XML Base does, which is RFC 3986 section 5.2.3 (ADR 0051): a base without a slash at the end
// loses its last segment, each base is resolved against the one before it, and an absolute base is no folder of the
// package. The rows are the xml:base attributes of CP 3.0.1.
const ROWS = [
  'cp-3.0.1:imscp:manifest/@xml:base',
  'cp-3.0.1:imscp:resources/@xml:base',
  'cp-3.0.1:imscp:resource/@xml:base',
];
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${NS}" identifier="q1" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;

function build(
  bases: { manifest?: string; resources?: string; resource?: string },
  href = 'q1.xml',
) {
  const pkg = cp.createPackage({ identifier: 'P' });
  cp.addItem(pkg, parseItem(ITEM), { path: 'q1.xml' });
  cp.finalizePackage(pkg);
  const root = pkg.manifest.root;
  const resources = root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
  ) as XmlElement;
  const el = resources.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'resource',
  ) as XmlElement;
  if (bases.manifest !== undefined) root.attributes['xml:base'] = bases.manifest;
  if (bases.resources !== undefined) resources.attributes['xml:base'] = bases.resources;
  if (bases.resource !== undefined) el.attributes['xml:base'] = bases.resource;
  el.attributes['href'] = href;
  for (const c of el.children)
    if (c.kind === 'element' && c.name === 'file') c.attributes['href'] = href;
  const r = cp.getResources(root)[0] as cp.ResourceInfo;
  return { pkg, root, el, r };
}

const CASES: Array<
  [string, { manifest?: string; resources?: string; resource?: string }, string | undefined]
> = [
  ['a manifest base without a slash loses its last segment', { manifest: 'pack' }, 'q1.xml'],
  ['a base with a slash is a folder', { manifest: 'pack/' }, 'pack/q1.xml'],
  [
    'the last segment of a base without a slash is replaced by the next base',
    { manifest: 'pack/', resources: 'items' },
    'pack/q1.xml',
  ],
  [
    'a base with a slash is added to',
    { manifest: 'pack/', resources: 'items/' },
    'pack/items/q1.xml',
  ],
  ['a deeper base without a slash keeps its folders', { manifest: 'pack/sub' }, 'pack/q1.xml'],
  [
    '.. goes up from the folder of the base before',
    { manifest: 'a/b/', resources: '../c/' },
    'a/c/q1.xml',
  ],
  ['an empty base changes nothing', { manifest: 'a/', resources: '', resource: '' }, 'a/q1.xml'],
  ['a base on the resource without a slash', { manifest: 'a/', resource: 'b' }, 'a/q1.xml'],
  ['a base on the resource with a slash', { manifest: 'a/', resource: 'b/' }, 'a/b/q1.xml'],
  ['an absolute base is no file of the package', { manifest: 'http://cdn.example/x/' }, undefined],
  ['an absolute base on resources', { resources: 'https://cdn.example/x' }, undefined],
  ['a base with an authority only', { resource: '//cdn.example/x/' }, undefined],
  [
    'a relative base after an absolute one stays outside',
    { manifest: 'http://cdn.example/x/', resource: 'y/' },
    undefined,
  ],
  ['a base that leaves the package', { manifest: '../' }, undefined],
];

describe('[cp-3.0.1:imscp:manifest/@xml:base] xml:base follows RFC 3986 section 5.2.3', () => {
  it.each(CASES)(`[${ROWS.join(' | ')}] %s`, (_name, bases, expected) => {
    const { root, r, el } = build(bases);
    expect(cp.resourceHrefPath(root, r)).toBe(expected);
    expect(cp.resourceFilePaths(root, r)).toEqual(expected === undefined ? [] : [expected]);
    // the validation layer reads the same
    const base = resourceBase(root, el);
    expect(resolveInValidation(`${base}x`, 'q1.xml')).toBe(expected);
  });

  it('[cp-3.0.1:imscp:resource/@xml:base] a new resource under a base is written relative to it and reads back', () => {
    const { pkg, root } = build({ manifest: 'pack/', resources: 'items/' });
    cp.addFile(pkg, 'pack/items/n.xml', cp.textToBytes(ITEM));
    cp.addResource(root, {
      identifier: 'N',
      type: 'imsqti_item_xmlv3p0',
      href: 'pack/items/n.xml',
      files: ['pack/items/n.xml'],
    });
    const n = cp.getResources(root).find((x) => x.identifier === 'N') as cp.ResourceInfo;
    expect(n.href).toBe('n.xml');
    expect(cp.resourceHrefPath(root, n)).toBe('pack/items/n.xml');
  });

  it('[cp-3.0.1:imscp:manifest/@xml:base] a base without a slash gives the same files after two saves', () => {
    const { pkg } = build({ manifest: 'pack' });
    const once = cp.writePackage(pkg).files;
    const again = cp.writePackage(cp.readPackage(once).package as cp.QtiPackage).files;
    expect(cp.bytesToText(again.get('imsmanifest.xml') as Uint8Array)).toBe(
      cp.bytesToText(once.get('imsmanifest.xml') as Uint8Array),
    );
  });
});

describe('[cp-3.0.1:imscp:resource/@xml:base] an absolute xml:base is a warning, not a file of the package', () => {
  const problems = (bases: Parameters<typeof build>[0]) => {
    const { pkg } = build(bases);
    const documents = new Map<string, ReturnType<typeof parseDocument>>();
    for (const [path, bytes] of pkg.files)
      if (path.endsWith('.xml')) documents.set(path, parseDocument(cp.bytesToText(bytes)));
    const found = validatePackage({
      entries: [...pkg.files.keys(), 'imsmanifest.xml'],
      manifest: pkg.manifest,
      documents,
    });
    return [...found].flatMap(([, list]) =>
      list.filter((p) => p.ruleId === 'PKG-01').map((p) => `${p.messageKey} ${p.severity}`),
    );
  };
  it.each([
    { manifest: 'http://cdn.example/x/' },
    { resources: 'https://cdn.example/' },
    { resource: '//cdn.example/x/' },
  ])('%j', (bases) => {
    expect(problems(bases)).toContain('validation.PKG-01.external-base warning');
  });
  it('a relative base gives no such warning', () => {
    expect(problems({ manifest: 'pack/' }).filter((p) => p.includes('external-base'))).toEqual([]);
  });
});
