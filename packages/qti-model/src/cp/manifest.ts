/**
 * The manifest (`imsmanifest.xml`) of a QTI package in the CP 3.0.1 profile (spec brief
 * "pakketten en metadata"): typed access to manifest, resources, files and dependencies on top of
 * the lossless XML tree, the upgrade from CP 3.0.0 with visible messages (ADR 0006, 0009), and
 * builders. LOM, curriculum-standards (CASE), AfA and every other foreign block stay in the tree
 * untouched; only what the profile is about is typed.
 */
import { QtiParseError } from '../errors';
import type { ModelMessage } from '../messages';
import { XSI_NAMESPACE } from '../namespaces';
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { isAbsoluteReference, mergeBase } from './xml-base';
import { serializeXml, type SerializeOptions } from '../xml/serialize';
import {
  CP_EXTENSION_NAMESPACE,
  CP_301_SCHEMA_LOCATION,
  CP_NAMESPACE,
  CSM_NAMESPACE,
  LOM_NAMESPACE,
  QTI_METADATA_NAMESPACE,
  RESOURCE_TYPE_ALIASES,
} from './namespaces';

/** An element in the CP namespace. */
export interface CpElement<N extends string = string> extends XmlElement {
  ns: typeof CP_NAMESPACE;
  name: N;
}
export type ManifestElement = CpElement<'manifest'>;
export type ManifestDocument = XmlDocument<ManifestElement>;

export type CpVersion = '3.0.0' | '3.0.1';

/** A message of reading, upgrading or writing a package. `severity` is for the problems list. */
export interface PackageMessage extends ModelMessage {
  readonly severity: 'error' | 'warning' | 'info';
}

const isCp = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && n.ns === CP_NAMESPACE && (name === undefined || n.name === name);

const cpChildren = (el: XmlElement, name: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => isCp(c, name));

/** Parses a manifest. @throws QtiParseError for ill-formed XML or a root that is not `manifest`. */
export function parseManifest(xml: string): ManifestDocument {
  const doc = parseXml(xml);
  if (doc.root.ns !== CP_NAMESPACE || doc.root.name !== 'manifest') {
    throw new QtiParseError('cp.unexpected-root', {
      found: `{${doc.root.ns ?? ''}}${doc.root.name}`,
    });
  }
  return doc as ManifestDocument;
}

/** The CP version a manifest declares: through `xsi:schemaLocation`, else `schemaversion`. */
export function cpVersionOf(doc: ManifestDocument): CpVersion | undefined {
  const loc = schemaLocationAttribute(doc.root)?.[1] ?? '';
  if (/imsqtiv3p0p1_imscpv1p2_v1p0\.xsd/.test(loc)) return '3.0.1';
  if (/imsqtiv3p0_imscpv1p2_v1p0\.xsd/.test(loc)) return '3.0.0';
  const v = schemaVersionElement(doc.root);
  const text = v ? textOf(v).trim() : '';
  return text === '3.0.0' || text === '3.0.1' ? text : undefined;
}

function schemaLocationAttribute(root: XmlElement): [string, string] | undefined {
  for (const [name, value] of Object.entries(root.attributes)) {
    const colon = name.indexOf(':');
    if (
      value !== undefined &&
      colon > 0 &&
      name.slice(colon + 1) === 'schemaLocation' &&
      root.namespaces[name.slice(0, colon)] === XSI_NAMESPACE
    ) {
      return [name, value];
    }
  }
  return undefined;
}

const textOf = (el: XmlElement): string =>
  el.children.map((c) => (c.kind === 'text' ? c.value : '')).join('');

function schemaVersionElement(root: XmlElement): XmlElement | undefined {
  const md = cpChildren(root, 'metadata')[0];
  return md ? cpChildren(md, 'schemaversion')[0] : undefined;
}

// ---- resources ------------------------------------------------------------------------------------

export interface ResourceInfo {
  readonly element: XmlElement;
  readonly identifier: string;
  /** The `type` as written (see {@link canonicalResourceType}). */
  readonly type: string;
  readonly href: string | undefined;
  /** `file/@href` values, in order. */
  readonly files: string[];
  /** `dependency/@identifierref` values, in order. */
  readonly dependencies: string[];
  /** `cpext:variant` elements (CP 3.0.0 only; ADR 0009). */
  readonly variants: XmlElement[];
}

