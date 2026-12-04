import { describe, expect, it } from 'vitest';
import {
  canonicalForm,
  cp,
  createElement,
  createItem,
  parseDocument,
  readPackage,
  serializeXml,
  text,
  writePackage,
  type QtiPackage,
} from '../src';
import type { XmlElement, XmlNode } from '../src';
import { validateXsd } from './helpers/validate';

const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);

const img = (src: string) => createElement('img', { src, alt: 'a' });

/** An item with an image and (optionally) a stimulus reference, as the editor writes it. */
function item(id: string, body: ReturnType<typeof img>[] = [], attrs: Record<string, string> = {}) {
  const doc = createItem({ identifier: id, title: `Item ${id}`, lang: 'en' });
  Object.assign(doc.root.attributes, attrs);
  doc.root.children.push(
    createElement('qti-item-body', {}, [createElement('p', {}, [text('x '), ...body])]),
  );
  return doc;
}

function build(): QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addFile(pkg, 'media/shared.png', new Uint8Array([1]));
  cp.addFile(pkg, 'media/own.png', new Uint8Array([2]));
  cp.addItem(pkg, item('q1', [img('../media/shared.png'), img('../media/own.png')]), {
    path: 'items/q1.xml',
  });
  cp.addItem(pkg, item('q2', [img('../media/shared.png')]), { path: 'items/q2.xml' });
  cp.finalizePackage(pkg);
  return pkg;
}
const resource = (pkg: QtiPackage, path: string) =>
  cp.getResources(pkg.manifest.root).find((r) => r.files.includes(path));

async function expectValid(pkg: QtiPackage, options = {}): Promise<void> {
  const out = writePackage(pkg, options);
  const docs: Record<string, string> = { manifest: dec(out.files.get('imsmanifest.xml')) };
  for (const [p, b] of out.files) if (p.startsWith('items/')) docs[p] = dec(b);
  const results = await validateXsd(docs);
  for (const [name, r] of Object.entries(results))
    expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
}

