import { execFile, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { describe, expect } from 'vitest';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import {
  cp,
  parseDocument,
  serializeXml,
  validation,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { EXAMPLES_DIR, REPO_ROOT } from './paths';
import { skipWithoutSpec, validateQtiAll } from './index';
import { specTest } from './spec-test';

// The save of a test in a package (the editor: `createPackageData(cp.toPackageData(opened).data.files)`): the
// manifest follows the test (ADR 0015), so a test saved unchanged must give a valid manifest, whose dependencies
// match what the documents refer to, and nothing of the manifest is lost (resources, files, metadata).
// Every official package with a test goes through it.

const slash = (p: string): string => p.split('\\').join('/');
const TEST_TYPE = 'imsqti_test_xmlv3p0';
const QTI_TYPES = new Set([
  'imsqti_item_xmlv3p0',
  'imsqti_stimulus_xmlv3p0',
  'imsqti_test_xmlv3p0',
  'imsqti_section_xmlv3p0',
  'imsqti_fragment_xmlv3p0',
]);

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? listFiles(join(dir, d.name)) : [join(dir, d.name)],
  );
}

/** Directories below the examples with an `imsmanifest.xml`: the official content packages. */
function packageDirs(): string[] {
  return listFiles(EXAMPLES_DIR)
    .filter((f) => f.endsWith('/imsmanifest.xml'))
    .map(dirname)
    .sort();
}

function readDir(dir: string): Map<string, Uint8Array> {
  const files = listFiles(dir).filter((f) => {
    const name = slash(relative(dir, f));
    // Not part of the package (ADR 0025): Finder junk, README files and the root-level zip.
    return (
      !name.endsWith('.DS_Store') &&
      !/(^|\/)readme(\.[a-z]+)?$/i.test(name) &&
      !(name.endsWith('.zip') && !name.includes('/'))
    );
  });
  return new Map(files.map((f) => [slash(relative(dir, f)), new Uint8Array(readFileSync(f))]));
}

interface Saved {
  readonly name: string;
  readonly before: string;
  readonly after: string;
  readonly problems: string[];
}

const text = (b: Uint8Array | undefined): string => (b ? new TextDecoder().decode(b) : '');
const xmlOf = (doc: ReturnType<typeof parseDocument>, el: XmlElement): string =>
  serializeXml({ ...doc, root: el }, { declaration: false });
const childrenNamed = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);

/**
 * The save of a package as the editor does it (`toPackageData`, which finalises the manifest). With `document`, that
 * item or shared text was written again first, as the editor writes it after an edit: read and serialised, so the
 * bytes are the editor's and the document's content is unchanged.
 */