/** The `resource` elements of the manifest with their files and dependencies. */
export function getResources(manifest: XmlElement): ResourceInfo[] {
  const resources = cpChildren(manifest, 'resources')[0];
  if (!resources) return [];
  return cpChildren(resources, 'resource').map(resourceInfo);
}

const resourceInfo = (element: XmlElement): ResourceInfo => ({
  element,
  identifier: element.attributes['identifier'] ?? '',
  type: element.attributes['type'] ?? '',
  href: element.attributes['href'],
  files: cpChildren(element, 'file').map((f) => f.attributes['href'] ?? ''),
  dependencies: cpChildren(element, 'dependency').map((d) => d.attributes['identifierref'] ?? ''),
  variants: element.children.filter(
    (c): c is XmlElement =>
      c.kind === 'element' && c.ns === CP_EXTENSION_NAMESPACE && c.name === 'variant',
  ),
});

/**
 * The first resource with this identifier. Unlike a `find` on {@link getResources} it reads only
 * that one: asked once per resource of a big package, listing them all each time is quadratic.
 */
export function findResource(manifest: XmlElement, identifier: string): ResourceInfo | undefined {
  const resources = cpChildren(manifest, 'resources')[0];
  const element = resources?.children.find(
    (c): c is XmlElement =>
      isCp(c, 'resource') && (c.attributes['identifier'] ?? '') === identifier,
  );
  return element && resourceInfo(element);
}

/** The XSD name of a resource type; the Implementation Guide spellings are mapped (PKG-02). */
export function canonicalResourceType(type: string): string {
  return Object.hasOwn(RESOURCE_TYPE_ALIASES, type)
    ? (RESOURCE_TYPE_ALIASES[type] as string)
    : type;
}

// ---- upgrade CP 3.0.0 -> 3.0.1 ---------------------------------------------------------------------

/** Schema file names of 3.0.0 and their 3.0.1 successors. */
const SCHEMA_RENAMES: ReadonlyArray<readonly [RegExp, string]> = [
  [/imsqtiv3p0_/g, 'imsqtiv3p0p1_'],
  [/imsqti_asiv3p0_v1p0\.xsd/g, 'imsqti_asiv3p0p1_v1p0.xsd'],
];

export interface UpgradeResult {
  readonly document: ManifestDocument;
  /** What was changed, for the problems list ("updated to 3.0.1", ADR 0006). */
  readonly messages: PackageMessage[];
}

/**
 * Brings a manifest to CP 3.0.1 (ADR 0006) on a copy: `schemaversion`, the schema locations, resource
 * types the Implementation Guide spells differently (PKG-02) and `cpext:variant` (ADR 0009: files
 * and resources stay, the relation goes). Every change is a message; a 3.0.1 manifest is returned
 * unchanged. The input document is not modified.
 */
export function upgradeManifest(
  doc: ManifestDocument,
  options: { foreignFileMetadata?: ForeignFileMetadataPolicy } = {},
): UpgradeResult {
  const messages: PackageMessage[] = [];
  const copy = structuredClone(doc);
  const root = copy.root;
  const info = (code: string, params: Record<string, string | number> = {}): void => {
    messages.push({ code, params, severity: 'info' });
  };

  // CP 3.0.1 wants `metadata` first, with `schema` and `schemaversion` in it (impl§6.1): a manifest
  // that arrives without them gets them, so what is written is valid.
  let md = cpChildren(root, 'metadata')[0];
  let added = false;
  if (!md) {
    md = cp('metadata');
    root.children.unshift(md);
    added = true;
  }
  if (cpChildren(md, 'schemaversion').length === 0) {
    const at = cpChildren(md, 'schema')[0];
    md.children.splice(at ? md.children.indexOf(at) + 1 : 0, 0, textEl('schemaversion', '3.0.1'));
    added = true;
  }
  if (cpChildren(md, 'schema').length === 0) {
    md.children.unshift(textEl('schema', 'QTI Package'));
    added = true;
  }
  if (added) info('cp.upgraded.metadata-added');

  const sv = schemaVersionElement(root);
  if (sv && textOf(sv).trim() !== '3.0.1') {
    const from = textOf(sv).trim();
    sv.children = [{ kind: 'text', value: '3.0.1' }];
    info('cp.upgraded.schemaversion', { from, to: '3.0.1' });
  }

  const loc = schemaLocationAttribute(root);
  if (loc) {
    let next = loc[1];
    for (const [re, to] of SCHEMA_RENAMES) next = next.replace(re, to);
    if (next !== loc[1]) {
      root.attributes[loc[0]] = next;
      info('cp.upgraded.schema-location');
    }
  }

  for (const r of getResources(root)) {
    const to = canonicalResourceType(r.type);
    if (to !== r.type) {
      r.element.attributes['type'] = to;
      info('cp.upgraded.resource-type', { resource: r.identifier, from: r.type, to });
    }
    if (r.variants.length > 0) {
      r.element.children = r.element.children.filter((c) => !r.variants.includes(c as XmlElement));
      messages.push({
        code: 'cp.variant-dropped',
        params: {
          resource: r.identifier,
          count: r.variants.length,
          ...droppedVariantValues(r.variants),
        },
        severity: 'warning',
      });
    }
  }
  handleForeignFileMetadata(root, options.foreignFileMetadata ?? 'report', messages);
  return { document: copy, messages };
}

