import {
  cp,
  parseXml,
  type PackageInfo,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { itemName } from '../documentTitle';

/**
 * The index of the packing list (ADR 0051): one line per file of the package, sorted into five
 * groups, with who uses it and what it uses. Pure: it only reads the package. Computed once per
 * change, so that every part of the page (lines, problems, properties) gives the same numbers.
 */

export type LineKind =
  | 'item'
  | 'test'
  | 'stimulus'
  | 'picture'
  | 'media'
  | 'style'
  | 'section'
  | 'labelfile'
  | 'results'
  | 'outcomes'
  | 'template'
  | 'file';

export type GroupId = 'questions' | 'tests' | 'shared' | 'media' | 'other';
export const GROUPS: readonly GroupId[] = ['questions', 'tests', 'shared', 'media', 'other'];

/** The group a kind belongs to (the five groups of Contents). */
export const GROUP_OF: Readonly<Record<LineKind, GroupId>> = {
  item: 'questions',
  test: 'tests',
  stimulus: 'shared',
  picture: 'media',
  media: 'media',
  style: 'other',
  section: 'other',
  labelfile: 'other',
  results: 'other',
  outcomes: 'other',
  template: 'other',
  file: 'other',
};

export interface Line {
  /** Package path (the line's identity). */
  readonly path: string;
  readonly name: string;
  /** Folder without a trailing slash; `''` at the top. */
  readonly folder: string;
  readonly kind: LineKind;
  readonly group: GroupId;
  /** The title of a question, test or shared text; the file name for any other file. */
  readonly title: string;
  /** The resource that has this file as its own (`href`): the owner of its label. */
  readonly resource: string | undefined;
  /** Paths of the documents that use this file (a question's picture, a test's question...). */
  readonly users: readonly string[];
  /** Paths this document points at (files that are in the package or not). */
  readonly uses: readonly string[];
  /** `lifeCycle/status` is `draft`. */
  readonly draft: boolean;
  /** Learning goals of the label. */
  readonly goals: number;
  /** The bytes, for the size and the preview. */
  readonly size: number;
  /** A resource of type `imsqti_*` etc. as written in the manifest (the canonical name). */
  readonly resourceType: string | undefined;
  /** CP 3.0.0: this file is another version (a variant) of `path`, described by `afa` (ADR 0015). */
  readonly variantOf: { readonly path: string; readonly afa: readonly string[] } | undefined;
  /** CP 3.0.0: the files that are other versions of this one. */
  readonly variants: readonly { readonly path: string; readonly afa: readonly string[] }[];
}

export interface PackageIndex {
  readonly lines: readonly Line[];
  readonly byPath: ReadonlyMap<string, Line>;
  /** Parsed QTI documents (questions, tests, shared texts, sections) by path. */
  readonly docs: ReadonlyMap<string, XmlDocument>;
  /** The package as the validation layer takes it. */
  readonly info: PackageInfo;
  /** Resource identifier by the path of the file it owns. */
  readonly ownerOf: ReadonlyMap<string, string>;
  /** Every folder of the package, sorted. */
  readonly folders: readonly string[];
}

const elementKids = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

/** The AfA description of a `cpext:variant`, as "name = value" (ADR 0015: read, shown, not written). */
export function afaOf(variant: XmlElement): string[] {
  const out: string[] = [];
  const walk = (el: XmlElement): void => {
    for (const c of elementKids(el)) {
      const text = c.children
        .map((n) => (n.kind === 'text' ? n.value : ''))
        .join('')
        .trim();
      if (c.ns === cp.AFA_DRD_NAMESPACE && elementKids(c).length === 0 && text !== '')
        out.push(`${c.name} = ${text}`);
      else walk(c);
    }
  };
  walk(variant);
  return out;
}

export const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
export const folderOf = (path: string): string =>
  path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
export const extOf = (path: string): string => {
  const m = /\.([A-Za-z0-9]+)$/.exec(path);
  return m?.[1]?.toLowerCase() ?? '';
};

const PICTURES = new Set(['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp', 'avif']);
const MEDIA = new Set(['mp3', 'wav', 'ogg', 'oga', 'm4a', 'mp4', 'webm', 'ogv', 'mov', 'vtt']);

export const isPictureFile = (path: string): boolean => PICTURES.has(extOf(path));
export const isMediaFile = (path: string): boolean => MEDIA.has(extOf(path));

const ROOT_KIND: Readonly<Record<string, LineKind>> = {
  'qti-assessment-item': 'item',
  'qti-assessment-test': 'test',
  'qti-assessment-stimulus': 'stimulus',
  'qti-assessment-section': 'section',
};

const TYPE_KIND: Readonly<Record<string, LineKind>> = {
  imsqti_section_xmlv3p0: 'section',
  imsqti_resprocessing_xmlv3p0: 'template',
  imsqti_rptemplate_xmlv3p0: 'template',
  imsqti_outcomes_xmlv3p0: 'outcomes',
  'qtiusagedata/xml': 'results',
  'resourcemetadata/xml': 'labelfile',
  'resourceextmetadata/xml': 'labelfile',
  css2: 'style',
  css3: 'style',
};

/**
 * A document is parsed once per byte array: a file that an edit did not touch keeps its bytes, so it
 * keeps its document object, and the incremental Checkup (`createCheckupValidator`) validates only
 * what changed.
 */
const parsed = new WeakMap<Uint8Array, XmlDocument | null>();
const parse = (bytes: Uint8Array): XmlDocument | undefined => {
  const known = parsed.get(bytes);
  if (known !== undefined) return known ?? undefined;
  let doc: XmlDocument | undefined;
  try {
    doc = parseXml(cp.bytesToText(bytes));
  } catch {
    doc = undefined;
  }
  parsed.set(bytes, doc ?? null);
  return doc;
};

/** What a QTI document points at, as package paths (documents and files). */
function referencesOf(doc: XmlDocument, path: string, pkg: cp.QtiPackage): string[] {
  const r = cp.documentReferences(doc, path, (p) => pkg.files.has(p));
  return [...r.documents, ...r.media];
}

export function indexPackage(pkg: cp.QtiPackage): PackageIndex {
  const root = pkg.manifest.root;
  const resources = cp.getResources(root);
  const ownerOf = new Map<string, string>();
  const typeOf = new Map<string, string>();
  for (const r of resources) {
    const own = cp.resourceFilePaths(root, {
      ...r,
      files: r.href === undefined ? r.files : [r.href],
    });
    const first = own[0];
    if (first !== undefined && !ownerOf.has(first)) {
      ownerOf.set(first, r.identifier);
      typeOf.set(first, cp.canonicalResourceType(r.type));
    }
  }
  const docs = new Map<string, XmlDocument>();
  const kindOfPath = new Map<string, LineKind>();
  for (const [path, bytes] of pkg.files) {
    const ext = extOf(path);
    if (ext === 'xml') {
      const doc = parse(bytes);
      const byRoot = doc ? ROOT_KIND[doc.root.name] : undefined;
      if (doc && byRoot) {
        docs.set(path, doc);
        kindOfPath.set(path, byRoot);
        continue;
      }
      const isLom = doc?.root.ns === cp.LOM_NAMESPACE && doc.root.name === 'lom';
      kindOfPath.set(path, TYPE_KIND[typeOf.get(path) ?? ''] ?? (isLom ? 'labelfile' : 'file'));
    } else if (ext === 'css') kindOfPath.set(path, 'style');
    else if (PICTURES.has(ext)) kindOfPath.set(path, 'picture');
    else if (MEDIA.has(ext)) kindOfPath.set(path, 'media');
    else kindOfPath.set(path, TYPE_KIND[typeOf.get(path) ?? ''] ?? 'file');
  }

  // Who uses what: the references of the items, tests and shared texts, inverted. A shared text's
  // files count for its items too (the student sees them), like `cp.usedBy`.
  const uses = new Map<string, string[]>();
  for (const [path, doc] of docs) uses.set(path, referencesOf(doc, path, pkg));
  const users = new Map<string, string[]>();
  const addUser = (target: string, user: string): void => {
    const list = users.get(target) ?? [];
    if (!list.includes(user)) list.push(user);
    users.set(target, list);
  };
  for (const [path, refs] of uses) {
    for (const ref of refs) {
      addUser(ref, path);
      // an item shows a shared text: what that text uses, the item uses too
      if (kindOfPath.get(path) === 'item' && kindOfPath.get(ref) === 'stimulus')
        for (const deeper of uses.get(ref) ?? []) addUser(deeper, path);
    }
  }
  // A file a test's section file lists is used by that test as well: nothing more to add here.

  // CP 3.0.0 variants: the file of the target resource is another version of the file of the source.
  const variantOf = new Map<string, { path: string; afa: string[] }>();
  const variantsOf = new Map<string, { path: string; afa: string[] }[]>();
  const pathOfResource = (id: string): string | undefined => {
    for (const [p, rid] of ownerOf) if (rid === id) return p;
    return undefined;
  };
  for (const r of resources) {
    const from = pathOfResource(r.identifier);
    if (from === undefined) continue;
    for (const v of r.variants) {
      const to = pathOfResource(v.attributes['identifierref'] ?? '');
      if (to === undefined) continue;
      const afa = afaOf(v);
      variantOf.set(to, { path: from, afa });
      variantsOf.set(from, [...(variantsOf.get(from) ?? []), { path: to, afa }]);
    }
  }

  const lines: Line[] = [];
  for (const [path, bytes] of pkg.files) {
    const kind = kindOfPath.get(path) ?? 'file';
    const doc = docs.get(path);
    const resource = ownerOf.get(path);
    const owner = resource === undefined ? undefined : { resource };
    const status = owner ? cp.readLomRecords(pkg, owner)[0]?.fields.status : undefined;
    const goals = owner ? (cp.readCurriculumStandards(pkg, owner)?.goals.length ?? 0) : 0;
    lines.push({
      path,
      name: baseName(path),
      folder: folderOf(path),
      kind,
      group: GROUP_OF[kind],
      // By its title; an item without one by its first line of text, else "Untitled item", as in
      // the tree (documentTitle.ts); never its file name.
      title:
        doc?.root.attributes['title'] || (kind === 'item' && doc ? itemName(doc) : baseName(path)),
      resource,
      users: users.get(path) ?? [],
      uses: uses.get(path) ?? [],
      draft: status === 'draft',
      goals,
      size: bytes.length,
      resourceType: typeOf.get(path),
      variantOf: variantOf.get(path),
      variants: variantsOf.get(path) ?? [],
    });
  }
  lines.sort(
    (a, b) =>
      GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.path.localeCompare(b.path, 'en'),
  );
  const folders = new Set<string>();
  for (const l of lines) {
    let f = l.folder;
    while (f) {
      folders.add(f);
      f = folderOf(f);
    }
  }
  return {
    lines,
    byPath: new Map(lines.map((l) => [l.path, l])),
    docs,
    info: {
      entries: [cp.MANIFEST_PATH, ...pkg.files.keys()],
      manifest: pkg.manifest,
      documents: docs,
      texts: cp.resolutionTexts(pkg.files, docs),
    },
    ownerOf,
    folders: [...folders].sort(),
  };
}

/** The companion materials of an item, by element name (for the properties of the line). */
export const materialsOfItem = (doc: XmlDocument | undefined): string[] =>
  doc ? cp.materialsOf(doc) : [];

/** A short, plain name for the kind of a line. */
export const KIND_KEYS: Readonly<Record<LineKind, string>> = {
  item: 'kind.item',
  test: 'kind.test',
  stimulus: 'kind.stimulus',
  picture: 'kind.picture',
  media: 'kind.media',
  style: 'kind.style',
  section: 'kind.section',
  labelfile: 'kind.labelfile',
  results: 'kind.results',
  outcomes: 'kind.outcomes',
  template: 'kind.template',
  file: 'kind.file',
};

export type { XmlElement };