describe('renameFile (impl§6: resource and file href; info§5 path attributes)', () => {
  it('moves href of resource, file, and the references in items and dependencies along', async () => {
    const pkg = build();
    const { documents } = cp.renameFile(pkg, 'media/shared.png', 'images/sub/shared one.png');
    expect(documents.sort()).toEqual(['items/q1.xml', 'items/q2.xml']);
    expect(pkg.files.has('media/shared.png')).toBe(false);
    expect(dec(pkg.files.get('items/q1.xml'))).toContain('src="../images/sub/shared%20one.png"');
    const shared = cp.getResources(pkg.manifest.root).find((r) => r.type === 'webcontent');
    expect(shared?.href).toBe('images/sub/shared%20one.png');
    expect(shared?.files).toEqual(['images/sub/shared%20one.png']);
    // dependencies are by identifier: unchanged and still resolving
    expect(resource(pkg, 'items/q1.xml')?.dependencies).toEqual([shared?.identifier]);
    expect(cp.checkPackage(pkg)).toEqual([]);
    await expectValid(pkg);
  });

  it('keeps the order of the files and refuses unsafe, missing and existing targets', () => {
    const pkg = build();
    const before = [...pkg.files.keys()];
    cp.renameFile(pkg, 'media/own.png', 'media/zzz.png');
    expect([...pkg.files.keys()]).toEqual(
      before.map((p) => (p === 'media/own.png' ? 'media/zzz.png' : p)),
    );
    expect(() => cp.renameFile(pkg, 'media/zzz.png', '../x.png')).toThrow(/unsafe-path/);
    expect(() => cp.renameFile(pkg, 'media/zzz.png', 'imsmanifest.xml')).toThrow(/unsafe-path/);
    expect(() => cp.renameFile(pkg, 'nope.png', 'a.png')).toThrow(/file-missing/);
    expect(() => cp.renameFile(pkg, 'media/zzz.png', 'items/q1.xml')).toThrow(/file-exists/);
  });

  it('moving an item to another folder rewrites its own relative references and those that point at it', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addFile(pkg, 'media/a.png', new Uint8Array([1]));
    cp.addItem(pkg, item('q', [img('../media/a.png')]), { path: 'items/q.xml' });
    const stimulus = parseDocument(
      `<qti-assessment-stimulus xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s" title="S"><qti-stimulus-body><p>x</p></qti-stimulus-body></qti-assessment-stimulus>`,
    );
    cp.addStimulus(pkg, stimulus as never, { path: 'stimuli/s.xml' });
    const test = cp.addTest(
      pkg,
      `<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true"><qti-assessment-item-ref identifier="q" href="items/q.xml#frag"/></qti-assessment-section></qti-test-part></qti-assessment-test>`,
      { path: 'test.xml', identifier: 't' },
    );
    const { documents } = cp.renameFile(pkg, 'items/q.xml', 'deep/er/q.xml');
    expect(documents.sort()).toEqual(['deep/er/q.xml', 'test.xml']);
    expect(dec(pkg.files.get('deep/er/q.xml'))).toContain('src="../../media/a.png"');
    expect(dec(pkg.files.get('test.xml'))).toContain('href="deep/er/q.xml#frag"');
    expect(test.href).toBe('test.xml');
    expect(
      cp.getResources(pkg.manifest.root).find((r) => r.type === 'imsqti_item_xmlv3p0')?.href,
    ).toBe('deep/er/q.xml');
    // a rename within the same folder leaves the item's own references byte for byte
    const at = dec(pkg.files.get('deep/er/q.xml'));
    cp.renameFile(pkg, 'deep/er/q.xml', 'deep/er/r.xml');
    expect(dec(pkg.files.get('deep/er/r.xml'))).toBe(at);
  });

  it('follows xml:base of the resource', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addFile(pkg, 'base/m/a.png', new Uint8Array([1]));
    cp.addFile(pkg, 'base/x.xml', new Uint8Array([1]));
    const r = cp.addResource(pkg.manifest.root, {
      identifier: 'R',
      type: 'webcontent',
      href: 'm/a.png',
      files: ['m/a.png', 'x.xml'],
    });
    r.attributes['xml:base'] = 'base/';
    cp.renameFile(pkg, 'base/m/a.png', 'base/n/b.png');
    expect(cp.getResources(pkg.manifest.root)[0]?.files).toEqual(['n/b.png', 'x.xml']);
    cp.renameFile(pkg, 'base/n/b.png', 'other/b.png');
    expect(cp.getResources(pkg.manifest.root)[0]?.files).toEqual(['../other/b.png', 'x.xml']);
    expect(cp.checkPackage(pkg)).toEqual([]);
  });

  it('rewrites qti-file-href, PCI module paths and template-location', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    for (const f of ['m/a.js', 'm/b.js', 'm/c.js', 'rp/t.xml', 'cat/d.png'])
      cp.addFile(pkg, f, new Uint8Array([1]));
    const xml = `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="I" adaptive="false" time-dependent="false"><qti-response-processing template-location="../rp/t.xml"/><qti-item-body><qti-portable-custom-interaction response-identifier="R" custom-interaction-type-identifier="x" module="x"><qti-interaction-modules primary-configuration="../m/c.js"><qti-interaction-module id="x" primary-path="../m/a.js" fallback-path="../m/b.js"/></qti-interaction-modules></qti-portable-custom-interaction><qti-catalog-info><qti-catalog id="c"><qti-card support="s"><qti-file-href mime-type="image/png">../cat/d.png</qti-file-href></qti-card></qti-catalog></qti-catalog-info></qti-item-body></qti-assessment-item>`;
    cp.addFile(pkg, 'items/i.xml', cp.textToBytes(xml));
    for (const [from, to] of [
      ['m/a.js', 'n/a.js'],
      ['m/b.js', 'n/b.js'],
      ['m/c.js', 'n/c.js'],
      ['rp/t.xml', 'rp2/t.xml'],
      ['cat/d.png', 'cat/e.png'],
    ] as const)
      cp.renameFile(pkg, from, to);
    const out = dec(pkg.files.get('items/i.xml'));
    for (const s of [
      'template-location="../rp2/t.xml"',
      'primary-path="../n/a.js"',
      'fallback-path="../n/b.js"',
      'primary-configuration="../n/c.js"',
      '>../cat/e.png<',
    ])
      expect(out).toContain(s);
  });
});

