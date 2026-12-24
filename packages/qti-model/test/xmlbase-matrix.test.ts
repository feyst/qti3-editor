import { describe, expect, it } from 'vitest';
import {
  baseOf,
  relativeReference,
  resolvePackagePath,
  resourceFilePaths,
} from '../src/cp/package';
import {
  cp,
  parseDocument,
  parseItem,
  parseStimulus,
  validatePackage,
  type XmlElement,
} from '../src';

// cp-3.0.1:imscp:manifest|resources|resource/@xml:base (CP 3.0.1 `xml:base`, ADR 0051): the `href` of a resource and of a file is read against the `xml:base` of the
// manifest, of `resources` and of the resource. Every place that reads or writes such a path must do so against
// that base. For each of these places and each placing of the base: after it two saves in a row give the same
// manifest, no file of the package is lost, every `file` of the manifest names a file that is there, and the
// file the place made or kept is listed by a resource.
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = (id: string, pic: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Item ${id}" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-item-body><p>Text <img src="${pic}" alt="x"/></p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>`;
const TEST = `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-test xmlns="${NS}" identifier="exam" title="Exam"><qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s" title="S" visible="true"><qti-rubric-block view="candidate"><p><img src="../images/a.png" alt="x"/></p></qti-rubric-block><qti-assessment-item-ref identifier="r1" href="../items/q1.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`;
const STIMULUS = `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-stimulus xmlns="${NS}" identifier="st" title="Text"><qti-stimulus-body><p>Read <img src="../images/c.png" alt="y"/></p></qti-stimulus-body></qti-assessment-stimulus>`;
const SECTION = `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-section xmlns="${NS}" identifier="sec" title="Sec" visible="true"><qti-rubric-block view="candidate"><p><img src="../images/a.png" alt="x"/></p></qti-rubric-block></qti-assessment-section>`;
const PNG = new Uint8Array([137, 80, 78, 71]);

/** Where `xml:base` sits: on the manifest, on `resources`, on every resource, or on several. */
const BASES: ReadonlyArray<{
  name: string;
  manifest?: string;
  resources?: string;
  resource?: boolean;
}> = [
  { name: 'none' },
  { name: 'manifest', manifest: 'pack/' },
  { name: 'resources', resources: 'pack/' },
  { name: 'resource', resource: true },
  { name: 'manifest + resources', manifest: 'pack/', resources: 'tests/' },
  { name: 'manifest + resource', manifest: 'pack/', resource: true },
  { name: 'resources + resource', resources: 'pack/', resource: true },
  { name: 'all three', manifest: 'pack/', resources: 'tests/', resource: true },
];
type Base = (typeof BASES)[number];

const resourcesEl = (pkg: cp.QtiPackage): XmlElement =>
  pkg.manifest.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
  ) as XmlElement;
const dirOf = (p: string): string => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');

/** Writes every `href` of the manifest relative to the base `b` puts there (the files stay where they are). */
function applyBase(pkg: cp.QtiPackage, b: Base): void {
  const root = pkg.manifest.root;
  const all = cp.getResources(root).map((r) => ({
    r,
    main: resourceFilePaths(root, r),
    href:
      r.href === undefined ? undefined : resolvePackagePath(`${baseOf(root, r.element)}x`, r.href),
  }));
  delete root.attributes['xml:base'];
  delete resourcesEl(pkg).attributes['xml:base'];
  if (b.manifest !== undefined) root.attributes['xml:base'] = b.manifest;
  if (b.resources !== undefined) resourcesEl(pkg).attributes['xml:base'] = b.resources;
  const prefix = baseOf(root);
  for (const { r, main, href } of all) {
    delete r.element.attributes['xml:base'];
    const own = href ?? main[0];
    if (b.resource && own !== undefined) {
      const rel = relativeReference(`${prefix}x`, `${dirOf(own)}x`);
      const base = rel.slice(0, -1);
      if (base !== '') r.element.attributes['xml:base'] = base;
    }
    const at = baseOf(root, r.element);
    const rewrite = (p: string): string => relativeReference(`${at}x`, p);
    if (href !== undefined) r.element.attributes['href'] = rewrite(href);
    let i = 0;
    for (const c of r.element.children)
      if (c.kind === 'element' && c.name === 'file')
        c.attributes['href'] = rewrite(main[i++] ?? '');
  }
}

