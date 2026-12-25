/**
 * A QTI package as a map of files (`Map<path, bytes>`): reading and writing without a zip library
 * and without knowing where the bytes come from, so that `packages/platform` can hand over what
 * it unzipped and zip what comes back. Paths use `/`, are relative to the package root and case
 * sensitive. Beyond reading and writing there are builders for what the editor produces: items,
 * stimuli, tests and media with resources, dependencies and generated metadata.
 */
import { QtiParseError } from '../errors';
import { asiVersionOf, serializeItem, serializeStimulus } from '../item';
import { QTI_ASI_NAMESPACE, XINCLUDE_NAMESPACE } from '../namespaces';
import type { ItemDocument, StimulusDocument } from '../model';
import { descendants } from '../model';
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { serializeXml } from '../xml/serialize';
import {
  addResource,
  canonicalResourceType,
  createManifest,
  getResources,
  parseManifest,
  writeManifest,
  type ForeignFileMetadataPolicy,
  type ManifestDocument,
  type NewManifest,
  type PackageMessage,
  type ResourceInfo,
} from './manifest';
import { resolveModulePath, type ModulePath } from './module-path';
import { baseOf, hrefIn, relativeReference } from './manifest';
import { isAbsoluteReference } from './xml-base';

export { baseOf, relativeReference };
import {
  LOM_NAMESPACE,
  MANIFEST_PATH,
  QTI_METADATA_NAMESPACE,
  RESOURCE_TYPE_ALIASES,
} from './namespaces';
import {
  checkQtiMetadata,
  deriveQtiMetadata,
  minimalLom,
  qtiMetadataElement,
  readQtiMetadata,
  type ManualMetadata,
} from './qti-metadata';

export type PackageFiles = ReadonlyMap<string, Uint8Array>;
/** What `readPackage` takes: a map, or a list of entries (a list can hold the same path twice). */
export type PackageEntries = Iterable<readonly [string, Uint8Array]>;