function save(dir: string, document?: string): Saved {
  const name =
    slash(relative(EXAMPLES_DIR, dir)) + (document === undefined ? '' : ` :: ${document}`);
  const problems: string[] = [];
  const read = cp.openPackageData({
    files: [...readDir(dir)].map(([path, bytes]) => ({ path, bytes })),
  });
  const pkg = read.opened?.package;
  if (!pkg) return { name, before: '', after: '', problems: ['the package does not open'] };
  if (document !== undefined) {
    const bytes = pkg.files.get(document);
    if (!bytes)
      return { name, before: '', after: '', problems: [`${document} is not in the package`] };
    pkg.files.set(document, cp.textToBytes(serializeXml(parseDocument(text(bytes)))));
  }
  // The manifest as it stands after reading (an old version is upgraded on reading), before the save.
  const before = text(
    cp.toPackageData(pkg, { finalize: false }).data.files.find((f) => f.path === cp.MANIFEST_PATH)
      ?.bytes,
  );
  const out = cp.toPackageData(pkg);
  const after = text(out.data.files.find((f) => f.path === cp.MANIFEST_PATH)?.bytes);
  const docBefore = parseDocument(before);
  const docAfter = parseDocument(after);
  const rb = new Map(cp.getResources(docBefore.root).map((r) => [r.identifier, r]));
  const ra = new Map(cp.getResources(docAfter.root).map((r) => [r.identifier, r]));

  // 1. Nothing is lost. What a resource needs is its own files and those of what it depends on (transitively): that
  // set must stay reachable, wherever the save moved a file to (a shared webcontent resource is fine). A resource that
  // goes must have no metadata and no file that is listed nowhere any more.
  const closure = (
    all: Map<string, typeof rb extends Map<string, infer R> ? R : never>,
    id: string,
  ): Set<string> => {
    const files = new Set<string>();
    const seen = new Set<string>();
    const walk = (x: string): void => {
      const r = all.get(x);
      if (!r || seen.has(x)) return;
      seen.add(x);
      for (const f of r.files) files.add(f);
      for (const d of r.dependencies) walk(d);
    };
    walk(id);
    return files;
  };
  const listedAfter = new Set([...ra.values()].flatMap((r) => r.files));
  for (const [id, b] of rb) {
    const a = ra.get(id);
    const hasMetadata = childrenNamed(b.element, 'metadata').length > 0;
    if (!a) {
      if (hasMetadata) problems.push(`resource ${id} with metadata is gone`);
      for (const f of b.files)
        if (!listedAfter.has(f))
          problems.push(`resource ${id} is gone and file ${f} is listed nowhere`);
      continue;
    }
    if (a.type !== b.type || a.href !== b.href)
      problems.push(`resource ${id}: type or href changed`);
    const reach = closure(ra, id);
    for (const f of closure(rb, id))
      if (!reach.has(f)) problems.push(`resource ${id}: file ${f} is no longer reachable`);
    const mb = childrenNamed(b.element, 'metadata').map((m) => xmlOf(docBefore, m));
    const ma = childrenNamed(a.element, 'metadata').map((m) => xmlOf(docAfter, m));
    if (mb.join() !== ma.join()) problems.push(`resource ${id}: metadata changed`);
  }
  for (const part of ['metadata', 'organizations']) {
    const b = childrenNamed(docBefore.root, part)
      .map((m) => xmlOf(docBefore, m))
      .join();
    const a = childrenNamed(docAfter.root, part)
      .map((m) => xmlOf(docAfter, m))
      .join();
    if (a !== b) problems.push(`manifest ${part} changed`);
  }

  // 2. The dependencies match what the documents refer to: every referenced document that is a resource is
  // a dependency, and none appears that neither was there before nor is referenced.
  const byHref = new Map(
    [...ra.values()].flatMap((r) =>
      r.href === undefined ? [] : [[cp.resolvePackagePath('x', r.href) ?? r.href, r] as const],
    ),
  );
  for (const r of ra.values()) {
    if (!QTI_TYPES.has(cp.canonicalResourceType(r.type)) || r.href === undefined) continue;
    const path = cp.resolvePackagePath('x', r.href) ?? r.href;
    const bytes = pkg.files.get(path);
    if (!bytes) continue;
    const wanted = new Set<string>();
    for (const d of cp.documentReferences(parseDocument(text(bytes)), path).documents) {
      const target = byHref.get(d);
      if (target && target !== r) wanted.add(target.identifier);
    }
    for (const w of wanted)
      if (!r.dependencies.includes(w))
        problems.push(`resource ${r.identifier}: no dependency on ${w}`);
    const known = new Set(rb.get(r.identifier)?.dependencies ?? []);
    for (const d of r.dependencies)
      if (
        !wanted.has(d) &&
        !known.has(d) &&
        ra.get(d) &&
        QTI_TYPES.has(cp.canonicalResourceType(ra.get(d)?.type ?? ''))
      )
        problems.push(`resource ${r.identifier}: dependency ${d} that nothing refers to`);
  }
  const hadTest = [...rb.values()].some((r) => cp.canonicalResourceType(r.type) === TEST_TYPE);
  if (hadTest && ![...ra.values()].some((r) => cp.canonicalResourceType(r.type) === TEST_TYPE))
    problems.push('the package has no test resource after saving');
  return { name, before, after, problems };
}

