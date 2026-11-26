/**
 * A QTI package as a map of files (`Map<path, bytes>`): reading and writing without a zip library
 * and without knowing where the bytes come from, so that `packages/platform` can hand over what
 * it unzipped and zip what comes back. Paths use `/`, are relative to the package root and case
 * sensitive. Beyond reading and writing there are builders for what the editor produces: items,
 * stimuli, tests and media with resources, dependencies and generated metadata.
 */
import { QtiParseError } from '../errors';
import { serializeItem, serializeStimulus } from '../item';
import type { ItemDocument, StimulusDocument } from '../model';
import { descendants } from '../model';
import type { XmlDocument, XmlElement } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import {
  addResource,
  canonicalResourceType,
  createManifest,
  getResources,
  parseManifest,
  writeManifest,
  type ManifestDocument,
  type NewManifest,
  type PackageMessage,
  type ResourceInfo,
} from './manifest';
import {
  CSM_NAMESPACE,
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

/** An opened package: the manifest and every other file. */
export interface QtiPackage {
  manifest: ManifestDocument;
  /** All files except the manifest, by normalised path. */
  files: Map<string, Uint8Array>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');
export const textToBytes = (s: string): Uint8Array => encoder.encode(s);
export const bytesToText = (b: Uint8Array): string => decoder.decode(b).replace(/^﻿/, '');

const warn = (code: string, params: Record<string, string | number> = {}): PackageMessage => ({
  code,
  params,
  severity: 'warning',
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
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(href) || href.startsWith('#') || href.startsWith('//'))
    return undefined;
  const clean = href.split(/[?#]/)[0] ?? '';
  const dir = from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : '';
  const out: string[] = [];
  for (const seg of `${dir}${decodeURIComponent(clean)}`.replace(/\\/g, '/').split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (out.length === 0) return undefined;
      out.pop();
    } else out.push(seg);
  }
  return out.join('/');
}

/** Directory prefix from `xml:base` on the manifest and (optionally) the resource element. */
function baseOf(manifest: XmlElement, resource?: XmlElement): string {
  const join = (a: string, b: string | undefined): string =>
    b === undefined ? a : `${a}${b.endsWith('/') || b === '' ? b : `${b}/`}`;
  const resources = manifest.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
  );
  let base = join('', manifest.attributes['xml:base']);
  base = join(base, resources?.attributes['xml:base']);
  if (resource) base = join(base, resource.attributes['xml:base']);
  return base;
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
export function readPackage(input: PackageFiles): {
  package: QtiPackage | undefined;
  messages: PackageMessage[];
} {
  const messages: PackageMessage[] = [];
  const files = new Map<string, Uint8Array>();
  let manifestBytes: Uint8Array | undefined;
  const seenLower = new Map<string, string>();
  for (const [raw, bytes] of input) {
    const path = normalisePackagePath(raw);
    if (path === undefined) {
      messages.push(error('cp.unsafe-path', { path: raw }));
      continue;
    }
    if (path === MANIFEST_PATH) {
      manifestBytes = bytes;
      continue;
    }
    if (path.endsWith(`/${MANIFEST_PATH}`)) messages.push(warn('cp.nested-manifest', { path }));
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

/**
 * The files of the package as bytes, manifest included. The manifest is written as CP 3.0.1 (ADR
 * 0006); what changed is in the messages together with the problems of {@link checkPackage}.
 */
export function writePackage(
  pkg: QtiPackage,
  options: { cpVersion?: '3.0.1' | 'preserve'; pretty?: boolean } = {},
): { files: Map<string, Uint8Array>; messages: PackageMessage[] } {
  const written = writeManifest(pkg.manifest, {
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
    files.set(p, bytes);
  }
  messages.push(...checkPackage(pkg));
  return { files, messages };
}

// ---- building ------------------------------------------------------------------------------------------

/** An empty package (CP 3.0.1 manifest, no files). */
export function createPackage(init: NewManifest): QtiPackage {
  return { manifest: createManifest(init), files: new Map() };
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

function uniqueId(pkg: QtiPackage, base: string): string {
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
  void CSM_NAMESPACE;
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
  // Keep what a person gave before when this call gives nothing.
  if (existing) {
    const old = readQtiMetadata(existing);
    if (derived.toolVendor === undefined && old.toolVendor !== undefined)
      derived.toolVendor = old.toolVendor;
    for (const m of old.scoringMode)
      if (m !== 'responseprocessing' && !derived.scoringMode.includes(m))
        derived.scoringMode.push(m);
  }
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
  const item = document.root;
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
  document: StimulusDocument,
  options: { path: string },
): ResourceInfo {
  const path = normalisePackagePath(options.path);
  if (path === undefined) throw new QtiParseError('cp.unsafe-path', { path: options.path });
  pkg.files.set(path, textToBytes(serializeStimulus(document)));
  const identifier = uniqueId(pkg, `RES-${document.root.attributes.identifier ?? 'stimulus'}`);
  addResource(pkg.manifest.root, {
    identifier,
    type: 'imsqti_stimulus_xmlv3p0',
    href: path,
    files: [path],
  });
  return getResources(pkg.manifest.root).find((r) => r.identifier === identifier) as ResourceInfo;
}

/** Adds a test (any `qti-assessment-test` document; the test model is generic for now). */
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
  ['object', 'data'],
  ['source', 'src'],
  ['track', 'src'],
  ['audio', 'src'],
  ['video', 'src'],
  ['qti-stylesheet', 'href'],
  ['qti-file-href', ''],
];

/** What a QTI document points at: other QTI documents (stimulus, item refs) and media, as package paths. */
export function documentReferences(
  doc: XmlDocument,
  from: string,
): { documents: string[]; media: string[] } {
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
    for (const [name, attr] of MEDIA_ATTRIBUTES) {
      if (el.name !== name) continue;
      if (attr === '')
        add(
          media,
          el.children
            .map((c) => (c.kind === 'text' ? c.value : ''))
            .join('')
            .trim(),
        );
      else add(media, el.attributes[attr]);
    }
  }
  return { documents, media };
}

/**
 * Completes the resources of a package the editor is about to export: every item, stimulus and
 * test gets a dependency on the resources it references, and media (images, audio, video,
 * stylesheets, ...) become `file`s of the resource that uses them, or, when more than one resource
 * uses a file, an own `webcontent` resource with dependencies (spec brief, ADR 0015). Existing
 * entries are kept; every addition is a message.
 */
export function finalizePackage(pkg: QtiPackage): PackageMessage[] {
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
  ]);
  const refs = new Map<ResourceInfo, { documents: string[]; media: string[] }>();
  for (const r of resources) {
    if (!qtiTypes.has(canonicalResourceType(r.type))) continue;
    const path =
      r.href === undefined ? undefined : resolvePackagePath(`${baseOf(root, r.element)}x`, r.href);
    const bytes = path === undefined ? undefined : pkg.files.get(path);
    if (path === undefined || !bytes) continue;
    try {
      refs.set(r, documentReferences(parseXml(bytesToText(bytes)), path));
    } catch {
      messages.push(warn('cp.unreadable-document', { path }));
    }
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
  for (const [path, list] of users) {
    if (!pkg.files.has(path)) {
      messages.push(warn('cp.file-missing', { resource: list[0]?.identifier ?? '', path }));
      continue;
    }
    const listedBy = resources.find(
      (r) =>
        resourceFilePaths(root, r).includes(path) && canonicalResourceType(r.type) === 'webcontent',
    );
    if (list.length === 1 && !listedBy) {
      const only = list[0] as ResourceInfo;
      if (!resourceFilePaths(root, only).includes(path)) {
        only.element.children.splice(lastFileIndex(only.element) + 1, 0, {
          kind: 'element',
          name: 'file',
          prefix: only.element.prefix,
          ns: only.element.ns,
          namespaces: {},
          attributes: { href: path },
          children: [],
        });
        only.files.push(path);
        messages.push({
          code: 'cp.file-added',
          params: { resource: only.identifier, path },
          severity: 'info',
        });
      }
      continue;
    }
    let media = listedBy;
    if (!media && list.length > 1) {
      const id = uniqueId(pkg, `RES-media-${String(++shared)}`);
      addResource(root, { identifier: id, type: 'webcontent', href: path, files: [path] });
      media = getResources(root).find((r) => r.identifier === id);
      messages.push({
        code: 'cp.shared-media-resource',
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
  return messages;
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