/** An opened package: the manifest and every other file. */
export interface QtiPackage {
  manifest: ManifestDocument;
  /** All files except the manifest, by normalised path. */
  files: Map<string, Uint8Array>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');
export const textToBytes = (s: string): Uint8Array => encoder.encode(s);

/**
 * The encoding a file is in, as a label `TextDecoder` knows (XML 1.0 appendix F): a byte order mark,
 * else the first bytes of a declaration in UTF-16 (`<\0?\0` or `\0<\0?`), else the `encoding` of the
 * XML declaration, else UTF-8. A declaration of UTF-16 on bytes that are plainly ASCII-compatible
 * is not believed (the bytes are UTF-8 then), and a label the runtime does not know is read as UTF-8.
 */
export function textEncodingOf(b: Uint8Array): string {
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return 'utf-8';
  if (b[0] === 0xff && b[1] === 0xfe) return 'utf-16le';
  if (b[0] === 0xfe && b[1] === 0xff) return 'utf-16be';
  if (b[0] === 0x3c && b[1] === 0x00 && b[2] === 0x3f && b[3] === 0x00) return 'utf-16le';
  if (b[0] === 0x00 && b[1] === 0x3c && b[2] === 0x00 && b[3] === 0x3f) return 'utf-16be';
  let head = '';
  for (let i = 0; i < Math.min(b.length, 200); i++) head += String.fromCharCode(b[i] as number);
  const label = /^<\?xml[^>]*?\sencoding\s*=\s*["']([A-Za-z0-9._:-]+)["']/.exec(head)?.[1];
  if (label === undefined) return 'utf-8';
  const lower = label.toLowerCase();
  if (lower === 'utf-8' || lower === 'utf8' || lower.startsWith('utf-16')) return 'utf-8';
  try {
    return new TextDecoder(lower).encoding;
  } catch {
    return 'utf-8';
  }
}

/** The text of a file in the encoding {@link textEncodingOf} finds; a byte order mark is dropped. */
export const bytesToText = (b: Uint8Array): string => {
  const encoding = textEncodingOf(b);
  const text = encoding === 'utf-8' ? decoder.decode(b) : new TextDecoder(encoding).decode(b);
  return text.replace(/^\uFEFF/, '');
};

/** The label for a message: what the file said, or what the bytes showed. */
function encodingName(b: Uint8Array): string {
  const e = textEncodingOf(b);
  return e === 'utf-16le' || e === 'utf-16be' ? 'UTF-16' : e.toUpperCase();
}

/** A file that is not UTF-8, as bytes in UTF-8 with the declaration (if any) saying so. */
function toUtf8Xml(b: Uint8Array): Uint8Array {
  const text = bytesToText(b).replace(
    /^(<\?xml[^>]*?\sencoding\s*=\s*)(["'])[^"']*\2/,
    '$1"UTF-8"',
  );
  return textToBytes(text);
}

const warn = (code: string, params: Record<string, string | number> = {}): PackageMessage => ({
  code,
  params,
  severity: 'warning',
});
const info = (code: string, params: Record<string, string | number> = {}): PackageMessage => ({
  code,
  params,
  severity: 'info',
});
const error = (code: string, params: Record<string, string | number> = {}): PackageMessage => ({
  code,
  params,
  severity: 'error',
});

/**
 * Normalises a package path: `\` becomes `/`, a leading `./` and empty segments go. Returns
 * `undefined` for a path that is absolute or leaves the package (`..`, a drive letter, a NUL
 * character): PKG-05, zip-slip.
 */
export function normalisePackagePath(path: string): string | undefined {
  if (path.includes('\0')) return undefined;
  const p = path.replace(/\\/g, '/');
  if (p.startsWith('/') || /^[A-Za-z]:/.test(p)) return undefined;
  const parts = p.split('/').filter((s) => s !== '' && s !== '.');
  if (parts.includes('..')) return undefined;
  return parts.join('/');
}

/** Resolves `href` against the directory of `from` (both package paths). `undefined` when it leaves the package or is a URL. */
export function resolvePackagePath(from: string, href: string): string | undefined {
  // an absolute `xml:base` makes every reference a reference to somewhere else
  if (isAbsoluteReference(from)) return undefined;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(href) || href.startsWith('#') || href.startsWith('//'))
    return undefined;
  const clean = href.split(/[?#]/)[0] ?? '';
  const dir = from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : '';
  const out: string[] = [];
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    // a stray `%`: take the text as it is
  }
  for (const seg of `${dir}${decoded}`.replace(/\\/g, '/').split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (out.length === 0) return undefined;
      out.pop();
    } else out.push(seg);
  }
  return out.join('/');
}

/** The package path of the `href` of a resource (against its `xml:base`), `undefined` without an `href` or one that leaves the package. */
export function resourceHrefPath(manifest: XmlElement, r: ResourceInfo): string | undefined {
  return r.href === undefined
    ? undefined
    : resolvePackagePath(`${baseOf(manifest, r.element)}x`, r.href);
}

/** Package paths of the files a resource lists (with `xml:base` applied). */
export function resourceFilePaths(manifest: XmlElement, r: ResourceInfo): string[] {
  const base = baseOf(manifest, r.element);
  return r.files.flatMap((f) => {
    const p = resolvePackagePath(`${base}x`, f);
    return p === undefined ? [] : [p];
  });
}

/**
 * Opens a package. Problems that leave it readable are messages, not errors that stop reading
 * (spec brief §7): a missing file, an unreferenced file, a dependency that names no resource, nested
 * manifests, a non-empty `organizations` (PKG-01, PKG-03, PKG-05). Unsafe paths are skipped.
 */
/**
 * The folder (with a trailing slash) that holds the only manifest when the root has none, else
 * `undefined`: a package that was zipped together with its folder.
 */
export function wrapperFolder(paths: readonly string[]): string | undefined {
  if (paths.includes(MANIFEST_PATH)) return undefined;
  const manifests = paths.filter((p) => p.endsWith(`/${MANIFEST_PATH}`));
  const only = manifests.length === 1 ? manifests[0] : undefined;
  return only === undefined ? undefined : only.slice(0, only.length - MANIFEST_PATH.length);
}

/**
 * A path with the packing list named properly: `IMSManifest.XML` (a package made on Windows or macOS) is
 * `imsmanifest.xml`, the same rename `readPackage` makes (impl§6.1).
 */
export function manifestCasedPath(path: string): string {
  const slash = path.lastIndexOf('/') + 1;
  const leaf = path.slice(slash);
  return leaf !== MANIFEST_PATH && leaf.toLowerCase() === MANIFEST_PATH
    ? `${path.slice(0, slash)}${MANIFEST_PATH}`
    : path;
}

/**
 * The files as `readPackage` sees them at the top: safe paths only, the packing list named properly and a
 * folder that holds everything taken off. For a reader that must find the packing list at the root first
 * (the import of a QTI 2.x package).
 */
export function entriesAtRoot<T extends { readonly path: string }>(files: readonly T[]): T[] {
  const named = files.flatMap((f) => {
    const path = normalisePackagePath(f.path);
    return path === undefined ? [] : [{ f, path: manifestCasedPath(path) }];
  });
  const prefix = wrapperFolder(named.map((n) => n.path));
  return named.map(({ f, path }) => ({
    ...f,
    path: prefix !== undefined && path.startsWith(prefix) ? path.slice(prefix.length) : path,
  }));
}

/** The same names as `isSaveLeftover` of the platform; `save-leftover.test.ts` in conformance keeps them equal. */
const SAVE_LEFTOVER = /^\.qti-editor-(journal\.json|old-\d+)$/;

export function readPackage(input: PackageEntries): {
  package: QtiPackage | undefined;
  messages: PackageMessage[];
} {
  const messages: PackageMessage[] = [];
  const files = new Map<string, Uint8Array>();
  let manifestBytes: Uint8Array | undefined;
  const seenLower = new Map<string, string>();
  const entries: Array<[string, Uint8Array]> = [];
  for (const [raw, bytes] of input) {
    const path = normalisePackagePath(raw);
    if (path === undefined) {
      messages.push(error('cp.unsafe-path', { path: raw }));
      continue;
    }
    // the backups and the journal of a save to a folder (platform `core/save-leftover.ts`) are no part of a package
    if (SAVE_LEFTOVER.test(path)) continue;
    // `IMSManifest.XML` is the manifest on Windows and macOS (case-insensitive file systems), and a
    // package made there may carry it that way: read it under its proper name, and say so.
    const slash = path.lastIndexOf('/') + 1;
    const leaf = path.slice(slash);
    if (leaf !== MANIFEST_PATH && leaf.toLowerCase() === MANIFEST_PATH) {
      messages.push(warn('cp.manifest-name-case', { path }));
      entries.push([`${path.slice(0, slash)}${MANIFEST_PATH}`, bytes]);
      continue;
    }
    entries.push([path, bytes]);
  }
  for (const [path, bytes] of entries)
    if (isXmlPath(path) && textEncodingOf(bytes) !== 'utf-8')
      messages.push(warn('cp.encoding-converted', { path, encoding: encodingName(bytes) }));
  // A zip made with "compress folder" has everything in one folder: that folder is not part of the
  // package (impl§6: `imsmanifest.xml` is at the root).
  const prefix = wrapperFolder(entries.map(([p]) => p));
  if (prefix !== undefined)
    messages.push(info('cp.wrapper-folder', { folder: prefix.slice(0, -1) }));
  for (const [whole, bytes] of entries) {
    const path =
      prefix !== undefined && whole.startsWith(prefix) ? whole.slice(prefix.length) : whole;
    if (path === MANIFEST_PATH) {
      if (manifestBytes) messages.push(warn('cp.duplicate-path', { path }));
      manifestBytes = bytes;
      continue;
    }
    if (path.endsWith(`/${MANIFEST_PATH}`)) messages.push(warn('cp.nested-manifest', { path }));
    if (files.has(path)) messages.push(warn('cp.duplicate-path', { path }));
    const lower = path.toLowerCase();
    const clash = seenLower.get(lower);
    if (clash !== undefined && clash !== path)
      messages.push(warn('cp.case-conflict', { path, other: clash }));
    seenLower.set(lower, path);
    files.set(path, bytes);
  }
  if (!manifestBytes) {
    messages.push(error('cp.no-manifest', { path: MANIFEST_PATH }));
    return { package: undefined, messages };
  }
  let manifest: ManifestDocument;
  try {
    manifest = parseManifest(bytesToText(manifestBytes));
  } catch (e) {
    if (e instanceof QtiParseError) {
      messages.push(
        error(e.code, { ...e.params, ...(e.line === undefined ? {} : { line: e.line }) }),
      );
      return { package: undefined, messages };
    }
    throw e;
  }
  const pkg: QtiPackage = { manifest, files };
  messages.push(...checkPackage(pkg));
  return { package: pkg, messages };
}

/** Consistency of manifest and files (PKG-01, PKG-02, PKG-03). */
export function checkPackage(pkg: QtiPackage): PackageMessage[] {
  const out: PackageMessage[] = [];
  const root = pkg.manifest.root;
  if (pkg.manifest.prologue.some((p) => p.kind === 'doctype')) out.push(warn('cp.doctype-present'));
  const orgs = root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'organizations',
  );
  if (orgs?.children.some((c) => c.kind === 'element'))
    out.push(warn('cp.organizations-not-empty'));
  const resources = getResources(root);
  const ids = new Set<string>();
  const referenced = new Set<string>();
  for (const r of resources) {
    if (ids.has(r.identifier))
      out.push(error('cp.duplicate-resource-identifier', { resource: r.identifier }));
    ids.add(r.identifier);
    if (Object.hasOwn(RESOURCE_TYPE_ALIASES, r.type)) {
      out.push({
        code: 'cp.resource-type-alias',
        params: { resource: r.identifier, type: r.type, xsd: canonicalResourceType(r.type) },
        severity: 'info',
      });
    }
    for (const p of resourceFilePaths(root, r)) {
      referenced.add(p);
      if (!pkg.files.has(p)) out.push(warn('cp.file-missing', { resource: r.identifier, path: p }));
    }
    if (r.files.length === 0)
      out.push(warn('cp.resource-without-files', { resource: r.identifier }));
  }
  for (const r of resources) {
    for (const d of r.dependencies)
      if (!ids.has(d))
        out.push(error('cp.dependency-unknown', { resource: r.identifier, identifierref: d }));
    if (r.variants.length > 0)
      out.push(warn('cp.variant-present', { resource: r.identifier, count: r.variants.length }));
  }
  for (const path of pkg.files.keys())
    if (!referenced.has(path)) out.push(warn('cp.file-unreferenced', { path }));
  return out;
}

/** A document that names the ASI 3.0.0 schema is written with the 3.0.1 schema (ADR 0006; same namespace). */
function upgradeAsiLocation(bytes: Uint8Array): Uint8Array | undefined {
  const xml = bytesToText(bytes);
  if (!xml.includes('imsqti_asiv3p0_v1p0.xsd')) return undefined;
  let doc;
  try {
    doc = parseXml(xml);
  } catch {
    return undefined;
  }
  if (doc.root.ns !== QTI_ASI_NAMESPACE || asiVersionOf(doc) !== '3.0.0') return undefined;
  return textToBytes(serializeItem(doc as ItemDocument));
}

/**
 * The files of the package as bytes, manifest included. The manifest is written as CP 3.0.1 (ADR
 * 0006); what changed is in the messages together with the problems of {@link checkPackage}.
 */
export function writePackage(
  pkg: QtiPackage,
  options: {
    cpVersion?: '3.0.1' | 'preserve';
    pretty?: boolean;
    foreignFileMetadata?: ForeignFileMetadataPolicy;
  } = {},
): { files: Map<string, Uint8Array>; messages: PackageMessage[] } {
  const written = writeManifest(pkg.manifest, {
    ...(options.foreignFileMetadata === undefined
      ? {}
      : { foreignFileMetadata: options.foreignFileMetadata }),
    ...(options.cpVersion === undefined ? {} : { cpVersion: options.cpVersion }),
    ...(options.pretty === undefined ? {} : { pretty: options.pretty }),
  });
  const files = new Map<string, Uint8Array>();
  files.set(MANIFEST_PATH, textToBytes(written.xml));
  const messages = [...written.messages];
  for (const [path, bytes] of pkg.files) {
    const p = normalisePackagePath(path);
    if (p === undefined || p === MANIFEST_PATH) {
      messages.push(error('cp.unsafe-path', { path }));
      continue;
    }
    // Only XML documents can name the 3.0.0 schema: media are not decoded as text on every save.
    const upgraded =
      options.cpVersion === 'preserve' || !/\.xml$/i.test(p)
        ? undefined
        : upgradeAsiLocation(bytes);
    if (upgraded) messages.push(info('cp.upgraded.document-schema-location', { path: p }));
    let out = upgraded ?? bytes;
    // The editor writes UTF-8: a document that came in as UTF-16 or Latin-1 is converted, not copied.
    if (isXmlPath(p) && textEncodingOf(out) !== 'utf-8') {
      messages.push(warn('cp.encoding-converted', { path: p, encoding: encodingName(out) }));
      out = toUtf8Xml(out);
    }
    files.set(p, out);
  }
  messages.push(...checkPackage(pkg));
  return { files, messages };
}

// ---- building ------------------------------------------------------------------------------------------

/** An empty package (CP 3.0.1 manifest, no files). */
export function createPackage(init: NewManifest): QtiPackage {
  return { manifest: createManifest(init), files: new Map() };
}

/**
 * A package without items (File > New > Empty package): a CP 3.0.1 manifest with an empty
 * `resources` element, which the CP XSD allows (`resource` has `minOccurs="0"`). The editor fills it
 * later by adding items; nothing is written for a resource that is not there.
 */
export function createEmptyPackage(identifier = 'qti-package'): QtiPackage {
  return createPackage({ identifier: ncName(identifier), schema: 'QTI Package' });
}

/** Puts a file into the package (media, catalog files, PCI modules, ...). */
export function addFile(pkg: QtiPackage, path: string, bytes: Uint8Array): void {
  const p = normalisePackagePath(path);
  if (p === undefined || p === MANIFEST_PATH) throw new QtiParseError('cp.unsafe-path', { path });
  pkg.files.set(p, bytes);
}

function ncName(s: string): string {
  const t = s.replace(/[^A-Za-z0-9._-]/g, '_');
  return /^[A-Za-z_]/.test(t) ? t : `_${t}`;
}

export function uniqueId(pkg: QtiPackage, base: string): string {
  const used = new Set(getResources(pkg.manifest.root).map((r) => r.identifier));
  used.add(pkg.manifest.root.attributes['identifier'] ?? '');
  const b = ncName(base);
  if (!used.has(b)) return b;
  for (let i = 2; ; i++) if (!used.has(`${b}-${String(i)}`)) return `${b}-${String(i)}`;
}

function declareMetadataNamespaces(pkg: QtiPackage): void {
  const ns = pkg.manifest.root.namespaces;
  ns['qtim'] ??= QTI_METADATA_NAMESPACE;
  ns['lom'] ??= LOM_NAMESPACE;
}

export interface AddItemOptions {
  /** Package path of the item file, e.g. `items/q1.xml`. */
  path: string;
  /** Values only a person gives (`toolVendor`, scoring modes human/externalmachine). */
  manual?: ManualMetadata;
  /** Write a minimal LOM record (identifier, title, language, format). Default `true`. */
  lom?: boolean;
}

function resourceMetadataElement(r: XmlElement): XmlElement | undefined {
  return r.children.find((c): c is XmlElement => c.kind === 'element' && c.name === 'metadata');
}

/** Sets the generated `qtim:qtiMetadata` of a resource (first child of its metadata). */
function setQtiMetadata(resource: XmlElement, md: XmlElement): void {
  let meta = resourceMetadataElement(resource);
  if (!meta) {
    meta = {
      kind: 'element',
      name: 'metadata',
      prefix: null,
      ns: resource.ns,
      namespaces: {},
      attributes: {},
      children: [],
    };
    const firstFile = resource.children.findIndex((c) => c.kind === 'element' && c.name === 'file');
    resource.children.splice(firstFile < 0 ? resource.children.length : firstFile, 0, meta);
  }
  const old = meta.children.findIndex(
    (c) => c.kind === 'element' && c.ns === QTI_METADATA_NAMESPACE && c.name === 'qtiMetadata',
  );
  if (old >= 0) meta.children.splice(old, 1, md);
  else meta.children.unshift(md);
}

/**
 * Regenerates the QTI metadata of the resource that holds `item` (ADR 0015: at every export).
 * Returns the differences between what was there and what the item says, as warnings.
 */
export function refreshItemMetadata(
  pkg: QtiPackage,
  resourceIdentifier: string,
  item: ItemDocument['root'],
  manual: ManualMetadata = {},
): PackageMessage[] {
  const res = getResources(pkg.manifest.root).find((r) => r.identifier === resourceIdentifier);
  if (!res) return [error('cp.resource-unknown', { resource: resourceIdentifier })];
  declareMetadataNamespaces(pkg);
  const derived = deriveQtiMetadata(item, manual);
  const existing = resourceMetadataElement(res.element)?.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' && c.ns === QTI_METADATA_NAMESPACE && c.name === 'qtiMetadata',
  );
  const messages = existing
    ? checkQtiMetadata(readQtiMetadata(existing), derived, resourceIdentifier)
    : [];
  // Keep what a person gave before when this call gives nothing. `manual.scoringMode` given (also
  // empty) is the whole set of manual modes: that is how one is taken away. `toolVendor: ''` removes it.
  if (existing) {
    const old = readQtiMetadata(existing);
    if (manual.toolVendor === undefined && old.toolVendor !== undefined)
      derived.toolVendor = old.toolVendor;
    // `interactionKind` stays when nothing is given, also when the item has no PCI any more (ADR 0013).
    const oldKind = old.portableCustomInteractionContext?.interactionKind;
    if (manual.interactionKind === undefined && oldKind !== undefined)
      derived.portableCustomInteractionContext = {
        ...derived.portableCustomInteractionContext,
        interactionKind: oldKind,
      };
    if (manual.scoringMode === undefined)
      for (const m of old.scoringMode)
        if (m !== 'responseprocessing' && !derived.scoringMode.includes(m))
          derived.scoringMode.push(m);
  }
  if (derived.toolVendor === '') delete derived.toolVendor;
  setQtiMetadata(res.element, qtiMetadataElement(derived));
  return messages;
}

/** Adds an item: the file, a resource of type `imsqti_item_xmlv3p0`, generated metadata and LOM. */
export function addItem(
  pkg: QtiPackage,
  document: ItemDocument,
  options: AddItemOptions,
): ResourceInfo {
  const path = normalisePackagePath(options.path);
  if (path === undefined) throw new QtiParseError('cp.unsafe-path', { path: options.path });
  pkg.files.set(path, textToBytes(serializeItem(document)));
  const { root: item } = document;
  const identifier = uniqueId(pkg, `RES-${item.attributes.identifier ?? 'item'}`);
  declareMetadataNamespaces(pkg);
  const metadata: XmlElement[] = [qtiMetadataElement(deriveQtiMetadata(item, options.manual))];
  if (options.lom !== false) {
    const lang = item.attributes['xml:lang'];
    metadata.push(
      minimalLom({
        identifier: item.attributes.identifier ?? identifier,
        title: item.attributes.title ?? identifier,
        ...(lang === undefined ? {} : { language: lang }),
        format: 'text/x-imsqti-item-xml',
      }),
    );
  }
  addResource(pkg.manifest.root, {
    identifier,
    type: 'imsqti_item_xmlv3p0',
    href: path,
    files: [path],
    metadata,
  });
  return getResources(pkg.manifest.root).find((r) => r.identifier === identifier) as ResourceInfo;
}

/** Adds a stimulus: the file and a resource of type `imsqti_stimulus_xmlv3p0`. */
export function addStimulus(
  pkg: QtiPackage,
  stimulus: StimulusDocument,
  options: { path: string },
): ResourceInfo {
  const path = normalisePackagePath(options.path);
  if (path === undefined) throw new QtiParseError('cp.unsafe-path', { path: options.path });
  pkg.files.set(path, textToBytes(serializeStimulus(stimulus)));
  const identifier = uniqueId(pkg, `RES-${stimulus.root.attributes.identifier ?? 'stimulus'}`);
  addResource(pkg.manifest.root, {
    identifier,
    type: 'imsqti_stimulus_xmlv3p0',
    href: path,
    files: [path],
  });
  return getResources(pkg.manifest.root).find((r) => r.identifier === identifier) as ResourceInfo;
}

/** Adds a test (any `qti-assessment-test`); the package keeps its XML and the test-document module edits it. */
export function addTest(
  pkg: QtiPackage,
  xml: string,
  options: { path: string; identifier?: string },
): ResourceInfo {
  const path = normalisePackagePath(options.path);
  if (path === undefined) throw new QtiParseError('cp.unsafe-path', { path: options.path });
  pkg.files.set(path, textToBytes(xml));
  const identifier = uniqueId(pkg, `RES-${options.identifier ?? 'test'}`);
  addResource(pkg.manifest.root, {
    identifier,
    type: 'imsqti_test_xmlv3p0',
    href: path,
    files: [path],
  });
  return getResources(pkg.manifest.root).find((r) => r.identifier === identifier) as ResourceInfo;
}

// ---- references and dependencies ---------------------------------------------------------------------------

const MEDIA_ATTRIBUTES: ReadonlyArray<readonly [string, string]> = [
  ['img', 'src'],
  // `srcset` is a list of candidates ("a.png 1x, b.png 2x"): see `srcsetPaths`
  ['img', 'srcset'],
  ['object', 'data'],
  ['source', 'src'],
  ['source', 'srcset'],
  ['track', 'src'],
  ['audio', 'src'],
  ['video', 'src'],
  ['qti-stylesheet', 'href'],
  ['qti-file-href', ''],
  // the icon of a catalog card file (info§5.80.4): text content like `qti-file-href`
  ['qti-resource-icon', ''],
  ['video', 'poster'],
  ['a', 'href'],
  // Portable custom interaction modules (info§5.77, §7.17): the module files and the resolution files.
  // The defaults of the two configuration attributes are not followed: only what is written counts.
  ['qti-interaction-module', 'primary-path'],
  ['qti-interaction-module', 'fallback-path'],
  ['qti-interaction-modules', 'primary-configuration'],
  ['qti-interaction-modules', 'secondary-configuration'],
];

/** The URLs of an HTML `srcset` value: candidates are separated by commas, each is a URL and an optional descriptor. */
function srcsetUrls(value: string | undefined): string[] {
  if (value === undefined) return [];
  return value
    .split(/,\s+|\s+,|,$/)
    .flatMap((c) => c.trim().split(/\s+/).slice(0, 1))
    .map((u) => u.replace(/,$/, ''))
    .filter((u) => u !== '');
}

export { resolveModulePath, type ModulePath };

/** The attributes of a PCI that name a module or a module configuration (info§5.77, §7.17). */
const isModuleReference = (element: string, attribute: string | undefined): boolean =>
  attribute !== undefined &&
  ((element === 'qti-interaction-module' && /^(primary|fallback)-path$/.test(attribute)) ||
    (element === 'qti-interaction-modules' &&
      /^(primary|secondary)-configuration$/.test(attribute)));

/** How a module path to `target` is written, in the manner of `value`, the path it replaces. */
function modulePathTo(
  documentPath: string,
  value: string,
  fromRoot: boolean,
  target: string,
): string {
  const next = relativeReference(fromRoot ? '' : documentPath, target);
  return /\.js$/i.test(value) ? next : next.replace(/\.js$/i, '');
}

/** What a QTI document points at, and the `title` and `xml:lang` of its root (for the LOM title of its resource). */
export interface DocumentRefs {
  documents: string[];
  media: string[];
  /** The PCI modules and module configurations among `media` (info§5.77). */
  modules?: string[];
  title?: string;
  lang?: string;
}

/** What a QTI document points at, with the module paths still as written. */
function writtenReferences(
  doc: XmlDocument,
  from: string,
): { documents: string[]; media: string[]; moduleValues: string[] } {
  const moduleValues: string[] = [];
  const documents: string[] = [];
  const media: string[] = [];
  const add = (list: string[], href: string | undefined): void => {
    if (href === undefined) return;
    const p = resolvePackagePath(from, href);
    if (p !== undefined && p !== '' && !list.includes(p)) list.push(p);
  };
  for (const el of descendants(doc.root)) {
    if (
      el.name === 'qti-assessment-stimulus-ref' ||
      el.name === 'qti-assessment-item-ref' ||
      el.name === 'qti-assessment-section-ref'
    ) {
      add(documents, el.attributes['href']);
      continue;
    }
    // A fragment that is included (info§2.12): `href` is relative to the document that includes it.
    if (el.name === 'include' && el.ns === XINCLUDE_NAMESPACE) {
      add(documents, el.attributes['href']);
      continue;
    }
    // A response-processing template kept in its own document (info§4.6.2: `template-location`).
    if (el.name === 'qti-response-processing') add(documents, el.attributes['template-location']);
    for (const [name, attr] of MEDIA_ATTRIBUTES) {
      if (el.name !== name) continue;
      if (isModuleReference(name, attr)) {
        const value = el.attributes[attr];
        if (value !== undefined) moduleValues.push(value);
      } else if (attr === '')
        add(
          media,
          el.children
            .map((c) => (c.kind === 'text' ? c.value : ''))
            .join('')
            .trim(),
        );
      else if (attr === 'srcset') for (const u of srcsetUrls(el.attributes[attr])) add(media, u);
      else add(media, el.attributes[attr]);
    }
  }
  return { documents, media, moduleValues };
}

function withModules(
  written: ReturnType<typeof writtenReferences>,
  from: string,
  has: ((path: string) => boolean) | undefined,
): DocumentRefs {
  const { documents, media, moduleValues } = written;
  if (moduleValues.length === 0) return { documents, media };
  const modules = [
    ...new Set(moduleValues.flatMap((v) => resolveModulePath(from, v, has)?.path ?? [])),
  ];
  return { documents, media: [...new Set([...media, ...modules])], modules };
}

/**
 * What a QTI document points at: other QTI documents (stimulus, item refs) and media, as package
 * paths. `has` says which files the package has, for the module paths of a PCI (see
 * {@link resolveModulePath}).
 */
export function documentReferences(
  doc: XmlDocument,
  from: string,
  has?: (path: string) => boolean,
): DocumentRefs {
  return withModules(writtenReferences(doc, from), from, has);
}

type Written = ReturnType<typeof writtenReferences> & { title?: string; lang?: string };
type References = Written | null;

/**
 * What a document points at, by the bytes it was read from: a save does not parse a document that
 * did not change. The key is the `Uint8Array` object, so a document that is replaced by a new array
 * (every edit does that) is read again. Assumption: nobody changes a document's array in place. To
 * keep a mistake there from going unnoticed, the entry also holds a hash of the bytes (FNV-1a, a
 * few ms for all documents of a large package; documents only, never media), and an entry whose
 * hash no longer matches is dropped. The result is not changed by callers.
 */
const REFERENCES = new WeakMap<Uint8Array, { hash: number; byPath: Map<string, References> }>();

function fnv1a(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h;
}

function referencesOf(
  bytes: Uint8Array,
  path: string,
  has: (path: string) => boolean,
): DocumentRefs | undefined {
  const read = writtenOf(bytes, path);
  if (!read) return undefined;
  const { title, lang } = read;
  return {
    ...withModules(read, path, has),
    ...(title === undefined ? {} : { title }),
    ...(lang === undefined ? {} : { lang }),
  };
}

function writtenOf(bytes: Uint8Array, path: string): Written | undefined {
  const hash = fnv1a(bytes);
  let entry = REFERENCES.get(bytes);
  if (entry?.hash !== hash) {
    entry = { hash, byPath: new Map() };
    REFERENCES.set(bytes, entry);
  }
  const known = entry.byPath.get(path);
  if (known !== undefined) return known ?? undefined;
  let found: References;
  try {
    const doc = parseXml(bytesToText(bytes));
    const title = doc.root.attributes['title'];
    const lang = doc.root.attributes['xml:lang'];
    found = {
      ...writtenReferences(doc, path),
      ...(title === undefined ? {} : { title }),
      ...(lang === undefined ? {} : { lang }),
    };
  } catch {
    found = null;
  }
  entry.byPath.set(path, found);
  return found ?? undefined;
}

/**
 * Completes the resources of a package the editor is about to export: every item, stimulus and
 * test gets a dependency on the resources it references, and media (images, audio, video,
 * stylesheets, ...) become `file`s of the resource that uses them, or, when more than one resource
 * uses a file, an own `webcontent` resource with dependencies (spec brief, ADR 0015). Every
 * addition is a message.
 *
 * Unless `prune` is `false`, what no longer holds goes too (impl§6: a `dependency` and a `file`
 * state what a resource needs): a `dependency` on a resource that does not exist, or on an item,
 * stimulus, test, section or `webcontent` resource that the document no longer refers to; a `file`
 * that is missing from the package or that the document no longer refers to (the `href` file stays);
 * a `webcontent` resource that lost its last dependent that way. Only resources whose document could
 * be read are pruned, and a resource keeps at least one `file`. The bytes stay in the package.
 */
export function finalizePackage(
  pkg: QtiPackage,
  options: {
    prune?: boolean;
    /**
     * Dependencies that are not pruned in this call although nothing refers to them yet: the one
     * `importFile` just made for a fragment, before the include is written. The next call prunes it.
     */
    keepDependencies?: readonly { from: string; on: string }[];
  } = {},
): PackageMessage[] {
  const messages: PackageMessage[] = [];
  const root = pkg.manifest.root;
  const resources = getResources(root);
  const byHref = new Map(
    resources.flatMap((r) =>
      r.href === undefined
        ? []
        : [[resolvePackagePath(`${baseOf(root, r.element)}x`, r.href) ?? r.href, r] as const],
    ),
  );
  const qtiTypes = new Set([
    'imsqti_item_xmlv3p0',
    'imsqti_stimulus_xmlv3p0',
    'imsqti_test_xmlv3p0',
    'imsqti_section_xmlv3p0',
    // an included fragment may itself include another and show media (info§2.12)
    'imsqti_fragment_xmlv3p0',
  ]);
  const refs = new Map<ResourceInfo, DocumentRefs>();
  for (const r of resources) {
    if (!qtiTypes.has(canonicalResourceType(r.type))) continue;
    const path =
      r.href === undefined ? undefined : resolvePackagePath(`${baseOf(root, r.element)}x`, r.href);
    const bytes = path === undefined ? undefined : pkg.files.get(path);
    if (path === undefined || !bytes) continue;
    const found = referencesOf(bytes, path, (p) => pkg.files.has(p));
    if (found === undefined) messages.push(warn('cp.unreadable-document', { path }));
    else refs.set(r, found);
  }
  // The LOM title of an item that has none yet (it was empty when the item was added, before the author named it):
  // filled from the item's title, never replaced (the author may have given the LOM another title).
  for (const [r, found] of refs) {
    if (canonicalResourceType(r.type) !== 'imsqti_item_xmlv3p0' || !found.title) continue;
    fillEmptyLomTitle(r.element, found.title, found.lang);
  }
  const addDependency = (from: ResourceInfo, to: ResourceInfo): void => {
    if (from.dependencies.includes(to.identifier) || from === to) return;
    from.element.children.push({
      kind: 'element',
      name: 'dependency',
      prefix: from.element.prefix,
      ns: from.element.ns,
      namespaces: {},
      attributes: { identifierref: to.identifier },
      children: [],
    });
    from.dependencies.push(to.identifier);
    messages.push({
      code: 'cp.dependency-added',
      params: { resource: from.identifier, on: to.identifier },
      severity: 'info',
    });
  };
  for (const [r, { documents }] of refs) {
    for (const d of documents) {
      const target = byHref.get(d);
      if (target) addDependency(r, target);
      else messages.push(warn('cp.reference-unresolved', { resource: r.identifier, path: d }));
    }
  }
  // Media: one user -> file of that resource; several users -> shared webcontent resource.
  const users = new Map<string, ResourceInfo[]>();
  for (const [r, { media }] of refs)
    for (const m of media) users.set(m, [...(users.get(m) ?? []), r]);
  let shared = 0;
  let moduleResources = 0;
  // A PCI module is a resource of its own that the item depends on (impl§6.2.10).
  const modules = new Set([...refs.values()].flatMap((r) => r.modules ?? []));
  // The first webcontent resource that lists a path, found once (not once per path: that is
  // quadratic in a package with hundreds of media files). The loop below only adds files and
  // resources for the path it is on, so a path's entry is not changed by an earlier path.
  const webcontentListing = new Map<string, ResourceInfo>();
  for (const r of resources) {
    if (canonicalResourceType(r.type) !== 'webcontent') continue;
    for (const f of resourceFilePaths(root, r))
      if (!webcontentListing.has(f)) webcontentListing.set(f, r);
  }
  for (const [path, list] of users) {
    if (!pkg.files.has(path)) {
      messages.push(warn('cp.file-missing', { resource: list[0]?.identifier ?? '', path }));
      continue;
    }
    const listedBy = webcontentListing.get(path);
    const only = list[0] as ResourceInfo;
    const ownResource =
      modules.has(path) && !listedBy && !resourceFilePaths(root, only).includes(path);
    if (list.length === 1 && !listedBy && !ownResource) {
      if (!resourceFilePaths(root, only).includes(path)) {
        only.element.children.splice(lastFileIndex(only.element) + 1, 0, {
          kind: 'element',
          name: 'file',
          prefix: only.element.prefix,
          ns: only.element.ns,
          namespaces: {},
          attributes: { href: hrefIn(baseOf(root, only.element), path) },
          children: [],
        });
        only.files.push(hrefIn(baseOf(root, only.element), path));
        messages.push({
          code: 'cp.file-added',
          params: { resource: only.identifier, path },
          severity: 'info',
        });
      }
      continue;
    }
    let media = listedBy;
    if (!media && (list.length > 1 || ownResource)) {
      const id = uniqueId(
        pkg,
        modules.has(path)
          ? `RES-module-${String(++moduleResources)}`
          : `RES-media-${String(++shared)}`,
      );
      addResource(root, { identifier: id, type: 'webcontent', href: path, files: [path] });
      media = getResources(root).find((r) => r.identifier === id);
      messages.push({
        code: ownResource && list.length === 1 ? 'cp.file-added' : 'cp.shared-media-resource',
        params: { resource: id, path },
        severity: 'info',
      });
    }
    if (!media) continue;
    for (const u of list) {
      // The shared file lives in its own resource; drop the duplicate from the users.
      for (const f of u.element.children.filter(
        (c): c is XmlElement =>
          c.kind === 'element' &&
          c.name === 'file' &&
          resolvePackagePath(`${baseOf(root, u.element)}x`, c.attributes['href'] ?? '') === path,
      )) {
        u.element.children.splice(u.element.children.indexOf(f), 1);
      }
      addDependency(u, media);
    }
  }
  if (options.prune !== false) pruneResources(pkg, refs, messages, options.keepDependencies ?? []);
  return messages;
}

const MEDIA_EXTENSION =
  /\.(png|jpe?g|gif|svg|webp|avif|bmp|ico|mp3|ogg|oga|wav|m4a|mp4|webm|ogv|mov|css|vtt)$/i;

function fillEmptyLomTitle(
  resource: XmlElement,
  title: string,
  lang: string | undefined,
  /** The title the item had before: a LOM title equal to it follows the item (it was ours or the same). */
  oldTitle?: string,
): void {
  const elements = (el: XmlElement, name: string): XmlElement[] =>
    el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);
  for (const md of elements(resource, 'metadata'))
    for (const lom of elements(md, 'lom'))
      for (const general of elements(lom, 'general'))
        for (const t of elements(general, 'title')) {
          const strings = elements(t, 'string');
          const text = (s: XmlElement): string =>
            s.children.map((c) => (c.kind === 'text' ? c.value : '')).join('');
          const filled = strings.filter((s) => text(s).trim() !== '');
          if (filled.length > 0) {
            // Every filled string equals the old title: it is renamed with the item; any other text stays.
            if (oldTitle !== undefined && filled.every((s) => text(s).trim() === oldTitle.trim()))
              for (const s of filled) s.children = [{ kind: 'text', value: title }];
            continue;
          }
          const first = strings[0];
          if (first) first.children = [{ kind: 'text', value: title }];
          else
            t.children.push({
              kind: 'element',
              name: 'string',
              prefix: t.prefix,
              ns: t.ns,
              namespaces: {},
              attributes: lang === undefined ? {} : { language: lang },
              children: [{ kind: 'text', value: title }],
            });
        }
}