describe('removeFile (impl§6: a resource has at least one file)', () => {
  it('removes the file entries, a resource that has none left, and the dependencies on it', () => {
    const pkg = build();
    const shared = cp.getResources(pkg.manifest.root).find((r) => r.type === 'webcontent');
    expect(cp.removeFile(pkg, 'media/shared.png')).toEqual({ resources: [shared?.identifier] });
    expect(pkg.files.has('media/shared.png')).toBe(false);
    expect(cp.getResources(pkg.manifest.root).flatMap((r) => r.dependencies)).toEqual([]);
    // the documents still point at it: reported, not repaired
    expect(cp.checkPackage(pkg).filter((m) => m.severity !== 'info')).toEqual([]);
  });

  it('removes a file of a resource that stays, and drops href when it was the entry file', () => {
    const pkg = build();
    expect(cp.removeFile(pkg, 'media/own.png')).toEqual({ resources: [] });
    expect(resource(pkg, 'items/q1.xml')?.files).toEqual(['items/q1.xml']);
    const r = cp.removeFile(pkg, 'items/q1.xml');
    expect(r.resources).toHaveLength(1);
    expect(cp.getResources(pkg.manifest.root).map((x) => x.files)).not.toContainEqual([
      'items/q1.xml',
    ]);
  });

  it('keeps the resource and drops its href when the entry file goes but others stay', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addFile(pkg, 'a.css', new Uint8Array([1]));
    cp.addFile(pkg, 'b.css', new Uint8Array([1]));
    cp.addResource(pkg.manifest.root, {
      identifier: 'R',
      type: 'webcontent',
      href: 'a.css',
      files: ['a.css', 'b.css'],
    });
    expect(cp.removeFile(pkg, 'a.css')).toEqual({ resources: [] });
    const r = cp.getResources(pkg.manifest.root)[0];
    expect(r?.href).toBeUndefined();
    expect(r?.files).toEqual(['b.css']);
  });
});

describe('finalizePackage prunes what no longer holds (impl§6)', () => {
  it('drops a file the item no longer uses, and a dependency on a stimulus it no longer refers to', () => {
    const pkg = build();
    const q1 = resource(pkg, 'items/q1.xml');
    expect(q1?.files).toContain('media/own.png');
    // the editor removes the image from the item
    pkg.files.set(
      'items/q1.xml',
      cp.textToBytes(
        serializeXml(
          parseDocument(
            dec(pkg.files.get('items/q1.xml')).replace('<img alt="a" src="../media/own.png"/>', ''),
          ),
        ),
      ),
    );
    const messages = cp.finalizePackage(pkg);
    expect(messages).toContainEqual(
      expect.objectContaining({
        code: 'cp.file-removed',
        params: { resource: q1?.identifier, path: 'media/own.png', reason: 'unreferenced' },
      }),
    );
    expect(resource(pkg, 'items/q1.xml')?.files).toEqual(['items/q1.xml']);
    expect(pkg.files.has('media/own.png')).toBe(true);
  });

  it('drops the shared media resource and the dependencies when no item uses it any more', () => {
    const pkg = build();
    for (const q of ['q1', 'q2']) {
      const p = `items/${q}.xml`;
      pkg.files.set(
        p,
        cp.textToBytes(
          dec(pkg.files.get(p)).replace('<img alt="a" src="../media/shared.png"/>', ''),
        ),
      );
    }
    const messages = cp.finalizePackage(pkg).map((m) => m.code);
    expect(messages).toEqual(
      expect.arrayContaining(['cp.dependency-removed', 'cp.resource-removed']),
    );
    expect(cp.getResources(pkg.manifest.root).map((r) => r.type)).toEqual([
      'imsqti_item_xmlv3p0',
      'imsqti_item_xmlv3p0',
    ]);
  });

  it('drops a dependency on a resource that does not exist, and a file that is missing', () => {
    const pkg = build();
    const q = resource(pkg, 'items/q2.xml') as cp.ResourceInfo;
    q.element.children.push({
      kind: 'element',
      name: 'dependency',
      prefix: null,
      ns: q.element.ns,
      namespaces: {},
      attributes: { identifierref: 'GONE' },
      children: [],
    });
    pkg.files.delete('media/own.png');
    const messages = cp.finalizePackage(pkg);
    expect(messages.map((m) => `${m.code}:${String(m.params?.['reason'])}`)).toEqual(
      expect.arrayContaining(['cp.dependency-removed:unknown', 'cp.file-removed:missing']),
    );
  });

  it('keeps entries when prune is false, and dependencies of other kinds', () => {
    const pkg = build();
    pkg.files.delete('media/own.png');
    cp.finalizePackage(pkg, { prune: false });
    expect(resource(pkg, 'items/q1.xml')?.files).toContain('media/own.png');
    // a resourcemetadata dependency cannot be derived from the item: kept
    cp.addFile(pkg, 'meta/q2.xml', cp.textToBytes('<lom xmlns="http://ltsc.ieee.org/xsd/LOM"/>'));
    const meta = cp.addResource(pkg.manifest.root, {
      identifier: 'META',
      type: 'resourcemetadata/xml',
      href: 'meta/q2.xml',
      files: ['meta/q2.xml'],
    });
    expect(meta.attributes['identifier']).toBe('META');
    const q2 = resource(pkg, 'items/q2.xml') as cp.ResourceInfo;
    q2.element.children.push({
      kind: 'element',
      name: 'dependency',
      prefix: null,
      ns: q2.element.ns,
      namespaces: {},
      attributes: { identifierref: 'META' },
      children: [],
    });
    cp.finalizePackage(pkg);
    expect(resource(pkg, 'items/q2.xml')?.dependencies).toContain('META');
  });

  it('a package built by the editor is stable: finalizing twice changes nothing', () => {
    const pkg = build();
    const once = cp.writeManifest(pkg.manifest).xml;
    expect(cp.finalizePackage(pkg).filter((m) => m.code !== 'cp.reference-unresolved')).toEqual([]);
    expect(cp.writeManifest(pkg.manifest).xml).toBe(once);
  });
});