/** A package with a test, an item, a shared text, a section file and their pictures, under `pack/`. */
function base(b: Base): cp.QtiPackage {
  const pkg = cp.createPackage({ identifier: 'P' });
  cp.addTest(pkg, TEST, { path: 'pack/tests/exam.xml' });
  cp.addItem(pkg, parseItem(ITEM('q1', '../images/b.png')), { path: 'pack/items/q1.xml' });
  cp.addStimulus(pkg, parseStimulus(STIMULUS), { path: 'pack/stimuli/st.xml' });
  for (const n of ['a', 'b', 'c', 'd']) cp.addFile(pkg, `pack/images/${n}.png`, PNG);
  cp.finalizePackage(pkg);
  applyBase(pkg, b);
  return pkg;
}

interface Place {
  readonly name: string;
  /** Changes the package; returns the paths the change made or must keep listed by a resource. */
  readonly run: (pkg: cp.QtiPackage) => string[];
  /** Files the place adds that need no resource (a loose picture): they must stay in the package. */
  readonly kept?: readonly string[];
}

const PLACES: readonly Place[] = [
  { name: 'open and save', run: () => ['pack/tests/exam.xml', 'pack/items/q1.xml'] },
  {
    name: 'a new item with a picture',
    run: (pkg) => {
      cp.addItem(pkg, parseItem(ITEM('q2', '../images/d.png')), { path: 'pack/items/q2.xml' });
      return ['pack/items/q2.xml', 'pack/images/d.png'];
    },
  },
  {
    name: 'a new shared text',
    run: (pkg) => {
      cp.addStimulus(pkg, parseStimulus(STIMULUS.replace('"st"', '"st2"')), {
        path: 'pack/stimuli/st2.xml',
      });
      return ['pack/stimuli/st2.xml'];
    },
  },
  {
    name: 'a new test',
    run: (pkg) => {
      cp.addTest(pkg, TEST.replace('"exam"', '"exam2"'), { path: 'pack/tests/exam2.xml' });
      return ['pack/tests/exam2.xml'];
    },
  },
  {
    name: 'a section to its own file (typed resource)',
    run: (pkg) => {
      const res = cp.addTypedResource(pkg, {
        href: 'pack/tests/sec.xml',
        type: 'imsqti_section_xmlv3p0',
        data: SECTION,
        dependencyOf: 'RES-test',
      });
      expect(res.identifier).toBeDefined();
      return ['pack/tests/sec.xml', 'pack/images/a.png'];
    },
  },
  {
    name: 'insert from a file (import an item)',
    run: (pkg) => {
      const r = cp.importFile(pkg, {
        path: 'pack/items/q3.xml',
        bytes: cp.textToBytes(ITEM('q3', '../images/d.png')),
      });
      expect(r.ok).toBe(true);
      return ['pack/items/q3.xml', 'pack/images/d.png'];
    },
  },
  {
    name: 'insert from a file (import a section file)',
    run: (pkg) => {
      const r = cp.importFile(pkg, {
        path: 'pack/tests/sec.xml',
        bytes: cp.textToBytes(SECTION),
        dependencyOf: 'RES-test',
      });
      expect(r.ok).toBe(true);
      return ['pack/tests/sec.xml'];
    },
  },
  {
    name: 'paste into the packing list (a picture as a file of its own)',
    kept: ['pack/images/e.png'],
    run: (pkg) => {
      const r = cp.importFile(pkg, { path: 'pack/images/e.png', bytes: PNG });
      expect(r.ok).toBe(true);
      return [];
    },
  },
  {
    name: 'a document without a resource gets one',
    run: (pkg) => {
      pkg.files.set('pack/items/loose.xml', cp.textToBytes(ITEM('loose', '../images/d.png')));
      expect(cp.ensureResource(pkg, 'pack/items/loose.xml')).toBeDefined();
      return ['pack/items/loose.xml', 'pack/images/d.png'];
    },
  },
  {
    name: 'a picture used by two items (shared media)',
    run: (pkg) => {
      cp.addItem(pkg, parseItem(ITEM('q4', '../images/b.png')), { path: 'pack/items/q4.xml' });
      return ['pack/items/q4.xml', 'pack/images/b.png'];
    },
  },
  {
    name: 'make a shared text of blocks of an item',
    run: (pkg) => {
      const r = cp.makeSharedText(pkg, 'pack/items/q1.xml', {
        path: 'pack/stimuli/made.xml',
        blocks: [0],
        title: 'Made',
      });
      expect(r.ok).toBe(true);
      return ['pack/stimuli/made.xml', 'pack/items/q1.xml'];
    },
  },
  {
    name: 'link an item to a shared text',
    run: (pkg) => {
      const r = cp.linkSharedText(pkg, 'pack/items/q1.xml', 'pack/stimuli/st.xml');
      expect(r.ok).toBe(true);
      return ['pack/items/q1.xml', 'pack/stimuli/st.xml'];
    },
  },
  {
    name: 'rename a document (its identifier, in the files that name it)',
    run: (pkg) => {
      expect(cp.renameDocument(pkg, 'pack/items/q1.xml', 'q9').ok).toBe(true);
      return ['pack/items/q1.xml', 'pack/tests/exam.xml'];
    },
  },
  {
    name: 'rename a picture',
    run: (pkg) => {
      cp.renameFile(pkg, 'pack/images/b.png', 'pack/images/b2.png');
      return ['pack/images/b2.png', 'pack/items/q1.xml'];
    },
  },
  {
    name: 'delete a document',
    run: (pkg) => {
      cp.removeFile(pkg, 'pack/stimuli/st.xml');
      return ['pack/items/q1.xml'];
    },
  },
  {
    name: 'move a file to another resource',
    run: (pkg) => {
      const to = cp.getResources(pkg.manifest.root).find((r) => r.identifier === 'RES-q1');
      expect(to).toBeDefined();
      cp.moveFileToResource(pkg, 'pack/images/a.png', 'RES-q1');
      const moved = cp
        .getResources(pkg.manifest.root)
        .find((r) => r.identifier === 'RES-q1') as cp.ResourceInfo;
      expect(resourceFilePaths(pkg.manifest.root, moved)).toContain('pack/images/a.png');
      return ['pack/images/a.png'];
    },
  },
  {
    name: 'LOM in a file of its own',
    run: (pkg) => {
      cp.setLom(pkg, { resource: 'RES-q1' }, { title: { en: 'T' } });
      const r = cp.addExternalLom(pkg, 'RES-q1', { path: 'pack/lom/q1-nl.xml', language: 'nl' });
      return r.identifier === undefined ? [] : ['pack/lom/q1-nl.xml'];
    },
  },
];