/**
 * The item at `itemPath` was renamed from `oldTitle` to `newTitle`: the LOM title of its resource follows when it
 * was equal to the old title (so another system does not show the old name); a different title stays (ADR 0013).
 */
export function followItemTitle(
  pkg: QtiPackage,
  itemPath: string,
  oldTitle: string,
  newTitle: string,
  /** The `xml:lang` of the item before and after, when it changed: the label moves with it. */
  language?: { readonly from?: string; readonly to?: string },
): void {
  const root = pkg.manifest.root;
  for (const r of getResources(root)) {
    if (canonicalResourceType(r.type) !== 'imsqti_item_xmlv3p0' || r.href === undefined) continue;
    if (resolvePackagePath(`${baseOf(root, r.element)}x`, r.href) !== itemPath) continue;
    fillEmptyLomTitle(r.element, newTitle, undefined, oldTitle);
    if (language) retagLomTitle(r.element, newTitle, language.from, language.to);
  }
}

/**
 * The LOM title in the old language of the item, when it says the item's title, takes the new
 * language (no `language` when the item names none). A label with its own text or one that already
 * has the new language stays.
 */
function retagLomTitle(
  resource: XmlElement,
  title: string,
  from: string | undefined,
  to: string | undefined,
): void {
  if (!from || from === to) return;
  const elements = (el: XmlElement, name: string): XmlElement[] =>
    el.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === name);
  const titles = elements(resource, 'metadata')
    .flatMap((m) => elements(m, 'lom'))
    .flatMap((l) => elements(l, 'general'))
    .flatMap((g) => elements(g, 'title'));
  for (const t of titles) {
    const strings = elements(t, 'string');
    if (to && strings.some((s) => s.attributes['language'] === to)) continue;
    const own = strings.find(
      (s) =>
        s.attributes['language'] === from &&
        s.children
          .map((c) => (c.kind === 'text' ? c.value : ''))
          .join('')
          .trim() === title.trim(),
    );
    if (!own) continue;
    if (to) own.attributes['language'] = to;
    else delete own.attributes['language'];
  }
}