/**
 * What the save of a package loses today (`finalizePackage` in `toPackageData`), pinned as it is, so that a fix shows
 * up as a stale entry. The same finalisation runs when a test, an item (with a picture added) or a shared text is
 * saved into a package, so the losses are those of every save; writing one item or stimulus again adds none of its own
 * (checked for every item and shared text of every official package). Each cause is a finding for model-pakket, not an
 * accepted behaviour; the entries per package are what the save drops:
 * - `srcset`: `source/@srcset` (the HTML picture element in an item) is not read as a media reference, so the file that
 *   only a `srcset` names loses its dependency and, with no `src` that names it, its resource; the file stays in the
 *   package, listed nowhere.
 * - `module`: a portable custom interaction names its module (`module="tap"`); the module files are reached through
 *   the module resolution (`qti-interaction-modules`), which is not followed, so the dependencies on the module
 *   resources and the resources themselves go.
 * - `unused`: files that a resource lists and that no `src` of its document names (the author listed them) are taken
 *   off the resource and listed nowhere.
 * - `href`: a dependency whose `identifierref` names a resource that the test reaches by another `href` (the official
 *   example is inconsistent) is dropped, with a warning.
 */
type Cause = 'srcset' | 'module' | 'unused' | 'unused+srcset' | 'href';
const KNOWN: Readonly<
  Record<string, { readonly cause: Cause; readonly problems: readonly string[] }>
> = {
  'qti-examples/QTI3_BPIG_Examples': {
    cause: 'srcset',
    problems: [
      'resource example-graphic-assoc-1alt: file items/images/ukair.svg is no longer reachable',
      'resource drawing-interaction-1: file items/images/anglePQR.svg is no longer reachable',
      'resource anglePQR is gone and file items/images/anglePQR.svg is listed nowhere',
    ],
  },
  'qti-examples/qtiv3-examples/packaging/feedbackTest': {
    cause: 'href',
    problems: [
      'resource SPECTATUS-GENERATED-TEST: file id-5e216df10030/Example03-feedbackBlock-solution.xml is no longer reachable',
    ],
  },
  'qti-examples/qtiv3-examples/packaging/items': {
    cause: 'unused+srcset',
    problems: [
      'resource data-attributes: file images/redCircle.png is no longer reachable',
      'resource data-attributes: file images/greenTriangle.png is no longer reachable',
      'resource data-attributes: file images/blueStar.png is no longer reachable',
      'resource nestedObject: file images/postcard.svg is no longer reachable',
      'resource nestedObject: file images/postcard.webp is no longer reachable',
    ],
  },
  'qti-examples/qtiv3-examples/packaging/pci-simple/src': {
    cause: 'module',
    problems: [
      'resource measuringPh: file modules/tap.js is no longer reachable',
      'resource measuringPh: file modules/module_resolution.js is no longer reachable',
      'resource pci_module_tap is gone and file modules/tap.js is listed nowhere',
      'resource pci_module_resolution is gone and file modules/module_resolution.js is listed nowhere',
    ],
  },
  'qti-examples/qtiv3-examples/packaging/pci/src': {
    cause: 'module',
    problems: [
      'resource measuringPh: file modules/tap.js is no longer reachable',
      'resource measuringPh: file modules/module_resolution.js is no longer reachable',
      'resource pci_module_resolution is gone and file modules/module_resolution.js is listed nowhere',
      'resource pci_module_tap is gone and file modules/tap.js is listed nowhere',
    ],
  },
  'qti-examples/qtiv3-examples/packaging/sharedStimulus': {
    cause: 'unused',
    problems: [
      'resource Stimulus1: file passages/images/exemplarSection01_croc.png is no longer reachable',
      'resource Stimulus1: file passages/images/exemplarSection01_flamingos.png is no longer reachable',
      'resource Item1: file passages/images/exemplarSection01_croc.png is no longer reachable',
      'resource Item1: file passages/images/exemplarSection01_flamingos.png is no longer reachable',
      'resource Item2: file passages/images/exemplarSection01_croc.png is no longer reachable',
      'resource Item2: file passages/images/exemplarSection01_flamingos.png is no longer reachable',
      'resource Item3: file passages/images/exemplarSection01_croc.png is no longer reachable',
      'resource Item3: file passages/images/exemplarSection01_flamingos.png is no longer reachable',
    ],
  },
};