/**
 * Namespaces the CP 3.0.1 schema imports. `file/metadata` is a strict wildcard ("any element from
 * another namespace, whose schema is imported"), so an element from any other namespace makes the
 * manifest invalid (impl§6.3, XSD `FileMetadataDType`, `grpStrict.any`).
 */
const FILE_METADATA_NAMESPACES: ReadonlySet<string> = new Set([
  LOM_NAMESPACE,
  CSM_NAMESPACE,
  QTI_METADATA_NAMESPACE,
  CP_EXTENSION_NAMESPACE,
  'http://www.w3.org/XML/1998/namespace',
]);

/** An element in `file/metadata` that the CP 3.0.1 schema cannot validate (its namespace is not imported). */
export interface ForeignFileMetadata {
  readonly resource: string;
  /** `file/@href`. */
  readonly path: string;
  /** `{namespace}name`. */
  readonly element: string;
  /** The `metadata` element that holds it, and the element itself. */
  readonly holder: XmlElement;
  readonly node: XmlElement;
}

/** The foreign elements in the `file/metadata` of the manifest, in document order. */
export function findForeignFileMetadata(root: XmlElement): ForeignFileMetadata[] {
  const out: ForeignFileMetadata[] = [];
  for (const r of getResources(root))
    for (const file of cpChildren(r.element, 'file'))
      for (const md of cpChildren(file, 'metadata'))
        for (const c of md.children)
          if (c.kind === 'element' && (c.ns === null || !FILE_METADATA_NAMESPACES.has(c.ns)))
            out.push({
              resource: r.identifier,
              path: file.attributes['href'] ?? '',
              element: c.ns === null ? c.name : `{${c.ns}}${c.name}`,
              holder: md,
              node: c,
            });
  return out;
}

/**
 * Takes the foreign elements out of `file/metadata` (the author's "Remove", ADR 0051: the editor
 * never drops one on its own). Changes the manifest in place; `only` limits it to some of
 * {@link findForeignFileMetadata}. Returns what was removed.
 */
export function removeForeignFileMetadata(
  root: XmlElement,
  only?: (f: ForeignFileMetadata) => boolean,
): ForeignFileMetadata[] {
  const hits = findForeignFileMetadata(root).filter((f) => only === undefined || only(f));
  for (const f of hits) f.holder.children = f.holder.children.filter((c) => c !== f.node);
  return hits;
}

/**
 * What to do on writing with a foreign element in `file/metadata`: `'report'` (default) keeps it and
 * reports an error `cp.file-metadata-foreign`, so that the caller blocks the export until the author
 * removes it (ADR 0051, ADR 0013); `'drop'` leaves it out of the written copy with a warning
 * `cp.file-metadata-dropped` (the model keeps it).
 */
export type ForeignFileMetadataPolicy = 'report' | 'drop';

function handleForeignFileMetadata(
  root: XmlElement,
  policy: ForeignFileMetadataPolicy,
  messages: PackageMessage[],
): void {
  for (const f of findForeignFileMetadata(root)) {
    messages.push({
      code: policy === 'drop' ? 'cp.file-metadata-dropped' : 'cp.file-metadata-foreign',
      params: { resource: f.resource, path: f.path, element: f.element },
      severity: policy === 'drop' ? 'warning' : 'error',
    });
    if (policy === 'drop') f.holder.children = f.holder.children.filter((c) => c !== f.node);
  }
}