function pruneResources(
  pkg: QtiPackage,
  refs: ReadonlyMap<ResourceInfo, DocumentRefs>,
  messages: PackageMessage[],
  keep: readonly { from: string; on: string }[],
): void {
  const root = pkg.manifest.root;
  const info = (code: string, params: Record<string, string | number>): void => {
    messages.push({ code, params, severity: 'info' });
  };
  const current = getResources(root);
  const byId = new Map(current.map((r) => [r.identifier, r]));
  const hrefPath = (r: ResourceInfo): string | undefined =>
    r.href === undefined ? undefined : resolvePackagePath(`${baseOf(root, r.element)}x`, r.href);
  const documentTypes = new Set([
    'imsqti_item_xmlv3p0',
    'imsqti_stimulus_xmlv3p0',
    'imsqti_test_xmlv3p0',
    'imsqti_section_xmlv3p0',
    // a fragment is needed only while an include names it (info§2.12)
    'imsqti_fragment_xmlv3p0',
  ]);
  const usersBefore = new Map<string, number>();
  for (const r of current)
    for (const d of new Set(r.dependencies)) usersBefore.set(d, (usersBefore.get(d) ?? 0) + 1);

  const readable = new Map<
    string,
    { documents: Set<string>; media: Set<string>; unresolved: boolean }
  >();
  const known = new Set(
    current.flatMap((r) => {
      const h = hrefPath(r);
      return h === undefined ? [] : [h];
    }),
  );
  for (const [r, v] of refs)
    readable.set(r.identifier, {
      documents: new Set(v.documents),
      media: new Set(v.media),
      unresolved: v.documents.some((d) => !known.has(d)),
    });

  for (const r of current) {
    const used = readable.get(r.identifier);
    if (!used) continue;
    const base = baseOf(root, r.element);
    const primary = hrefPath(r);
    // files
    const fileEls = r.element.children.filter(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'file',
    );
    let left = fileEls.length;
    for (const f of fileEls) {
      const p = resolvePackagePath(`${base}x`, f.attributes['href'] ?? '');
      if (p === undefined || p === primary || left <= 1) continue;
      // Only a file that is gone from the package leaves the resource (ADR 0013: nothing the author listed is lost
      // because a document does not name it; the author may list files that the save cannot see a reference to).
      const reason = pkg.files.has(p) ? undefined : 'missing';
      if (reason === undefined) continue;
      r.element.children.splice(r.element.children.indexOf(f), 1);
      left--;
      info('cp.file-removed', { resource: r.identifier, path: p, reason });
    }
    // dependencies
    for (const d of r.element.children.filter(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'dependency',
    )) {
      const id = d.attributes['identifierref'] ?? '';
      const target = byId.get(id);
      let reason: string | undefined;
      if (!target) reason = 'unknown';
      else {
        const type = canonicalResourceType(target.type);
        if (documentTypes.has(type)) {
          const tp = hrefPath(target);
          // A document with a reference that points nowhere (a path that no resource has) may mean this very
          // dependency: it stays then (the reference is a message, not a reason to drop the dependency).
          if ((tp === undefined || !used.documents.has(tp)) && !used.unresolved)
            reason = 'unreferenced';
          if (keep.some((k) => k.from === r.identifier && k.on === id)) reason = undefined;
        } else if (type === 'webcontent') {
          const files = resourceFilePaths(root, target);
          // Only media that this save reads references for can be called unreferenced: a module of a portable
          // interaction, a script or a data file is needed in a way the save does not see.
          if (
            files.every((f) => MEDIA_EXTENSION.test(f)) &&
            !files.some((f) => used.media.has(f) || used.documents.has(f))
          )
            reason = 'unreferenced';
        }
      }
      if (reason === undefined) continue;
      r.element.children.splice(r.element.children.indexOf(d), 1);
      info('cp.dependency-removed', { resource: r.identifier, on: id, reason });
    }
  }

  // Shared media that nothing uses any more.
  const after = getResources(root);
  const stillUsed = new Set(after.flatMap((r) => r.dependencies));
  const referencedAnywhere = new Set([...readable.values()].flatMap((u) => [...u.media]));
  const gone = new Set<string>();
  for (const r of after) {
    if (canonicalResourceType(r.type) !== 'webcontent' || stillUsed.has(r.identifier)) continue;
    if (!usersBefore.has(r.identifier)) continue;
    if (resourceFilePaths(root, r).some((f) => referencedAnywhere.has(f))) continue;
    gone.add(r.identifier);
    info('cp.resource-removed', { resource: r.identifier, reason: 'unused' });
  }
  if (gone.size > 0) {
    const container = root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
    );
    if (container)
      container.children = container.children.filter(
        (c) => !(c.kind === 'element' && gone.has(c.attributes['identifier'] ?? '')),
      );
  }
}

