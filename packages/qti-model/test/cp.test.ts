import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  canonicalForm,
  cp,
  createItem,
  createElement,
  parseDocument,
  parseItem,
  readPackage,
  serializeXml,
  text,
  writePackage,
  type QtiPackage,
} from '../src';
import { examplesDir } from './helpers/examples';
import { independentCanonical } from './helpers/independent';
import { validateXsd } from './helpers/validate';

const manifests = readdirSync(examplesDir, { recursive: true })
  .map(String)
  .filter((e) => e.endsWith('imsmanifest.xml'))
  .sort()
  .map((name) => ({ name, xml: readFileSync(join(examplesDir, name), 'utf8') }));

/**
 * Official manifests that are invalid against the CP schema named in their own schemaLocation
 * (spec-inventaris): two say `schemaversion` 3.0.1 under the 3.0.0 schema, two use the resource
 * type `imslti_xmlv1p1`, which exists only in CP 3.0.1.
 */
const INVALID_IN_SOURCE = new Set([
  'QTI3_BPIG_Examples/imsmanifest.xml',
  'QTI3_BeginnersGuide_Examples/imsmanifest.xml',
  'qtiv3-examples/packaging/lti/imsmanifest.xml',
  'qtiv3-examples/packaging/testWithLti/imsmanifest.xml',
]);

describe('official manifests (CP 3.0.0/3.0.1)', () => {
  it('finds the 27 manifests', () => {
    expect(manifests).toHaveLength(27);
  });

  it.each(manifests.map((m) => [m.name, m.xml] as const))(
    '[impl§6] round-trips %s losslessly',
    (_n, xml) => {
      const doc = cp.parseManifest(xml);
      const out = cp.writeManifest(doc, { cpVersion: 'preserve' }).xml;
      expect(independentCanonical(out)).toBe(independentCanonical(xml));
      expect(canonicalForm(parseDocument(out))).toBe(canonicalForm(parseDocument(xml)));
      expect(serializeXml(parseDocument(out))).toBe(out);
    },
  );

  describe('XSD', () => {
    let source: Awaited<ReturnType<typeof validateXsd>> = {};
    let upgraded: Awaited<ReturnType<typeof validateXsd>> = {};
    let messages: Record<string, string[]> = {};
    beforeAll(async () => {
      source = await validateXsd(Object.fromEntries(manifests.map((m) => [m.name, m.xml])));
      const ups = manifests.map(
        (m) => [m.name, cp.writeManifest(cp.parseManifest(m.xml))] as const,
      );
      upgraded = await validateXsd(Object.fromEntries(ups.map(([n, w]) => [n, w.xml])));
      messages = Object.fromEntries(ups.map(([n, w]) => [n, w.messages.map((x) => x.code)]));
    });

    it('the sources are valid except the documented ones', () => {
      const invalid = Object.entries(source)
        .filter(([, r]) => !r.valid)
        .map(([n]) => n);
      expect(invalid.sort()).toEqual([...INVALID_IN_SOURCE].sort());
    });

    it('[cp-3.0.1 | ADR 0006] every manifest is valid CP 3.0.1 after the upgrade', () => {
      expect(
        Object.entries(upgraded).filter(([, r]) => !r.valid || r.schema !== 'cp-3.0.1'),
      ).toEqual([]);
      expect(Object.keys(upgraded)).toHaveLength(27);
    });

    it('[ADR 0006] the upgrade says what it changed', () => {
      for (const m of manifests) {
        const codes = messages[m.name] ?? [];
        const doc = cp.parseManifest(m.xml);
        const sv = doc.root.children
          .flatMap((c) => (c.kind === 'element' && c.name === 'metadata' ? c.children : []))
          .find((c) => c.kind === 'element' && c.name === 'schemaversion');
        const declared =
          sv?.kind === 'element'
            ? sv.children
                .map((t) => (t.kind === 'text' ? t.value : ''))
                .join('')
                .trim()
            : '';
        // Only a manifest that declares 3.0.0 gets a schemaversion change; the others already say 3.0.1.
        expect(codes.includes('cp.upgraded.schemaversion'), m.name).toBe(declared === '3.0.0');
      }
    });
  });
});