describe.skipIf(skipWithoutSpec('xsd') || skipWithoutSpec('examples'))(
  'the save of a test in an official package',
  () => {
    const dirs = packageDirs();
    // Every package as a whole, and every item and shared text of it written again.
    const saved = dirs.flatMap((dir) => {
      const read = cp.openPackageData({
        files: [...readDir(dir)].map(([path, bytes]) => ({ path, bytes })),
      });
      const docs = read.opened
        ? cp
            .getResources(read.opened.package.manifest.root)
            .filter((r) =>
              ['imsqti_item_xmlv3p0', 'imsqti_stimulus_xmlv3p0'].includes(
                cp.canonicalResourceType(r.type),
              ),
            )
            .flatMap((r) =>
              r.href === undefined ? [] : [cp.resolvePackagePath('x', r.href) ?? r.href],
            )
            .filter((path) => read.opened?.package.files.has(path))
        : [];
      const whole = save(dir);
      // A write of one document only counts for what the whole-package save did not already lose.
      return [
        whole,
        ...docs.map((d) => {
          const one = save(dir, d);
          return { ...one, problems: one.problems.filter((x) => !whole.problems.includes(x)) };
        }),
      ];
    });

    specTest(
      ['impl§6', 'info§2.12'],
      'there are official packages, items and shared texts to check',
      () => {
        expect(dirs.length).toBeGreaterThanOrEqual(10);
        expect(saved.length).toBeGreaterThan(dirs.length);
      },
    );

    specTest(
      ['impl§6', 'info§2.12'],
      'a test saved unchanged keeps every resource, file, dependency and metadata of the manifest, and every reference is a dependency (except the pinned losses)',
      () => {
        const found = Object.fromEntries(
          saved.filter((s) => s.problems.length > 0).map((s) => [s.name, s.problems]),
        );
        if (process.env['DUMP_PACKAGE_SAVE'])
          writeFileSync(process.env['DUMP_PACKAGE_SAVE'], JSON.stringify(found, null, 1));
        expect(found).toEqual(
          Object.fromEntries(Object.entries(KNOWN).map(([k, v]) => [k, v.problems])),
        );
      },
    );

    specTest(
      ['impl§6', 'info§2.12'],
      'the manifest after saving is valid against its XSD (libxml2)',
      async () => {
        const results = await validateQtiAll(saved.map((s) => s.after));
        const was = await validateQtiAll(saved.map((s) => s.before));
        // A manifest of an official package that was invalid already is not the save's doing.
        expect(
          results.flatMap((r, i) =>
            r.valid || !was[i]?.valid
              ? []
              : [`${saved[i]?.name ?? '?'}: ${r.errors[0]?.message.trim() ?? ''}`],
          ),
        ).toEqual([]);
        expect(results.filter((r) => r.valid).length).toBeGreaterThanOrEqual(3);
      },
      300_000,
    );

    const hasJava = spawnSync('java', ['-version']).error === undefined;
    (hasJava ? specTest : specTest.skip)(
      ['impl§6', 'info§2.12'],
      'the manifest after saving is valid against its XSD (Xerces, which also checks ID/IDREF)',
      async () => {
        const run = async (pick: (s: Saved) => string): Promise<Map<number, boolean>> => {
          const dir = mkdtempSync(join(tmpdir(), 'qti-package-save-'));
          try {
            mkdirSync(dir, { recursive: true });
            for (const [i, s] of saved.entries())
              writeFileSync(join(dir, `${String(i)}.xml`), pick(s));
            const out = await new Promise<string>((done) => {
              execFile(
                'node',
                [join(REPO_ROOT, 'spec/tools/validate-xerces.mjs'), '--json', dir],
                { maxBuffer: 64 * 1024 * 1024 },
                (_e, stdout) => {
                  done(stdout);
                },
              );
            });
            const rs = JSON.parse(out) as Array<{ file: string; valid: boolean | null }>;
            expect(rs).toHaveLength(saved.length);
            return new Map(
              rs.map((r) => [Number(/(\d+)\.xml$/.exec(r.file)?.[1]), r.valid === true]),
            );
          } finally {
            rmSync(dir, { recursive: true, force: true });
          }
        };
        const after = await run((s) => s.after);
        const before = await run((s) => s.before);
        expect(saved.flatMap((s, i) => (after.get(i) || !before.get(i) ? [] : [s.name]))).toEqual(
          [],
        );
        expect([...after.values()].filter(Boolean).length).toBeGreaterThanOrEqual(3);
      },
      300_000,
    );
  },
);