function lastFileIndex(el: XmlElement): number {
  let last = -1;
  el.children.forEach((c, i) => {
    if (c.kind === 'element' && c.name === 'file') last = i;
  });
  if (last >= 0) return last;
  const meta = el.children.findIndex((c) => c.kind === 'element' && c.name === 'metadata');
  return meta;
}

// ---- rename and remove ---------------------------------------------------------------------------------------

/** Attributes of QTI documents that hold a package path (see {@link documentReferences}). */
const REFERENCE_ATTRIBUTES: ReadonlySet<string> = new Set([
  'src',
  'data',
  'href',
  'poster',
  'longdesc',
  'primary-path',
  'fallback-path',
  'primary-configuration',
  'secondary-configuration',
  'template-location',
]);

/** Elements whose text content is a package path (`qti-file-href`, `qti-resource-icon`, info§5.80.4). */
const TEXT_REFERENCES: ReadonlySet<string> = new Set(['qti-file-href', 'qti-resource-icon']);

const isXmlPath = (p: string): boolean => /\.xml$/i.test(p);
const dirOf = (p: string): string => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');

/** `?query` or `#fragment` at the end of a reference: kept as it was. */
const suffixOf = (href: string): string => /[?#].*$/.exec(href)?.[0] ?? '';

function walkElements(el: XmlElement, visit: (el: XmlElement) => void): void {
  visit(el);
  for (const c of el.children) if (c.kind === 'element') walkElements(c, visit);
}

/**
 * Points every reference in the XML documents of the package that resolves to `from` at `to`.
 * `movedTo` names a document that has just been moved (it was at `from`): its own relative
 * references are rewritten when its folder changed. Returns the documents that changed.
 */
function rewriteDocumentReferences(
  pkg: QtiPackage,
  from: string,
  to: string,
  movedTo?: string,
): string[] {
  const target = to;
  const documents: string[] = [];
  const moved = (resolved: string | undefined): string | undefined =>
    resolved === from ? target : resolved;
  for (const [path, content] of [...pkg.files]) {
    if (!isXmlPath(path)) continue;
    let doc;
    try {
      doc = parseXml(bytesToText(content));
    } catch {
      continue;
    }
    const was = path === movedTo ? from : path;
    const folderChanged = dirOf(was) !== dirOf(path);
    const rewrite = (value: string, module = false): string | undefined => {
      const found = module
        ? resolveModulePath(was, value, (p) => p === from || pkg.files.has(p))
        : undefined;
      const resolved = module ? found?.path : resolvePackagePath(was, value);
      if (resolved === undefined || resolved === '') return undefined;
      // A path from the root does not change when only the document moves.
      if (resolved !== from && (!folderChanged || found?.fromRoot)) return undefined;
      const to = moved(resolved) as string;
      const next = `${
        found ? modulePathTo(path, value, found.fromRoot, to) : relativeReference(path, to)
      }${suffixOf(value)}`;
      return next === value ? undefined : next;
    };
    const state = { changed: false };
    walkElements(doc.root, (el) => {
      for (const [name, value] of Object.entries(el.attributes)) {
        if (value === undefined || !REFERENCE_ATTRIBUTES.has(name)) continue;
        const next = rewrite(value, isModuleReference(el.name, name));
        if (next !== undefined) {
          el.attributes[name] = next;
          state.changed = true;
        }
      }
      if (TEXT_REFERENCES.has(el.name)) {
        const value = el.children
          .map((c) => (c.kind === 'text' ? c.value : ''))
          .join('')
          .trim();
        const next = rewrite(value);
        if (next !== undefined) {
          el.children = [{ kind: 'text', value: next }];
          state.changed = true;
        }
      }
    });
    if (state.changed) {
      pkg.files.set(path, textToBytes(serializeXml(doc)));
      documents.push(path);
    }
  }
  return documents;
}

/**
 * Renames or moves a file inside the package; every reference to it moves along (impl§6: a
 * `resource` names its files by `href`). That is: the path attributes and `qti-file-href` in every
 * XML document of the package, and `resource/@href` and `file/@href` in the manifest (with `xml:base`
 * applied). When the file is an XML document and changes folder, its own relative references are
 * rewritten so that they keep pointing at the same files. Documents that are not well-formed are
 * left alone. The order of the files is kept.
 *
 * @returns the package paths of the documents that were changed.
 * @throws QtiParseError `cp.unsafe-path` (PKG-05, also for the manifest), `cp.file-missing`, `cp.file-exists`.
 */
export function renameFile(pkg: QtiPackage, from: string, to: string): { documents: string[] } {
  const target = normalisePackagePath(to);
  if (target === undefined || target === '' || target === MANIFEST_PATH)
    throw new QtiParseError('cp.unsafe-path', { path: to });
  const bytes = pkg.files.get(from);
  if (!bytes) throw new QtiParseError('cp.file-missing', { path: from });
  if (target === from) return { documents: [] };
  if (pkg.files.has(target)) throw new QtiParseError('cp.file-exists', { path: target });
  const entries = [...pkg.files].map(([p, b]) => [p === from ? target : p, b] as const);
  pkg.files.clear();
  for (const [p, b] of entries) pkg.files.set(p, b);

  const documents = rewriteDocumentReferences(pkg, from, target, target);

  const root = pkg.manifest.root;
  for (const r of getResources(root)) {
    const base = baseOf(root, r.element);
    const rewriteHref = (el: XmlElement): void => {
      const href = el.attributes['href'];
      if (href === undefined || resolvePackagePath(`${base}x`, href) !== from) return;
      el.attributes['href'] = `${relativeReference(`${base}x`, target)}${suffixOf(href)}`;
    };
    rewriteHref(r.element);
    for (const c of r.element.children)
      if (c.kind === 'element' && c.name === 'file') rewriteHref(c);
  }
  return { documents };
}

/**
 * Takes a file out of the package: the bytes and its `file` entries. A resource that has no file
 * left goes too, with the `dependency` entries on it (impl§6, CP 3.0.1 `Resource`: at least one
 * `file`). A resource that stays but whose `href` pointed at the file loses the `href`. References
 * inside documents are not touched: the caller decides, and they become PKG-01 until it has.
 *
 * @returns the identifiers of the resources that were removed.
 */
export function removeFile(pkg: QtiPackage, path: string): { resources: string[] } {
  pkg.files.delete(path);
  const root = pkg.manifest.root;
  const gone: string[] = [];
  const container = root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
  );
  for (const r of getResources(root)) {
    const base = baseOf(root, r.element);
    const is = (href: string | undefined): boolean =>
      href !== undefined && resolvePackagePath(`${base}x`, href) === path;
    const isFile = (c: XmlNode): boolean => c.kind === 'element' && c.name === 'file';
    if (!r.element.children.some((c) => isFile(c) && is((c as XmlElement).attributes['href'])))
      continue;
    r.element.children = r.element.children.filter(
      (c) => !(isFile(c) && is((c as XmlElement).attributes['href'])),
    );
    if (!r.element.children.some(isFile) && container) {
      container.children = container.children.filter((c) => c !== r.element);
      gone.push(r.identifier);
    } else if (is(r.href)) delete r.element.attributes['href'];
  }
  if (gone.length > 0) dropDependencies(root, new Set(gone));
  return { resources: gone };
}