/**
 * Whether `el` holds only elements, in the vocabularies of a manifest (CP, LOM, CSM, QTI metadata):
 * `pretty` may re-indent it. Elements that hold text, and foreign vocabularies, are left as they are.
 */
export function isManifestElementOnly(el: XmlElement): boolean {
  if (
    el.ns !== CP_NAMESPACE &&
    el.ns !== LOM_NAMESPACE &&
    el.ns !== CSM_NAMESPACE &&
    el.ns !== QTI_METADATA_NAMESPACE
  )
    return false;
  return (
    el.children.some((c) => c.kind === 'element') &&
    el.children.every((c) => c.kind !== 'text' || c.value.trim() === '')
  );
}

/**
 * What a dropped `cpext:variant` said (ADR 0015, aanvulling: the report names what is lost):
 * `variants` the variant identifiers, `variantOf` the resources they were variants of
 * (`identifierref`), `fields` the AfA DRD values (`accessForAllResource`, impl§6.6) as
 * `name=value; ...` in document order, so that the author can record them elsewhere.
 */
function droppedVariantValues(variants: readonly XmlElement[]): Record<string, string> {
  const ids: string[] = [];
  const of: string[] = [];
  const fields: string[] = [];
  const leaves = (el: XmlElement, into: string[]): void => {
    const sub = el.children.filter((c): c is XmlElement => c.kind === 'element');
    if (sub.length === 0) {
      const value = textOf(el).trim();
      if (value !== '') into.push(`${el.name}=${value}`);
    } else for (const c of sub) leaves(c, into);
  };
  const find = (el: XmlElement, name: string): XmlElement[] =>
    el.children
      .filter((c): c is XmlElement => c.kind === 'element')
      .flatMap((c) => (c.name === name ? [c] : find(c, name)));
  for (const v of variants) {
    const id = v.attributes['identifier'];
    if (id !== undefined) ids.push(id);
    const ref = v.attributes['identifierref'];
    if (ref !== undefined) of.push(ref);
    for (const drd of find(v, 'accessForAllResource')) leaves(drd, fields);
  }
  return { variants: ids.join(', '), variantOf: of.join(', '), fields: fields.join('; ') };
}

export interface WriteManifestOptions extends SerializeOptions {
  /** `'3.0.1'` (default) upgrades a copy (ADR 0006); `'preserve'` writes the document as read. */
  cpVersion?: '3.0.1' | 'preserve';
  /** Foreign elements in `file/metadata`; see {@link ForeignFileMetadataPolicy}. */
  foreignFileMetadata?: ForeignFileMetadataPolicy;
}

/** Canonical XML of a manifest, upgraded to CP 3.0.1 by default; the messages say what changed. */
export function writeManifest(
  doc: ManifestDocument,
  options: WriteManifestOptions = {},
): { xml: string; messages: PackageMessage[] } {
  const { cpVersion = '3.0.1', foreignFileMetadata, ...base } = options;
  const rest: SerializeOptions = { ...base, elementOnly: isManifestElementOnly };
  if (cpVersion === 'preserve') return { xml: serializeXml(doc, rest), messages: [] };
  const up = upgradeManifest(doc, foreignFileMetadata === undefined ? {} : { foreignFileMetadata });
  return { xml: serializeXml(up.document, rest), messages: up.messages };
}

// ---- builders ---------------------------------------------------------------------------------------