describe('upgrade', () => {
  const v300 = `<manifest xmlns="${cp.CP_NAMESPACE}" xmlns:cpext="${cp.CP_EXTENSION_NAMESPACE}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
    xsi:schemaLocation="${cp.CP_NAMESPACE} https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0_imscpv1p2_v1p0.xsd" identifier="M">
    <metadata><schema>QTI Package</schema><schemaversion>3.0.0</schemaversion></metadata><organizations/>
    <resources>
      <resource identifier="R1" type="imsqti_item_xmlv3p0" href="i.xml"><file href="i.xml"/>
        <cpext:variant identifier="V1"><cpext:metadata/></cpext:variant></resource>
      <resource identifier="R2" type="imsqti_responseprocessing_xmlv3p0" href="r.xml"><file href="r.xml"/></resource>
      <resource identifier="R3" type="imsqti_usagedata_xmlv3p0" href="u.xml"><file href="u.xml"/></resource>
    </resources></manifest>`;

  it('[ADR 0006 | ADR 0009 | ADR 0015] upgrades on a copy and reports every change', () => {
    const doc = cp.parseManifest(v300);
    const before = serializeXml(doc);
    const up = cp.upgradeManifest(doc);
    expect(serializeXml(doc)).toBe(before);
    expect(cp.cpVersionOf(doc)).toBe('3.0.0');
    expect(cp.cpVersionOf(up.document)).toBe('3.0.1');
    // Header changes first, then per resource in document order.
    expect(up.messages.map((m) => m.code)).toEqual([
      'cp.upgraded.schemaversion',
      'cp.upgraded.schema-location',
      'cp.variant-dropped',
      'cp.upgraded.resource-type',
      'cp.upgraded.resource-type',
    ]);
    expect(up.messages.find((m) => m.code === 'cp.variant-dropped')).toMatchObject({
      severity: 'warning',
      params: { resource: 'R1' },
    });
    const types = cp.getResources(up.document.root).map((r) => r.type);
    expect(types).toEqual([
      'imsqti_item_xmlv3p0',
      'imsqti_resprocessing_xmlv3p0',
      'qtiusagedata/xml',
    ]);
    expect(cp.getResources(up.document.root)[0]?.variants).toEqual([]);
    // A second upgrade changes nothing.
    expect(cp.upgradeManifest(up.document).messages).toEqual([]);
  });

  it('keeps the files of a variant (ADR 0009) and reads both resource type spellings', () => {
    expect(cp.canonicalResourceType('imsqti_responseprocessing_xmlv3p0')).toBe(
      'imsqti_resprocessing_xmlv3p0',
    );
    expect(cp.canonicalResourceType('imsqti_usagedata_xmlv3p0')).toBe('qtiusagedata/xml');
    expect(cp.canonicalResourceType('webcontent')).toBe('webcontent');
    const r = cp.getResources(cp.parseManifest(v300).root)[0];
    expect(r?.variants).toHaveLength(1);
    expect(r?.files).toEqual(['i.xml']);
  });

  it('writes the upgraded manifest valid against CP 3.0.1', async () => {
    const out = cp.writeManifest(cp.parseManifest(v300)).xml;
    const r = (await validateXsd({ m: out })).m;
    expect(r).toMatchObject({ valid: true, schema: 'cp-3.0.1' });
  });

  it('rejects a document that is not a manifest', () => {
    expect(() => cp.parseManifest('<a/>')).toThrow();
  });
});

describe('QTI metadata derived from the item (ADR 0015, md§2.3)', () => {
  const body = (inner: string, attrs = ''): ReturnType<typeof parseItem> =>
    parseItem(
      `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="T" time-dependent="false" ${attrs}>${inner}</qti-assessment-item>`,
    );

  it('derives interaction types, feedback, solution, scoring and tool info', () => {
    const item = body(
      `<qti-response-declaration identifier="R" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
       <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
       <qti-outcome-declaration identifier="MAN" cardinality="single" base-type="float" external-scored="human"/>
       <qti-item-body><qti-choice-interaction response-identifier="R"><qti-simple-choice identifier="A">A</qti-simple-choice></qti-choice-interaction>
       <qti-text-entry-interaction response-identifier="R"/><qti-choice-interaction response-identifier="R"><qti-simple-choice identifier="A">A</qti-simple-choice></qti-choice-interaction>
       <qti-feedback-block outcome-identifier="SCORE" identifier="x" show-hide="show"><qti-content-body><p>f</p></qti-content-body></qti-feedback-block></qti-item-body>
       <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>`,
      'tool-name="Editor" tool-version="1.2"',
    );
    expect(cp.deriveQtiMetadata(item.root, { toolVendor: 'Acme' })).toEqual({
      itemTemplate: false,
      timeDependent: false,
      composite: true,
      interactionType: ['choiceInteraction', 'textEntryInteraction'],
      feedbackType: 'nonadaptive',
      solutionAvailable: true,
      scoringMode: ['responseprocessing', 'human'],
      toolName: 'Editor',
      toolVersion: '1.2',
      toolVendor: 'Acme',
    });
  });

  it('reads back what it writes and warns about differences', () => {
    const item = body('<qti-item-body><p>x</p></qti-item-body>', 'adaptive="true"');
    const derived = cp.deriveQtiMetadata(item.root);
    expect(derived).toMatchObject({
      feedbackType: 'adaptive',
      solutionAvailable: false,
      interactionType: [],
    });
    const el = cp.qtiMetadataElement(derived);
    expect(cp.readQtiMetadata(el)).toEqual(derived);
    const wrong = { ...derived, interactionType: ['choiceInteraction'], timeDependent: true };
    expect(
      cp.checkQtiMetadata(wrong, derived, 'R1').map((m) => (m.params as { field: string }).field),
    ).toEqual(['timeDependent', 'interactionType']);
  });
});