/** The paths the manifest lists, per resource, against the base. */
function listed(pkg: cp.QtiPackage): Set<string> {
  const out = new Set<string>();
  const root = pkg.manifest.root;
  for (const r of cp.getResources(root)) {
    for (const p of resourceFilePaths(root, r)) out.add(p);
    if (r.href !== undefined) {
      const p = resolvePackagePath(`${baseOf(root, r.element)}x`, r.href);
      if (p !== undefined) out.add(p);
    }
  }
  return out;
}

const reopen = (pkg: cp.QtiPackage): cp.QtiPackage =>
  cp.openPackageData(cp.toPackageData(pkg).data).opened?.package as cp.QtiPackage;

for (const b of BASES) {
  describe(`[cp-3.0.1:imscp:manifest/@xml:base | cp-3.0.1:imscp:resources/@xml:base | cp-3.0.1:imscp:resource/@xml:base] xml:base on ${b.name}`, () => {
    for (const place of PLACES) {
      it(`${place.name}: two saves give the same manifest and no file is lost`, () => {
        const pkg = base(b);
        const before = new Set(pkg.files.keys());
        const must = place.run(pkg);
        const first = cp.toPackageData(pkg);
        const files1 = new Map(first.data.files.map((f) => [f.path, f.bytes]));
        const once = cp.bytesToText(files1.get('imsmanifest.xml') as Uint8Array);
        // a second save of the same package, and a save after it was opened again from the first
        const second = cp.toPackageData(pkg);
        expect(
          cp.bytesToText(
            second.data.files.find((f) => f.path === 'imsmanifest.xml')?.bytes as Uint8Array,
          ),
        ).toBe(once);
        const reopened = reopen(pkg);
        const third = cp.toPackageData(reopened);
        expect(
          cp.bytesToText(
            third.data.files.find((f) => f.path === 'imsmanifest.xml')?.bytes as Uint8Array,
          ),
        ).toBe(once);
        // no resource twice for one file as its main file
        const hrefs = cp
          .getResources(reopened.manifest.root)
          .flatMap((r) =>
            r.href === undefined
              ? []
              : [resolvePackagePath(`${baseOf(reopened.manifest.root, r.element)}x`, r.href)],
          );
        expect(new Set(hrefs).size, 'a file is the main file of one resource').toBe(hrefs.length);
        // nothing is lost: what was in the package is in the written files, but what the place removed
        for (const p of before) {
          if (place.name.startsWith('delete') && p === 'pack/stimuli/st.xml') continue;
          if (place.name === 'rename a picture' && p === 'pack/images/b.png') continue;
          expect(files1.has(p), `${p} is still there`).toBe(true);
        }
        // every file of the manifest names a file that is there, every path the place made is listed
        const names = listed(reopened);
        for (const p of names) expect(files1.has(p), `listed ${p} exists`).toBe(true);
        for (const p of must) expect(names.has(p), `${p} is listed`).toBe(true);
        for (const p of place.kept ?? []) expect(files1.has(p), `${p} is kept`).toBe(true);
      });
    }
  });
}