// ---- Export for delivery ---------------------------------------------------------------------------------------------
// The route of `exportDelivery` (controller): the package as it would be written (`toPackageData`, manifest completed)
// goes through the validation layer; an error blocks, else it is written as a zip. So: what is written is the save of
// above (the pinned losses are the same), and on top of that the gate must not hold back a package that was fine, the
// zip must hold every file unchanged, and writing the written package again must change nothing.

const QTI_ROOTS = /^qti-assessment-(item|test|stimulus|section)$/;

/** The errors of the validation layer for a package, as the gate sees them (`attentionOf`): `path|rule` keys. */
function gateErrors(pkg: cp.QtiPackage): Set<string> {
  const documents = new Map<string, XmlDocument>();
  for (const [path, bytes] of pkg.files) {
    if (!path.endsWith('.xml')) continue;
    try {
      const doc = parseDocument(cp.bytesToText(bytes));
      if (QTI_ROOTS.test(doc.root.name)) documents.set(path, doc);
    } catch {
      // not XML: the validation layer does not judge it
    }
  }
  const found = validation.validatePackage({
    entries: [cp.MANIFEST_PATH, ...pkg.files.keys()],
    manifest: pkg.manifest,
    documents,
    texts: cp.resolutionTexts(pkg.files, documents),
  });
  return new Set(
    [...found].flatMap(([path, problems]) =>
      problems.filter((p) => p.severity === 'error').map((p) => `${path}|${p.ruleId}`),
    ),
  );
}

/**
 * The write of a QTI document normalises it (the order of its attributes), so a document is the same when its elements,
 * attributes (in any order) and texts are; every other file is the same when its bytes are.
 */
function sameContent(path: string, a: Uint8Array, b: Uint8Array): boolean {
  if (!path.endsWith('.xml')) return text(a) === text(b);
  const shape = (n: XmlElement | { kind: string; value?: string }): unknown => {
    if (n.kind !== 'element') return (n as { value?: string }).value ?? '';
    const el = n as XmlElement;
    return [
      el.ns,
      el.name,
      // A 3.0.0 document is upgraded to 3.0.1 on reading: its schema location names the 3.0.1 schema.
      Object.entries(el.attributes)
        .map(([k, v]): [string, string] => [
          k,
          (v ?? '').replace('imsqti_asiv3p0_v1p0', 'imsqti_asiv3p0p1_v1p0'),
        ])
        .sort((x, y) => (x[0] < y[0] ? -1 : 1)),
      el.children.map(shape),
    ];
  };
  try {
    return (
      JSON.stringify(shape(parseDocument(cp.bytesToText(a)).root)) ===
      JSON.stringify(shape(parseDocument(cp.bytesToText(b)).root))
    );
  } catch {
    return text(a) === text(b);
  }
}

interface Exported {
  readonly name: string;
  readonly manifest: string;
  readonly problems: string[];
}