describe('package as a map of files', () => {
  const enc = (s: string): Uint8Array => cp.textToBytes(s);

  it('[PKG-05] normalises paths and refuses paths that leave the package', () => {
    expect(cp.normalisePackagePath('.\\a\\b.xml')).toBe('a/b.xml');
    for (const bad of ['../x', 'a/../../x', '/etc/passwd', 'C:/x', 'a\\..\\..\\x'])
      expect(cp.normalisePackagePath(bad), bad).toBeUndefined();
    expect(cp.resolvePackagePath('items/a.xml', '../img/x.png')).toBe('img/x.png');
    expect(cp.resolvePackagePath('a.xml', '../x')).toBeUndefined();
    expect(cp.resolvePackagePath('a.xml', 'https://x/y')).toBeUndefined();
  });

  it('reads an official package directory and reports no errors', () => {
    const dir = join(examplesDir, 'qtiv3-examples/packaging/simple');
    const files = new Map<string, Uint8Array>();
    for (const e of readdirSync(dir, { recursive: true })) {
      const p = join(dir, String(e));
      if (statSync(p).isFile()) files.set(String(e), new Uint8Array(readFileSync(p)));
    }
    const { package: pkg, messages } = readPackage(files);
    expect(pkg).toBeDefined();
    expect(messages.filter((m) => m.severity === 'error')).toEqual([]);
    const out = writePackage(pkg as QtiPackage);
    expect([...out.files.keys()].sort()).toEqual([...files.keys()].sort());
    expect(out.messages.map((m) => m.code)).toContain('cp.upgraded.schemaversion');
    // Everything but the manifest is passed through byte for byte, except a QTI document that names
    // the ASI 3.0.0 schema: that is written with the 3.0.1 schema (ADR 0006).
    for (const [p, bytes] of files) {
      if (p === 'imsmanifest.xml') continue;
      const upgraded = out.messages.some(
        (m) => m.code === 'cp.upgraded.document-schema-location' && m.params?.['path'] === p,
      );
      if (upgraded) {
        expect(cp.bytesToText(out.files.get(p) as Uint8Array)).toContain(
          'imsqti_asiv3p0p1_v1p0.xsd',
        );
      } else expect(out.files.get(p)).toEqual(bytes);
    }
  });

  it('reports problems without refusing to read', () => {
    const manifest = `<manifest xmlns="${cp.CP_NAMESPACE}" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>3.0.1</schemaversion></metadata><organizations/>
      <resources><resource identifier="R1" type="imsqti_item_xmlv3p0" href="a.xml"><file href="a.xml"/><file href="gone.xml"/><dependency identifierref="NOPE"/></resource></resources></manifest>`;
    const { package: pkg, messages } = readPackage(
      new Map([
        ['imsmanifest.xml', enc(manifest)],
        ['a.xml', enc('<x/>')],
        ['orphan.png', enc('x')],
        ['../evil.xml', enc('x')],
        ['sub/imsmanifest.xml', enc('<x/>')],
      ]),
    );
    expect(pkg).toBeDefined();
    const codes = messages.map((m) => m.code).sort();
    expect(codes).toEqual(
      [
        'cp.dependency-unknown',
        'cp.file-missing',
        'cp.file-unreferenced',
        'cp.file-unreferenced',
        'cp.nested-manifest',
        'cp.unsafe-path',
      ].sort(),
    );
  });

  it('a package without a readable manifest gives no package', () => {
    expect(readPackage(new Map()).package).toBeUndefined();
    expect(readPackage(new Map([['imsmanifest.xml', enc('<not xml')]])).messages[0]?.severity).toBe(
      'error',
    );
    expect(readPackage(new Map([['imsmanifest.xml', enc('<other/>')]])).package).toBeUndefined();
  });
});