/** The problems the validation layer reports for the package (manifest and documents), as sorted lines. */
function problemsOf(pkg: cp.QtiPackage): string[] {
  const documents = new Map<string, ReturnType<typeof parseDocument>>();
  for (const [path, bytes] of pkg.files)
    if (path.endsWith('.xml')) documents.set(path, parseDocument(cp.bytesToText(bytes)));
  const found = validatePackage({
    entries: [...pkg.files.keys(), 'imsmanifest.xml'],
    manifest: pkg.manifest,
    documents,
  });
  return [...found]
    .flatMap(([path, list]) => list.map((p) => `${path} ${p.ruleId} ${p.messageKey}`))
    .sort();
}

describe('[cp-3.0.1:imscp:manifest/@xml:base | cp-3.0.1:imscp:resources/@xml:base | cp-3.0.1:imscp:resource/@xml:base] the validation layer reads xml:base too', () => {
  const same = problemsOf(base(BASES[0] as Base));
  for (const b of BASES) {
    it(`a package with xml:base on ${b.name} has the problems of the same package without one`, () => {
      expect(problemsOf(base(b))).toEqual(same);
    });
  }
});

describe('[cp-3.0.1:imscp:manifest/@xml:base | cp-3.0.1:imscp:resources/@xml:base | cp-3.0.1:imscp:resource/@xml:base] a file put on the list of the package as a resource of its own (keepFile of the packing list)', () => {
  for (const b of BASES) {
    it(`xml:base on ${b.name}: the resource lists the file it was made for`, () => {
      const pkg = base(b);
      cp.addFile(pkg, 'pack/images/loose.png', PNG);
      cp.addResource(pkg.manifest.root, {
        identifier: 'KEEP',
        type: 'webcontent',
        files: ['pack/images/loose.png'],
      });
      const made = cp
        .getResources(pkg.manifest.root)
        .find((r) => r.identifier === 'KEEP') as cp.ResourceInfo;
      expect(resourceFilePaths(pkg.manifest.root, made)).toEqual(['pack/images/loose.png']);
    });
  }
});