/** Removes the `dependency` (and `cpext:variant`) elements that point at one of `identifiers`. */
function dropDependencies(root: XmlElement, identifiers: ReadonlySet<string>): void {
  for (const r of getResources(root)) {
    r.element.children = r.element.children.filter(
      (c) =>
        !(
          c.kind === 'element' &&
          (c.name === 'dependency' || c.name === 'variant') &&
          identifiers.has(c.attributes['identifierref'] ?? '')
        ),
    );
  }
}

/**
 * Makes every reference in the documents of the package that points at `from` point at `to`
 * instead (like "Edit Links" in a word processor): both files stay. `to` must be in the package.
 * The manifest is not touched: run {@link finalizePackage} afterwards to bring files and
 * dependencies in line (with pruning, the old file leaves the resources that no longer use it).
 *
 * @returns the package paths of the documents that were changed.
 * @throws QtiParseError `cp.file-missing` when `to` is not in the package.
 */
export function repointReferences(
  pkg: QtiPackage,
  from: string,
  to: string,
): { documents: string[] } {
  const target = normalisePackagePath(to);
  if (target === undefined || target === '' || target === MANIFEST_PATH)
    throw new QtiParseError('cp.unsafe-path', { path: to });
  if (!pkg.files.has(target)) throw new QtiParseError('cp.file-missing', { path: target });
  if (target === from) return { documents: [] };
  return { documents: rewriteDocumentReferences(pkg, from, target) };
}