const cp = <N extends string>(
  name: N,
  attributes: Record<string, string> = {},
  children: XmlNode[] = [],
): CpElement<N> => ({
  kind: 'element',
  name,
  prefix: null,
  ns: CP_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

const textEl = (name: string, value: string): CpElement => cp(name, {}, [{ kind: 'text', value }]);

export interface NewManifest {
  /** `xs:ID`: no spaces, not starting with a digit. */
  identifier: string;
  /** `imscp:schema`, default `QTI Package`. */
  schema?:
    | 'QTI Package'
    | 'QTI Test Bank'
    | 'QTI Item Bank'
    | 'QTI Object Bank'
    | 'QTI Test'
    | 'QTI Section'
    | 'QTI Item';
}

/** An empty CP 3.0.1 manifest (no resources yet; `organizations` is empty, PKG-01). */
export function createManifest(init: NewManifest): ManifestDocument {
  const root = cp(
    'manifest',
    {
      identifier: init.identifier,
      'xsi:schemaLocation': `${CP_NAMESPACE} ${CP_301_SCHEMA_LOCATION}`,
    },
    [
      cp('metadata', {}, [
        textEl('schema', init.schema ?? 'QTI Package'),
        textEl('schemaversion', '3.0.1'),
      ]),
      cp('organizations'),
      cp('resources'),
    ],
  );
  root.namespaces = { '': CP_NAMESPACE, xsi: XSI_NAMESPACE };
  return { declaration: { version: '1.0', encoding: 'UTF-8' }, prologue: [], root, epilogue: [] };
}

/**
 * A package path as a URI reference for `resource/@href` and `file/@href` (`xs:anyURI`, ADR 0051 §4):
 * a space, `%` and the other characters a URI reference cannot hold are written as `%XX`; the name in
 * the zip does not change. {@link resolvePackagePath} reads it back.
 */
export function encodeHref(path: string): string {
  return path.replace(
    // eslint-disable-next-line no-control-regex -- control characters must be escaped too
    /[\u0000-\u0020"%<>\\^`{|}\u007f]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`,
  );
}

/**
 * The directory the `href`s are read against: the `xml:base` of the manifest, of `resources` and of the resource,
 * each resolved against the one before it as XML Base and RFC 3986 section 5.2.3 say (see {@link mergeBase}).
 * An absolute base comes back as it is: it is not a folder of the package.
 */
export function baseOf(manifest: XmlElement, resource?: XmlElement): string {
  const resources = manifest.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
  );
  return mergeBase([
    manifest.attributes['xml:base'],
    resources?.attributes['xml:base'],
    resource?.attributes['xml:base'],
  ]);
}

const dirOfPath = (p: string): string =>
  p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';

/** The relative reference from the document at `from` to the file at `target` (both package paths). */
export function relativeReference(from: string, target: string): string {
  // `from` may hold `..` and `.` (an `xml:base` such as `../items/`): the directory it names, normalised
  const a: string[] = [];
  for (const seg of dirOfPath(from).split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') a.pop();
    else a.push(seg);
  }
  const b = target.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].map(encodeURIComponent).join('/');
}

/**
 * The `href` that names the package path `path` for an element under `base` (the `xml:base` of the manifest,
 * of `resources` and of the resource): relative to it, so that reading it against the base gives `path` again.
 * Without a base it is the path itself, as a URI reference.
 */
export const hrefIn = (base: string, path: string): string =>
  base === '' || isAbsoluteReference(base) ? encodeHref(path) : relativeReference(`${base}x`, path);

export interface NewResource {
  identifier: string;
  type: string;
  href?: string;
  /** `file/@href` values; CP 3.0.1 requires at least one. */
  files: readonly string[];
  /** Identifiers of the resources this one depends on. */
  dependencies?: readonly string[];
  /** Elements for the resource's `metadata` (qtiMetadata, curriculum standards, LOM), in schema order. */
  metadata?: readonly XmlElement[];
}

/** Appends a resource to the manifest and declares the namespaces its metadata needs on the root. */
export function addResource(manifest: ManifestElement, init: NewResource): CpElement<'resource'> {
  // `href` and `files` are package paths; the new resource has no `xml:base` of its own, so they are written
  // relative to the base of the manifest and of `resources` (cp-3.0.1:imscp:resources/@xml:base)
  const at = baseOf(manifest);
  const attrs: Record<string, string> = { identifier: init.identifier, type: init.type };
  if (init.href !== undefined) attrs['href'] = hrefIn(at, init.href);
  const children: XmlNode[] = [];
  if (init.metadata && init.metadata.length > 0)
    children.push(cp('metadata', {}, [...init.metadata]));
  for (const f of init.files) children.push(cp('file', { href: hrefIn(at, f) }));
  for (const d of init.dependencies ?? []) children.push(cp('dependency', { identifierref: d }));
  const resource = cp('resource', attrs, children);
  let resources = cpChildren(manifest, 'resources')[0];
  if (!resources) {
    resources = cp('resources');
    manifest.children.push(resources);
  }
  resources.children.push(resource);
  return resource;
}