describe('documentReferences (info§4.6.2, §5.77, §7.17)', () => {
  const doc = parseDocument(
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="I" adaptive="false" time-dependent="false"><qti-response-processing template-location="../rp/t.xml"/><qti-item-body><qti-portable-custom-interaction response-identifier="R" custom-interaction-type-identifier="x" module="x"><qti-interaction-modules primary-configuration="../m/c.js"><qti-interaction-module id="x" primary-path="../m/a.js" fallback-path="../m/b.js"/></qti-interaction-modules></qti-portable-custom-interaction></qti-item-body></qti-assessment-item>`,
  );
  it('sees template-location as a document and PCI modules and configuration as media', () => {
    expect(cp.documentReferences(doc, 'items/i.xml')).toEqual({
      documents: ['rp/t.xml'],
      media: ['m/c.js', 'm/a.js', 'm/b.js'],
    });
  });
  it('makes PCI files part of the resource and the template a dependency', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    for (const f of ['m/a.js', 'm/b.js', 'm/c.js']) cp.addFile(pkg, f, new Uint8Array([1]));
    cp.addFile(
      pkg,
      'rp/t.xml',
      cp.textToBytes(
        '<qti-response-processing xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"/>',
      ),
    );
    cp.addFile(pkg, 'items/i.xml', cp.textToBytes(serializeXml(doc)));
    const t = cp.addResource(pkg.manifest.root, {
      identifier: 'RP',
      type: 'imsqti_rptemplate_xmlv3p0',
      href: 'rp/t.xml',
      files: ['rp/t.xml'],
    });
    const r = cp.addResource(pkg.manifest.root, {
      identifier: 'I',
      type: 'imsqti_item_xmlv3p0',
      href: 'items/i.xml',
      files: ['items/i.xml'],
    });
    cp.finalizePackage(pkg);
    expect(t.attributes['identifier']).toBe('RP');
    const res = cp
      .getResources(pkg.manifest.root)
      .find((x) => x.identifier === r.attributes['identifier']);
    expect(res?.files).toEqual(['items/i.xml', 'm/c.js', 'm/a.js', 'm/b.js']);
    expect(res?.dependencies).toEqual(['RP']);
  });
});

describe('refreshItemMetadata can take a manual scoringMode away (md§2.3)', () => {
  it('keeps it when none is given, replaces the set when one is, and removes the vendor with an empty string', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const doc = item('q');
    const r = cp.addItem(pkg, doc, {
      path: 'items/q.xml',
      lom: false,
      manual: { scoringMode: ['human'], toolVendor: 'V' },
    });
    const read = (): cp.QtiMetadata =>
      cp.readQtiMetadata(
        (
          cp
            .getResources(pkg.manifest.root)[0]
            ?.element.children.find(
              (c) => c.kind === 'element' && c.name === 'metadata',
            ) as XmlElement
        ).children.find((c) => c.kind === 'element' && c.name === 'qtiMetadata') as XmlElement,
      );
    expect(read().scoringMode).toContain('human');
    cp.refreshItemMetadata(pkg, r.identifier, doc.root);
    expect(read().scoringMode).toContain('human');
    expect(read().toolVendor).toBe('V');
    cp.refreshItemMetadata(pkg, r.identifier, doc.root, { scoringMode: [] });
    expect(read().scoringMode).not.toContain('human');
    expect(read().toolVendor).toBe('V');
    cp.refreshItemMetadata(pkg, r.identifier, doc.root, { toolVendor: '' });
    expect(read().toolVendor).toBeUndefined();
  });
});

describe('writePackage({ pretty }) indents the manifest (impl§6)', () => {
  it('indents manifest, metadata, LOM and CSM, keeps the meaning, and is idempotent', async () => {
    const pkg = build();
    cp.setLom(pkg, 'manifest', { title: { en: 'Pack' } });
    cp.setCurriculumStandards(
      pkg,
      { resource: resource(pkg, 'items/q1.xml')?.identifier ?? '' },
      { goals: [{ guid: 'g1', provider: 'p' }] },
    );
    const compact = dec(writePackage(pkg).files.get('imsmanifest.xml'));
    const pretty = dec(writePackage(pkg, { pretty: true }).files.get('imsmanifest.xml'));
    expect(pretty).toContain('\n  <resources>\n    <resource ');
    expect(pretty).toContain(
      '\n      <metadata>\n        <qtim:qtiMetadata>\n          <qtim:itemTemplate>false</qtim:itemTemplate>',
    );
    expect(pretty).toContain('<lom:entry>q1</lom:entry>');
    const strip = (n: XmlNode): XmlNode =>
      n.kind === 'element'
        ? {
            ...n,
            children: n.children
              .filter(
                (c) =>
                  !(
                    c.kind === 'text' &&
                    c.value.trim() === '' &&
                    n.children.some((x) => x.kind === 'element')
                  ),
              )
              .map(strip),
          }
        : n;
    const canon = (x: string): string =>
      canonicalForm({ ...parseDocument(x), root: strip(parseDocument(x).root) as XmlElement });
    expect(canon(pretty)).toBe(canon(compact));
    // text-only elements are not touched
    expect(pretty).toContain('<schema>QTI Package</schema>');
    // idempotent through a read and a write
    const again = readPackage(writePackage(pkg, { pretty: true }).files).package as QtiPackage;
    expect(
      dec(
        writePackage(again, { pretty: true, cpVersion: 'preserve' }).files.get('imsmanifest.xml'),
      ),
    ).toBe(pretty);
    await expectValid(pkg, { pretty: true });
  });
});

describe('foreign element in file/metadata (impl§6.3, XSD FileMetadataDType strict wildcard)', () => {
  it('is not written, with a warning, so that the manifest stays valid; in memory it is kept', async () => {
    const pkg = build();
    const r = resource(pkg, 'items/q2.xml') as cp.ResourceInfo;
    const file = r.element.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'file',
    ) as XmlElement;
    const foreign = (ns: string): XmlElement => ({
      kind: 'element',
      name: 'thing',
      prefix: 'x',
      ns,
      namespaces: { x: ns },
      attributes: {},
      children: [],
    });
    file.children.push({
      kind: 'element',
      name: 'metadata',
      prefix: null,
      ns: file.ns,
      namespaces: {},
      attributes: {},
      children: [
        foreign('urn:example:foreign'),
        {
          kind: 'element',
          name: 'lom',
          prefix: 'lom',
          ns: 'http://ltsc.ieee.org/xsd/LOM',
          namespaces: {},
          attributes: {},
          children: [],
        },
      ],
    });
    const out = writePackage(pkg);
    expect(out.messages.filter((m) => m.code === 'cp.file-metadata-dropped')).toEqual([
      expect.objectContaining({
        severity: 'warning',
        params: {
          resource: r.identifier,
          path: 'items/q2.xml',
          element: '{urn:example:foreign}thing',
        },
      }),
    ]);
    const xml = dec(out.files.get('imsmanifest.xml'));
    expect(xml).not.toContain('urn:example:foreign');
    expect(xml).toContain('<lom:lom/>');
    expect(file.children.length).toBe(1); // the model keeps it
    expect((await validateXsd({ m: xml }))['m']).toMatchObject({ valid: true });
    // preserve writes what was read
    expect(cp.writeManifest(pkg.manifest, { cpVersion: 'preserve' }).xml).toContain(
      'urn:example:foreign',
    );
  });
});

describe('LOM and curriculum standards (ADR 0015, 0038, 0041; md§2.7, impl§6.4)', () => {
  const idOf = (pkg: QtiPackage, path: string): string => resource(pkg, path)?.identifier ?? '';

  it('sets one record per resource with a string per language, never filling in a language', async () => {
    const pkg = build();
    const owner = { resource: idOf(pkg, 'items/q1.xml') };
    expect(
      cp.setLom(pkg, owner, {
        title: { en: 'One', nl: 'Een', '': 'Zonder' },
        description: { nl: 'Beschrijving' },
      }),
    ).toEqual([]);
    const xml = cp.writeManifest(pkg.manifest).xml;
    expect(xml).toContain('<lom:string language="en">One</lom:string>');
    expect(xml).toContain('<lom:string>Zonder</lom:string>');
    // no general/language was invented from the string languages
    const [rec] = cp.readLomRecords(pkg, owner);
    expect(rec?.fields.languages).toEqual(['en']); // from addItem's minimal record, untouched
    expect(rec?.fields.title).toEqual({ en: 'One', nl: 'Een', '': 'Zonder' });
    expect(rec?.fields.identifiers).toEqual([{ entry: 'q1' }]);
    expect(rec?.fields.format).toBe('text/x-imsqti-item-xml');
    await expectValid(pkg);
    // one lom per resource: a second set edits the same record
    cp.setLom(pkg, owner, { title: { en: 'Two' } });
    expect(cp.writeManifest(pkg.manifest).xml.match(/<lom:lom>/g)).toHaveLength(2);
    expect(cp.readLomRecords(pkg, owner)[0]?.fields.title).toEqual({ en: 'Two' });
  });

  it('writes the typed fields and reads them back; an empty value removes the field', async () => {
    const pkg = build();
    const owner = { resource: idOf(pkg, 'items/q2.xml') };
    cp.setLom(pkg, owner, {
      languages: ['nl', 'en'],
      keywords: { nl: ['rekenen', 'breuken'], en: ['fractions'] },
      version: { en: '1.2' },
      status: 'draft',
      authors: ['Jan Jansen'],
      learningResourceType: 'exercise',
      copyright: true,
      rights: { en: 'CC BY' },
    });
    await expectValid(pkg);
    const f = cp.readLomRecords(pkg, owner)[0]?.fields;
    expect(f).toMatchObject({
      languages: ['nl', 'en'],
      keywords: { nl: ['rekenen', 'breuken'], en: ['fractions'] },
      version: { en: '1.2' },
      status: 'draft',
      authors: ['Jan Jansen'],
      learningResourceType: 'exercise',
      copyright: true,
      rights: { en: 'CC BY' },
    });
    cp.setLom(pkg, owner, {
      status: undefined,
      authors: [],
      keywords: {},
      rights: {},
      copyright: undefined,
      learningResourceType: undefined,
      version: {},
      languages: [],
    });
    const g = cp.readLomRecords(pkg, owner)[0]?.fields;
    expect(g).toMatchObject({ authors: [], keywords: {}, rights: {}, languages: [], version: {} });
    expect(g?.status).toBeUndefined();
    expect(cp.writeManifest(pkg.manifest).xml).not.toContain('lifeCycle');
    await expectValid(pkg);
  });

  it('keeps LOM content it does not know about', () => {
    const pkg = build();
    const owner = { resource: idOf(pkg, 'items/q1.xml') };
    const record = cp
      .getResources(pkg.manifest.root)[0]
      ?.element.children.find((c): c is XmlElement => c.kind === 'element' && c.name === 'metadata')
      ?.children.find(
        (c): c is XmlElement => c.kind === 'element' && c.name === 'lom',
      ) as XmlElement;
    record.children.push({
      kind: 'element',
      name: 'annotation',
      prefix: 'lom',
      ns: 'http://ltsc.ieee.org/xsd/LOM',
      namespaces: {},
      attributes: {},
      children: [
        {
          kind: 'element',
          name: 'description',
          prefix: 'lom',
          ns: 'http://ltsc.ieee.org/xsd/LOM',
          namespaces: {},
          attributes: {},
          children: [],
        },
      ],
    });
    cp.setLom(pkg, owner, { title: { en: 'T' } });
    expect(cp.writeManifest(pkg.manifest).xml).toContain('<lom:annotation>');
  });

  it('sets the LOM and CSM of the manifest in schema order and creates what is missing', async () => {
    const pkg = build();
    expect(cp.setLom(pkg, 'manifest', { title: { nl: 'Pakket' }, languages: ['nl'] })).toEqual([]);
    cp.setCurriculumStandards(pkg, 'manifest', {
      resourceLabel: 'L',
      goals: [
        {
          guid: 'A',
          provider: 'P',
          region: 'NL',
          version: '1',
          label: 'Goal',
          uri: 'https://example.org/a',
        },
        { guid: 'B', provider: 'P', region: 'NL', version: '1' },
        { guid: 'C' },
      ],
    });
    const xml = cp.writeManifest(pkg.manifest).xml;
    const order = [
      '<schema>',
      '<schemaversion>',
      '<csm:curriculumStandardsMetadataSet',
      '<lom:lom>',
    ].map((s) => xml.indexOf(s));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((i) => i > 0)).toBe(true);
    expect((await validateXsd({ m: xml }))['m']).toMatchObject({ valid: true });
    expect(cp.readCurriculumStandards(pkg, 'manifest')).toEqual({
      resourceLabel: 'L',
      goals: [
        {
          provider: 'P',
          region: 'NL',
          version: '1',
          label: 'Goal',
          uri: 'https://example.org/a',
          guid: 'A',
        },
        { provider: 'P', region: 'NL', version: '1', guid: 'B' },
        { guid: 'C' },
      ],
    });
    // replacing, and removing
    cp.setCurriculumStandards(pkg, 'manifest', { goals: [] });
    expect(cp.readCurriculumStandards(pkg, 'manifest')).toBeUndefined();
    cp.setLom(pkg, 'manifest', { title: {}, languages: [] });
    expect(cp.writeManifest(pkg.manifest).xml.split('<resources>')[0]).not.toContain('lom:lom');
    expect((await validateXsd({ m: cp.writeManifest(pkg.manifest).xml }))['m']).toMatchObject({
      valid: true,
    });
  });

  it('puts a resource LOM after qtiMetadata and csm, and removes an empty metadata element', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addFile(pkg, 'a.css', new Uint8Array([1]));
    cp.addResource(pkg.manifest.root, {
      identifier: 'R',
      type: 'webcontent',
      href: 'a.css',
      files: ['a.css'],
    });
    cp.setLom(pkg, { resource: 'R' }, { title: { en: 'Style' } });
    cp.setCurriculumStandards(pkg, { resource: 'R' }, { goals: [{ guid: 'g' }] });
    const xml = cp.writeManifest(pkg.manifest).xml;
    expect(xml.indexOf('csm:curriculumStandardsMetadataSet')).toBeLessThan(
      xml.indexOf('<lom:lom>'),
    );
    expect(xml.indexOf('<metadata>', xml.indexOf('<resource '))).toBeLessThan(
      xml.indexOf('<file '),
    );
    expect((await validateXsd({ m: xml }))['m']).toMatchObject({ valid: true });
    cp.setCurriculumStandards(pkg, { resource: 'R' }, { goals: [] });
    cp.setLom(pkg, { resource: 'R' }, { title: {} });
    expect(cp.writeManifest(pkg.manifest).xml).not.toMatch(
      /<metadata>\s*<\/metadata>|<metadata\/>.*<file/s,
    );
    expect(cp.setLom(pkg, { resource: 'NOPE' }, {})[0]?.code).toBe('cp.resource-unknown');
  });

  it('[ADR 0041 §3] reads LOM from resourcemetadata/xml files per language, edits them in place, and does not mix', () => {
    const pkg = build();
    const owner = { resource: idOf(pkg, 'items/q2.xml') };
    const lomFile = (lang: string, title: string): Uint8Array =>
      cp.textToBytes(
        `<lom xmlns="http://ltsc.ieee.org/xsd/LOM"><general><title><string language="${lang}">${title}</string></title></general><metaMetadata><language>${lang}</language></metaMetadata></lom>`,
      );
    cp.addFile(pkg, 'meta/q2.nl.xml', lomFile('nl', 'Titel'));
    cp.addFile(pkg, 'meta/q2.en.xml', lomFile('en', 'Title'));
    // q2 has a minimal embedded record from addItem: remove it to get the external-only case
    cp.setLom(pkg, owner, { title: {}, identifiers: [], languages: [], format: undefined });
    for (const [id, f] of [
      ['M-nl', 'meta/q2.nl.xml'],
      ['M-en', 'meta/q2.en.xml'],
    ] as const) {
      cp.addResource(pkg.manifest.root, {
        identifier: id,
        type: 'resourcemetadata/xml',
        href: f,
        files: [f],
      });
      const q2 = resource(pkg, 'items/q2.xml') as cp.ResourceInfo;
      q2.element.children.push({
        kind: 'element',
        name: 'dependency',
        prefix: null,
        ns: q2.element.ns,
        namespaces: {},
        attributes: { identifierref: id },
        children: [],
      });
    }
    const records = cp.readLomRecords(pkg, owner);
    expect(records.map((r) => [r.source, r.language, r.fields.title])).toEqual([
      ['meta/q2.nl.xml', 'nl', { nl: 'Titel' }],
      ['meta/q2.en.xml', 'en', { en: 'Title' }],
    ]);
    expect(cp.setLom(pkg, owner, { title: { en: 'x' } })[0]).toMatchObject({
      code: 'cp.lom-external',
      severity: 'error',
    });
    cp.setExternalLom(pkg, 'meta/q2.nl.xml', { title: { nl: 'Nieuw' } });
    expect(cp.readLomRecords(pkg, owner)[0]?.fields.title).toEqual({ nl: 'Nieuw' });
    expect(dec(pkg.files.get('meta/q2.nl.xml'))).toContain(
      '<metaMetadata><language>nl</language></metaMetadata>',
    );
    expect(() => {
      cp.setExternalLom(pkg, 'items/q2.xml', {});
    }).toThrow(/not-lom/);
    expect(() => {
      cp.setExternalLom(pkg, 'nope.xml', {});
    }).toThrow(/file-missing/);
  });
});

describe('repointReferences (impl§6, like Edit Links)', () => {
  it('points references at another file, keeps both files, and finalize brings the manifest in line', () => {
    const pkg = build();
    cp.addFile(pkg, 'media/new.png', new Uint8Array([9]));
    const { documents } = cp.repointReferences(pkg, 'media/own.png', 'media/new.png');
    expect(documents).toEqual(['items/q1.xml']);
    expect(dec(pkg.files.get('items/q1.xml'))).toContain('src="../media/new.png"');
    expect(pkg.files.has('media/own.png')).toBe(true);
    const messages = cp.finalizePackage(pkg).map((m) => `${m.code}:${String(m.params?.['path'])}`);
    expect(messages).toEqual(
      expect.arrayContaining(['cp.file-added:media/new.png', 'cp.file-removed:media/own.png']),
    );
    expect(resource(pkg, 'items/q1.xml')?.files).toEqual(['items/q1.xml', 'media/new.png']);
    expect(() => {
      cp.repointReferences(pkg, 'media/new.png', 'media/none.png');
    }).toThrow(/file-missing/);
    expect(() => {
      cp.repointReferences(pkg, 'media/new.png', '../x');
    }).toThrow(/unsafe-path/);
  });
});

describe('writePackage writes documents as QTI 3.0.1 (ADR 0006)', () => {
  const old = `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd" identifier="i" title="I" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;
  it('upgrades the schemaLocation of a 3.0.0 item and says so; preserve leaves it', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addFile(pkg, 'items/i.xml', cp.textToBytes(old));
    cp.addResource(pkg.manifest.root, {
      identifier: 'I',
      type: 'imsqti_item_xmlv3p0',
      href: 'items/i.xml',
      files: ['items/i.xml'],
    });
    const out = writePackage(pkg);
    const xml = dec(out.files.get('items/i.xml'));
    expect(xml).toContain('imsqti_asiv3p0p1_v1p0.xsd');
    expect(xml).not.toContain('imsqti_asiv3p0_v1p0.xsd');
    expect(out.messages).toContainEqual({
      code: 'cp.upgraded.document-schema-location',
      params: { path: 'items/i.xml' },
      severity: 'info',
    });
    expect((await validateXsd({ i: xml }))['i']).toMatchObject({
      valid: true,
      schema: 'asi-3.0.1',
    });
    expect(pkg.files.get('items/i.xml')).toEqual(cp.textToBytes(old)); // the model is not touched
    const kept = writePackage(pkg, { cpVersion: 'preserve' });
    expect(dec(kept.files.get('items/i.xml'))).toBe(old);
  });
  it('leaves a 3.0.1 document byte for byte', () => {
    const pkg = build();
    const out = writePackage(pkg);
    expect(out.files.get('items/q1.xml')).toBe(pkg.files.get('items/q1.xml'));
    expect(out.messages.map((m) => m.code)).not.toContain('cp.upgraded.document-schema-location');
  });
});

describe('English texts of the cp.* codes', () => {
  it('has a text for every code the cp sources produce, with the params it uses', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const dir = new URL('../src/cp/', import.meta.url);
    const codes = new Set<string>();
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts') && n !== 'messages.en.ts'))
      for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/'(cp\.[a-z0-9.-]+)'/g))
        codes.add(m[1] as string);
    const table = cp.packageMessagesEn;
    expect([...codes].filter((c) => !(c in table))).toEqual([]);
    expect(Object.keys(table).filter((c) => !codes.has(c))).toEqual([]);
  });
});