// ---- references inside one document -------------------------------------------------------------------------

interface ReferenceTarget {
  attribute: string | undefined;
  value: string;
  resolved: string;
  /** Set for a module path: whether it is written from the root of the package. */
  moduleFromRoot?: boolean;
}

/** The reference of an element (attribute or, for `qti-file-href`, text) when it resolves to `target`. */
function referenceTargets(
  el: XmlElement,
  documentPath: string,
  has?: (path: string) => boolean,
): ReferenceTarget[] {
  const out: ReferenceTarget[] = [];
  for (const [attribute, value] of Object.entries(el.attributes)) {
    if (value === undefined || !REFERENCE_ATTRIBUTES.has(attribute)) continue;
    if (isModuleReference(el.name, attribute)) {
      const found = resolveModulePath(documentPath, value, has);
      if (found)
        out.push({ attribute, value, resolved: found.path, moduleFromRoot: found.fromRoot });
      continue;
    }
    const resolved = resolvePackagePath(documentPath, value);
    if (resolved !== undefined && resolved !== '') out.push({ attribute, value, resolved });
  }
  if (TEXT_REFERENCES.has(el.name)) {
    const value = el.children
      .map((c) => (c.kind === 'text' ? c.value : ''))
      .join('')
      .trim();
    const resolved = resolvePackagePath(documentPath, value);
    if (resolved !== undefined && resolved !== '')
      out.push({ attribute: undefined, value, resolved });
  }
  return out;
}