describe('building a package (export)', () => {
  const item = (id: string, extra = ''): ReturnType<typeof createItem> => {
    const doc = createItem({ identifier: id, title: `Item ${id}`, lang: 'en' });
    doc.root.children.push(
      createElement('qti-item-body', {}, [
        // img is inline content, so it belongs inside a block.
        createElement('p', {}, [
          text('Look: '),
          createElement('img', { src: '../media/shared.png', alt: 'shared' }),
          ...(extra ? [createElement('img', { src: extra, alt: 'own' })] : []),
        ]),
      ]),
    );
    return doc;
  };

  it('[spec brief §7 | ADR 0015] creates resources, dependencies, shared media and metadata that validate', async () => {
    const pkg = cp.createPackage({ identifier: 'PKG-1' });
    cp.addFile(pkg, 'media/shared.png', new Uint8Array([1, 2, 3]));
    cp.addFile(pkg, 'media/own.png', new Uint8Array([4]));
    const r1 = cp.addItem(pkg, item('q1', '../media/own.png'), { path: 'items/q1.xml' });
    const r2 = cp.addItem(pkg, item('q2'), { path: 'items/q2.xml' });
    expect(r1.type).toBe('imsqti_item_xmlv3p0');
    const messages = cp.finalizePackage(pkg);
    expect(messages.map((m) => m.code)).toContain('cp.shared-media-resource');
    const resources = cp.getResources(pkg.manifest.root);
    const shared = resources.find((r) => r.type === 'webcontent');
    expect(shared?.files).toEqual(['media/shared.png']);
    for (const r of resources.filter((x) => x.type === 'imsqti_item_xmlv3p0'))
      expect(r.dependencies).toEqual([shared?.identifier]);
    expect(resources.find((r) => r.identifier === r1.identifier)?.files).toEqual([
      'items/q1.xml',
      'media/own.png',
    ]);
    expect(resources.find((r) => r.identifier === r2.identifier)?.files).toEqual(['items/q2.xml']);

    const out = writePackage(pkg);
    expect(out.messages.filter((m) => m.severity !== 'info')).toEqual([]);
    const manifestXml = cp.bytesToText(out.files.get('imsmanifest.xml') as Uint8Array);
    const results = await validateXsd({
      manifest: manifestXml,
      q1: cp.bytesToText(out.files.get('items/q1.xml') as Uint8Array),
    });
    expect(results['manifest']).toMatchObject({ valid: true, schema: 'cp-3.0.1' });
    expect(results['q1']).toMatchObject({ valid: true, schema: 'asi-3.0.1' });
    expect(manifestXml).not.toContain('<qtim:interactionType');
    expect(manifestXml).toContain('<qtim:timeDependent>false</qtim:timeDependent>');
    expect(manifestXml).toContain('<lom:entry>q1</lom:entry>');
    // Reading it back gives the same package without problems.
    const back = readPackage(out.files);
    expect(back.messages.filter((m) => m.severity !== 'info')).toEqual([]);
  });

  it('links an item to its stimulus and a test to its items', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const stim = parseDocument(
      `<qti-assessment-stimulus xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s1" title="S"><qti-stimulus-body><p>x</p></qti-stimulus-body></qti-assessment-stimulus>`,
    );
    const sr = cp.addStimulus(pkg, stim as never, { path: 'stimuli/s1.xml' });
    const doc = createItem({ identifier: 'q', title: 'Q' });
    doc.root.children.push(
      createElement('qti-assessment-stimulus-ref', { identifier: 's1', href: '../stimuli/s1.xml' }),
    );
    const ir = cp.addItem(pkg, doc, { path: 'items/q.xml' });
    const tr = cp.addTest(
      pkg,
      `<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T"><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true"><qti-assessment-item-ref identifier="q" href="items/q.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`,
      { path: 'test.xml', identifier: 't' },
    );
    cp.finalizePackage(pkg);
    const res = cp.getResources(pkg.manifest.root);
    expect(res.find((r) => r.identifier === ir.identifier)?.dependencies).toEqual([sr.identifier]);
    expect(res.find((r) => r.identifier === tr.identifier)?.dependencies).toEqual([ir.identifier]);
  });

  it('[ADR 0015] refreshing metadata regenerates it and warns about differences', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const doc = item('q');
    const r = cp.addItem(pkg, doc, { path: 'items/q.xml', lom: false });
    expect(cp.refreshItemMetadata(pkg, r.identifier, doc.root)).toEqual([]);
    doc.root.attributes['time-dependent'] = 'true';
    const warnings = cp.refreshItemMetadata(pkg, r.identifier, doc.root, { toolVendor: 'V' });
    expect(warnings.map((w) => w.code)).toEqual(['cp.metadata-differs']);
    const xml = cp.writeManifest(pkg.manifest).xml;
    expect(xml).toContain('<qtim:timeDependent>true</qtim:timeDependent>');
    expect(xml).toContain('<qtim:toolVendor>V</qtim:toolVendor>');
    expect(cp.refreshItemMetadata(pkg, 'NOPE', doc.root)[0]?.code).toBe('cp.resource-unknown');
  });
});