function exportOf(dir: string): Exported {
  const name = slash(relative(EXAMPLES_DIR, dir));
  const problems: string[] = [];
  const files = [...readDir(dir)].map(([path, bytes]) => ({ path, bytes }));
  const opened = cp.openPackageData({ files }).opened?.package;
  if (!opened) return { name, manifest: '', problems: ['the package does not open'] };
  const errorsBefore = gateErrors(opened);
  const written = createPackageData(cp.toPackageData(opened).data.files);
  const zipped = unzipPackage(zipPackage(written));
  const byPath = new Map(zipped.files.map((f) => [f.path, f.bytes]));
  // The zip holds every file of the written package, byte for byte.
  for (const f of written.files) {
    const back = byPath.get(f.path);
    if (!back || text(back) !== text(f.bytes))
      problems.push(`${f.path} is not the same in the zip`);
  }
  if (byPath.size !== written.files.length)
    problems.push('the zip has other files than were written');
  // No file of the package is lost, and none is changed: what the model read is what the zip holds (the manifest apart).
  for (const [path, bytes] of opened.files) {
    const back = byPath.get(path);
    if (!back) problems.push(`${path} is not in the export`);
    else if (!sameContent(path, bytes, back)) problems.push(`${path} changed in the export`);
  }
  // The gate: no error that the package did not already have.
  const reopened = cp.openPackageData(zipped).opened?.package;
  if (!reopened) return { name, manifest: '', problems: [...problems, 'the export does not open'] };
  for (const e of gateErrors(reopened))
    if (!errorsBefore.has(e))
      problems.push(`the gate would block on ${e}, which the package did not have`);
  // Writing it again changes nothing.
  const manifest = text(byPath.get(cp.MANIFEST_PATH));
  const again = text(
    cp.toPackageData(reopened).data.files.find((f) => f.path === cp.MANIFEST_PATH)?.bytes,
  );
  if (again !== manifest) problems.push('writing the exported package again changes the manifest');
  return { name, manifest, problems };
}

/**
 * The gate of Export for delivery blocks these official packages on PKG-01 (a file that no resource lists) after the
 * manifest was completed, although the package as it came had no such error: the losses of `KNOWN` above (the file a
 * dropped resource listed, or a file taken off a resource) leave a file in the package that the manifest no longer
 * names. So an author could not export these packages for delivery. Same causes, same fix.
 */
const EXPORT_KNOWN: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  [
    'qti-examples/QTI3_BPIG_Examples', // srcset
    'qti-examples/qtiv3-examples/packaging/items', // srcset, unused
    'qti-examples/qtiv3-examples/packaging/pci-simple/src', // module
    'qti-examples/qtiv3-examples/packaging/sharedStimulus', // unused
  ].map((k) => [
    k,
    ['the gate would block on imsmanifest.xml|PKG-01, which the package did not have'],
  ]),
);

describe.skipIf(skipWithoutSpec('xsd') || skipWithoutSpec('examples'))(
  'Export for delivery of an official package',
  () => {
    const exported = packageDirs().map(exportOf);

    specTest(
      ['impl§6', 'info§2.12'],
      'the zip holds every file of the package, the gate adds no error and a second export changes nothing (except the pinned findings)',
      () => {
        const found = Object.fromEntries(
          exported.filter((e) => e.problems.length > 0).map((e) => [e.name, e.problems]),
        );
        if (process.env['DUMP_PACKAGE_SAVE'])
          writeFileSync(
            `${process.env['DUMP_PACKAGE_SAVE']}.export`,
            JSON.stringify(found, null, 1),
          );
        expect(found).toEqual(EXPORT_KNOWN);
      },
    );

    specTest(
      ['impl§6', 'info§2.12'],
      'the manifest in the exported zip is valid against its XSD (libxml2)',
      async () => {
        const results = await validateQtiAll(exported.map((e) => e.manifest));
        const originals = await validateQtiAll(
          exported.map((e) => text(readDir(join(EXAMPLES_DIR, e.name)).get(cp.MANIFEST_PATH))),
        );
        expect(
          results.flatMap((r, i) =>
            r.valid || !originals[i]?.valid
              ? []
              : [`${exported[i]?.name ?? '?'}: ${r.errors[0]?.message.trim() ?? ''}`],
          ),
        ).toEqual([]);
      },
      300_000,
    );
  },
);