/**
 * Points the references in one document that resolve to `oldPath` at `newPath` (package paths;
 * `documentPath` is where the document lives, since relative references depend on it). Changes the
 * document in place; the caller serialises it and, for the manifest, runs {@link finalizePackage}.
 * Works on every reference of {@link documentReferences}: `img`, `object`, `source`, `qti-stylesheet`,
 * stimulus, item and section references, `qti-file-href`, PCI modules, `template-location`.
 * `?query` and `#fragment` stay.
 *
 * @returns how many references were changed.
 */
export function retargetReference(
  doc: XmlDocument,
  documentPath: string,
  oldPath: string,
  newPath: string,
): number {
  let changed = 0;
  walkElements(doc.root, (el) => {
    for (const ref of referenceTargets(el, documentPath, (p) => p === oldPath)) {
      if (ref.resolved !== oldPath) continue;
      const to =
        ref.moduleFromRoot === undefined
          ? relativeReference(documentPath, newPath)
          : modulePathTo(documentPath, ref.value, ref.moduleFromRoot, newPath);
      const next = `${to}${suffixOf(ref.value)}`;
      if (ref.attribute === undefined) el.children = [{ kind: 'text', value: next }];
      else el.attributes[ref.attribute] = next;
      changed++;
    }
  });
  return changed;
}

/**
 * The attributes an element cannot do without. An element that loses all of these goes whole (an
 * `img` without `src` is invalid); an element that loses another reference only loses the attribute.
 */
const REQUIRED_REFERENCE: Readonly<Record<string, readonly string[]>> = {
  img: ['src'],
  object: ['data'],
  source: ['src'],
  track: ['src'],
  'qti-stylesheet': ['href'],
  'qti-assessment-stimulus-ref': ['href'],
  'qti-assessment-item-ref': ['href'],
  'qti-assessment-section-ref': ['href'],
  'qti-interaction-module': ['primary-path', 'fallback-path'],
};
/** Parents that are not valid without content once the reference inside is gone. */
const NEEDS_CONTENT = new Set([
  'qti-interaction-modules',
  'qti-card',
  'qti-catalog',
  'qti-catalog-info',
  'p',
]);

const isBlank = (c: XmlNode): boolean => c.kind === 'text' && c.value.trim() === '';

/**
 * Takes the references to `targetPath` out of one document (in place), so that it stays valid
 * (used when a file is deleted and the author chooses to remove what used it):
 * - an element that cannot exist without the reference goes (`img`, `object`, `source`, `track`,
 *   `qti-stylesheet`, stimulus/item/section references, `qti-file-href`; a PCI module when both of its
 *   paths are gone);
 * - a link (`a`) is unwrapped: its content stays;
 * - any other attribute (`poster`, `longdesc`, `template-location`, configuration paths) is dropped;
 * - a container that is left empty goes with it when the schema needs content in it (`p`,
 *   `qti-card`, `qti-catalog`, `qti-catalog-info`, `qti-interaction-modules`).
 *
 * @returns how many references were removed.
 */
export function removeReferences(
  doc: XmlDocument,
  documentPath: string,
  targetPath: string,
): number {
  let removed = 0;
  const visit = (el: XmlElement): void => {
    const kept: XmlNode[] = [];
    for (const c of el.children) {
      if (c.kind !== 'element') {
        kept.push(c);
        continue;
      }
      visit(c);
      const hits = referenceTargets(c, documentPath, (p) => p === targetPath).filter(
        (r) => r.resolved === targetPath,
      );
      if (hits.length === 0) {
        kept.push(c);
        continue;
      }
      removed += hits.length;
      if (TEXT_REFERENCES.has(c.name)) continue;
      if (c.name === 'a' && hits.some((h) => h.attribute === 'href')) {
        kept.push(...c.children);
        continue;
      }
      const drop = new Set(hits.flatMap((h) => (h.attribute === undefined ? [] : [h.attribute])));
      c.attributes = Object.fromEntries(
        Object.entries(c.attributes).filter(([name]) => !drop.has(name)),
      );
      const needs = REQUIRED_REFERENCE[c.name];
      if (needs && !needs.some((a) => c.attributes[a] !== undefined)) continue;
      kept.push(c);
    }
    el.children = kept;
  };
  // Containers that were empty before this call stay; the ones this call emptied go (bottom up).
  const before = new Set<XmlElement>();
  walkElements(doc.root, (el) => {
    if (el.children.every(isBlank)) before.add(el);
  });
  const prune = (el: XmlElement): void => {
    for (const c of el.children) if (c.kind === 'element') prune(c);
    el.children = el.children.filter(
      (c) =>
        !(
          c.kind === 'element' &&
          NEEDS_CONTENT.has(c.name) &&
          !before.has(c) &&
          c.children.every(isBlank)
        ),
    );
  };
  visit(doc.root);
  if (removed > 0) prune(doc.root);
  return removed;
}

/**
 * Rewrites the references in `root` (the tree of a document that lived at `fromPath`) so that they
 * keep pointing at the same files from a document at `toPath`: for content that moves to another
 * folder. In place; `?query` and `#fragment` stay.
 *
 * @returns how many references were rewritten.
 */
export function rebaseReferences(
  root: XmlElement,
  fromPath: string,
  toPath: string,
  has?: (path: string) => boolean,
): number {
  let changed = 0;
  walkElements(root, (el) => {
    for (const ref of referenceTargets(el, fromPath, has)) {
      // A module path from the root of the package reads the same from any folder.
      if (ref.moduleFromRoot) continue;
      const next = `${relativeReference(toPath, ref.resolved)}${suffixOf(ref.value)}`;
      if (next === ref.value) continue;
      if (ref.attribute === undefined) el.children = [{ kind: 'text', value: next }];
      else el.attributes[ref.attribute] = next;
      changed++;
    }
  });
  return changed;
}
