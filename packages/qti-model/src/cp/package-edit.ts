import { QtiParseError } from '../errors';
import { parseStimulus } from '../item';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { serializeXml } from '../xml/serialize';
import { getResources, type PackageMessage, type ResourceInfo } from './manifest';
import {
  addStimulus,
  bytesToText,
  finalizePackage,
  normalisePackagePath,
  rebaseReferences,
  relativeReference,
  repointReferences,
  resolvePackagePath,
  retargetReference,
  textToBytes,
  type QtiPackage,
} from './package';
import { setLom, type MetadataOwner } from './metadata';

/**
 * Edits of a package for the package sheet (ADR 0050) and the packing list (ADR 0051): point to
 * another file, make a shared text, copy a shared text for one item, mark as a draft. (Renaming and
 * setting a field on many rows are in `filenames.ts` and `bulk.ts`.) Everything works on the
 * package in place (the caller clones first when it wants an undo step); every function reports in
 * `PackageMessage`s (`packageMessagesEn` has the English text).
 */

const msg = (
  code: string,
  severity: PackageMessage['severity'],
  params: Record<string, string | number> = {},
): PackageMessage => ({ code, severity, params });

const isQ = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && n.ns === QTI_ASI_NAMESPACE && (name === undefined || n.name === name);

function walk(el: XmlElement, visit: (e: XmlElement) => void): void {
  visit(el);
  for (const c of el.children) if (c.kind === 'element') walk(c, visit);
}

const dirOf = (p: string): string => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');
const baseName = (p: string): string => p.slice(dirOf(p).length);
const extOf = (name: string): string => {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i) : '';
};

const parseDoc = (pkg: QtiPackage, path: string): XmlDocument | undefined => {
  const bytes = pkg.files.get(path);
  if (!bytes) return undefined;
  try {
    return parseXml(bytesToText(bytes));
  } catch {
    return undefined;
  }
};
/**
 * The document of a file for reading only (the caller must not change it), parsed once per byte array:
 * a screen that suggests replacements for many broken references asks for every file each time, and a
 * package of hundreds of items would otherwise be parsed again for each of them.
 */
const readonlyDocs = new WeakMap<Uint8Array, XmlDocument | null>();
const readDoc = (pkg: QtiPackage, path: string): XmlDocument | undefined => {
  const bytes = pkg.files.get(path);
  if (!bytes) return undefined;
  const known = readonlyDocs.get(bytes);
  if (known !== undefined) return known ?? undefined;
  const doc = parseDoc(pkg, path);
  readonlyDocs.set(bytes, doc ?? null);
  return doc;
};
const writeDoc = (pkg: QtiPackage, path: string, doc: XmlDocument): void => {
  pkg.files.set(path, textToBytes(serializeXml(doc)));
};

// ---- 2. point to ------------------------------------------------------------------------------------------------

export interface ReplacementSuggestion {
  readonly path: string;
  /** 0 to 1. */
  readonly score: number;
  readonly reason: 'same-name-other-capitals' | 'similar-name' | 'similar-title';
}

const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/[\s._-]+/g, ' ')
    .trim();

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a === '' || b === '') return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j] ?? 0;
      row[j] = Math.min(
        (row[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = tmp;
    }
  }
  return 1 - (row[b.length] ?? 0) / Math.max(a.length, b.length);
}

/**
 * The files that look most like a broken reference (STIM-01, PKG-01; ADR 0050 decision 4, ADR 0051):
 * the same name in other capitals first, then a similar name or, for a document with a title, a
 * similar title. `kind` limits the candidates to stimuli, items, tests or other (non-XML) files.
 * Best first; at most `limit` (default 5); nothing below a score of 0.5.
 */
export function suggestReplacement(
  pkg: QtiPackage,
  brokenPath: string,
  options: { kind?: 'stimulus' | 'item' | 'test' | 'file' | 'any'; limit?: number } = {},
): ReplacementSuggestion[] {
  const kind = options.kind ?? 'any';
  const roots: Record<string, string> = {
    stimulus: 'qti-assessment-stimulus',
    item: 'qti-assessment-item',
    test: 'qti-assessment-test',
  };
  const brokenName = baseName(brokenPath);
  const brokenStem = norm(brokenName);
  const out: ReplacementSuggestion[] = [];
  for (const path of pkg.files.keys()) {
    if (path === brokenPath) continue;
    const isXml = /\.xml$/i.test(path);
    const doc = isXml ? readDoc(pkg, path) : undefined;
    if (kind === 'file' ? isXml : kind !== 'any' && doc?.root.name !== roots[kind]) continue;
    const name = baseName(path);
    let best: ReplacementSuggestion | undefined;
    if (name !== brokenName && name.toLowerCase() === brokenName.toLowerCase())
      best = { path, score: 1, reason: 'same-name-other-capitals' };
    else {
      const s = similarity(norm(name), brokenStem);
      if (s >= 0.5) best = { path, score: s * 0.95, reason: 'similar-name' };
    }
    const title = doc?.root.attributes['title'];
    if (title !== undefined) {
      const t = similarity(norm(title), brokenStem);
      if (t >= 0.5 && (!best || t * 0.9 > best.score))
        best = { path, score: t * 0.9, reason: 'similar-title' };
    }
    if (best) out.push(best);
  }
  return out
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, options.limit ?? 5);
}

/**
 * Makes the references to `from` (a file that need not exist: a broken reference) point at `to` in one
 * step, then brings the manifest in line: the resource of the document that refers gets its
 * `dependency` on the resource of `to` (PKG-03). Both files stay. With `document` only that document
 * changes ("Point to" on one place), else all documents.
 *
 * @returns the documents that changed and the messages of the finalisation.
 * @throws QtiParseError `cp.file-missing` when `to` is not in the package, `cp.unsafe-path`.
 */
export function pointReferences(
  pkg: QtiPackage,
  from: string,
  to: string,
  options: { document?: string } = {},
): { documents: string[]; messages: PackageMessage[] } {
  const target = normalisePackagePath(to);
  let documents: string[];
  if (options.document === undefined) documents = repointReferences(pkg, from, to).documents;
  else {
    if (target === undefined || target === '')
      throw new QtiParseError('cp.unsafe-path', { path: to });
    if (!pkg.files.has(target)) throw new QtiParseError('cp.file-missing', { path: target });
    const doc = parseDoc(pkg, options.document);
    documents = [];
    if (doc && retargetReference(doc, options.document, from, target) > 0) {
      writeDoc(pkg, options.document, doc);
      documents = [options.document];
    }
  }
  const messages = documents.length > 0 ? finalizePackage(pkg, { prune: false }) : [];
  return { documents, messages };
}

// ---- 3. make shared text, copy for one item -------------------------------------------------------------------

export interface MakeSharedTextOptions {
  /** The blocks that move, as indexes among the element children of `qti-item-body`. */
  readonly blocks: readonly number[];
  /** Package path of the new stimulus (e.g. `stimuli/text-1.xml`). */
  readonly path: string;
  readonly title: string;
  /** Identifier of the stimulus; default: from the file name, made unique. */
  readonly identifier?: string;
  /** Identifier of the `qti-assessment-stimulus-ref` in the item; default: the stimulus identifier. */
  readonly refIdentifier?: string;
  /**
   * Leave an empty placement element (`<div class="qti-shared-stimulus" data-stimulus-idref="<ref>"/>`,
   * impl§3.7.7, ADR 0040) where the first moved block stood, so the text shows there. Without it the
   * player decides where the text goes.
   */
  readonly place?: boolean;
}

export interface SharedTextResult {
  readonly ok: boolean;
  readonly stimulusPath?: string;
  readonly identifier?: string;
  readonly resource?: ResourceInfo;
  readonly messages: readonly PackageMessage[];
}

const ITEM_REF_ORDER = [
  'qti-companion-materials-info',
  'qti-stylesheet',
  'qti-catalog-info',
  'qti-item-body',
  'qti-response-processing',
  'qti-modal-feedback',
];

const ncName = (s: string): string => {
  const t = s.replace(/[^A-Za-z0-9_.-]/g, '-').replace(/^[^A-Za-z_]+/, '');
  return t === '' ? 'stimulus' : t;
};

function stimulusIdentifiers(pkg: QtiPackage): Set<string> {
  const ids = new Set<string>();
  for (const path of pkg.files.keys()) {
    if (!/\.xml$/i.test(path)) continue;
    const doc = parseDoc(pkg, path);
    if (doc?.root.name === 'qti-assessment-stimulus' && doc.root.attributes['identifier'])
      ids.add(doc.root.attributes['identifier']);
  }
  return ids;
}

const unique = (base: string, taken: ReadonlySet<string>): string => {
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${String(i)}`)) return `${base}-${String(i)}`;
};

const mkQ = (
  name: string,
  attributes: Record<string, string> = {},
  children: XmlNode[] = [],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

function insertStimulusRef(item: XmlElement, ref: XmlElement): void {
  let at = item.children.length;
  const first = item.children.findIndex(
    (c) => c.kind === 'element' && ITEM_REF_ORDER.includes(c.name),
  );
  if (first >= 0) at = first;
  item.children.splice(at, 0, ref);
}

/** Attributes that hold an id or a list of ids (HTML/ARIA IDREF attributes). */
const ID_REFERENCES = [
  'aria-describedby',
  'aria-labelledby',
  'aria-controls',
  'aria-owns',
  'aria-flowto',
  'aria-details',
  'aria-activedescendant',
  'headers',
  'for',
];

const idsOf = (roots: readonly XmlElement[]): Set<string> => {
  const out = new Set<string>();
  for (const r of roots)
    walk(r, (e) => {
      const v = e.attributes['id'];
      if (v !== undefined && v !== '') out.add(v);
    });
  return out;
};

const idReferencesOf = (roots: readonly XmlElement[]): Set<string> => {
  const out = new Set<string>();
  for (const r of roots)
    walk(r, (e) => {
      for (const a of ID_REFERENCES)
        for (const t of (e.attributes[a] ?? '').split(/\s+/)) if (t !== '') out.add(t);
      const href = e.attributes['href'];
      if (e.name === 'a' && href?.startsWith('#') === true && href.length > 1)
        out.add(decodeURIComponent(href.slice(1)));
    });
  return out;
};

/** An id defined on one side of the cut and referenced from the other (IDREF-01 per document). */
function crossingId(moved: readonly XmlElement[], rest: readonly XmlElement[]): string | undefined {
  const movedIds = idsOf(moved);
  const restIds = idsOf(rest);
  for (const r of idReferencesOf(rest)) if (movedIds.has(r)) return r;
  for (const r of idReferencesOf(moved)) if (restIds.has(r)) return r;
  return undefined;
}

/**
 * "Make shared text" (ADR 0050): blocks of an item become a stimulus. The blocks move; the stimulus
 * takes along the glossary entries (`qti-catalog` with the `id`s that the blocks use through
 * `data-catalog-idref`, so CAT-01 does not arise) and the style sheets of the item; relative
 * references (images, style sheets, catalog files) are rewritten for the new folder. The item gets a
 * `qti-assessment-stimulus-ref` and its resource a `dependency` on the new one (STIM-01, PKG-03);
 * the media move to the resources that use them. A catalog that the item no longer uses leaves it.
 * The language is copied from the item only when it has one (ADR 0038). With `place: true` an empty
 * placement element (`data-stimulus-idref`, ADR 0040) takes the place of the first moved block.
 *
 * What `qti-stimulus-body` allows (ADR 0050 §7: HTML blocks, MathML, audio, video, `xi:include`);
 * blocks with interactions, feedback, template or rubric elements are refused: `cp.shared-text-not-allowed`.
 * Also refused: a block with a placement (`data-stimulus-idref`, `cp.shared-text-placement`) and a block whose `id`
 * is referenced from the part that stays, or the other way round (`cp.shared-text-id-referenced`, IDREF-01).
 * Other refusals: `cp.item-unreadable`, `cp.blocks-invalid`, `cp.file-exists`, `cp.unsafe-path`.
 * Nothing changes when `ok` is false.
 */
export function makeSharedText(
  pkg: QtiPackage,
  itemPath: string,
  options: MakeSharedTextOptions,
): SharedTextResult {
  const fail = (m: PackageMessage): SharedTextResult => ({ ok: false, messages: [m] });
  const path = normalisePackagePath(options.path);
  if (path === undefined || path === '')
    return fail(msg('cp.unsafe-path', 'error', { path: options.path }));
  if (pkg.files.has(path)) return fail(msg('cp.file-exists', 'error', { path }));
  const doc = parseDoc(pkg, itemPath);
  const body = doc?.root.children.find((c): c is XmlElement => isQ(c, 'qti-item-body'));
  if (!doc || doc.root.name !== 'qti-assessment-item' || !body)
    return fail(msg('cp.item-unreadable', 'error', { path: itemPath }));
  const blocks = body.children.filter((c): c is XmlElement => c.kind === 'element');
  const picked = [...new Set(options.blocks)].sort((a, b) => a - b).map((i) => blocks[i]);
  if (picked.length === 0 || picked.some((b) => b === undefined))
    return fail(msg('cp.blocks-invalid', 'error', { path: itemPath }));
  const moved = picked as XmlElement[];
  for (const b of moved) {
    let bad: string | undefined;
    walk(b, (e) => {
      if (bad === undefined && e.ns === QTI_ASI_NAMESPACE && e.name.startsWith('qti-'))
        bad = e.name;
    });
    if (bad !== undefined)
      return fail(msg('cp.shared-text-not-allowed', 'error', { element: bad }));
  }
  // a placement (ADR 0040) means nothing in a stimulus, and ids must not be referenced across the cut
  for (const b of moved) {
    let placement: string | undefined;
    walk(b, (e) => {
      placement ??= e.attributes['data-stimulus-idref'];
    });
    if (placement !== undefined)
      return fail(msg('cp.shared-text-placement', 'error', { reference: placement }));
  }
  const rest = [...doc.root.children.filter((c) => c !== body), ...body.children].filter(
    (c): c is XmlElement => c.kind === 'element' && !moved.includes(c),
  );
  const crossing = crossingId(moved, rest);
  if (crossing !== undefined)
    return fail(msg('cp.shared-text-id-referenced', 'error', { id: crossing }));
  // identifiers
  const taken = stimulusIdentifiers(pkg);
  const identifier =
    options.identifier ?? unique(ncName(baseName(path).replace(/\.[^.]*$/, '')), taken);
  if (taken.has(identifier)) return fail(msg('cp.identifier-exists', 'error', { identifier }));
  const refIdentifier = options.refIdentifier ?? identifier;
  if (
    doc.root.children.some(
      (c) => isQ(c, 'qti-assessment-stimulus-ref') && c.attributes['identifier'] === refIdentifier,
    )
  )
    return fail(msg('cp.identifier-exists', 'error', { identifier: refIdentifier }));

  // the blocks leave the item
  const movedSet = new Set<XmlNode>(moved);
  const placement = mkQ('div', {
    class: 'qti-shared-stimulus',
    'data-stimulus-idref': refIdentifier,
  });
  const first = moved[0];
  body.children = body.children.flatMap((c) =>
    c === first && options.place === true ? [placement] : movedSet.has(c) ? [] : [c],
  );
  // glossary entries that the moved blocks use
  const idrefs = (roots: readonly XmlElement[]): Set<string> => {
    const out = new Set<string>();
    for (const r of roots)
      walk(r, (e) => {
        const v = e.attributes['data-catalog-idref'];
        if (v !== undefined && v !== '') out.add(v);
      });
    return out;
  };
  const used = idrefs(moved);
  const info = doc.root.children.find((c): c is XmlElement => isQ(c, 'qti-catalog-info'));
  const catalogs = (info?.children ?? []).filter(
    (c): c is XmlElement => isQ(c, 'qti-catalog') && used.has(c.attributes['id'] ?? ''),
  );
  const stillUsed = idrefs(
    doc.root.children.filter(
      (c): c is XmlElement => c.kind === 'element' && c.name !== 'qti-catalog-info',
    ),
  );
  if (info) {
    info.children = info.children.filter(
      (c) =>
        !(
          isQ(c, 'qti-catalog') &&
          catalogs.includes(c) &&
          !stillUsed.has(c.attributes['id'] ?? '')
        ),
    );
    if (!info.children.some((c) => c.kind === 'element'))
      doc.root.children = doc.root.children.filter((c) => c !== info);
  }
  const sheets = doc.root.children.filter((c): c is XmlElement => isQ(c, 'qti-stylesheet'));

  // the stimulus
  const lang = doc.root.attributes['xml:lang'];
  const root = mkQ('qti-assessment-stimulus', {
    identifier,
    title: options.title,
    ...(lang !== undefined ? { 'xml:lang': lang } : {}),
    ...(doc.root.attributes['xsi:schemaLocation'] !== undefined
      ? { 'xsi:schemaLocation': doc.root.attributes['xsi:schemaLocation'] }
      : {}),
  });
  root.namespaces = { ...doc.root.namespaces };
  root.children = [
    ...sheets.map((s) => structuredClone(s)),
    mkQ('qti-stimulus-body', {}, moved),
    ...(catalogs.length > 0
      ? [
          mkQ(
            'qti-catalog-info',
            {},
            catalogs.map((c) => structuredClone(c)),
          ),
        ]
      : []),
  ];
  rebaseReferences(root, itemPath, path, (p) => pkg.files.has(p));
  const stimulus = parseStimulus(
    serializeXml({
      declaration: { version: '1.0', encoding: 'UTF-8' },
      prologue: [],
      root,
      epilogue: [],
    }),
  );
  const resource = addStimulus(pkg, stimulus, { path });
  insertStimulusRef(
    doc.root,
    mkQ('qti-assessment-stimulus-ref', {
      identifier: refIdentifier,
      href: relativeReference(itemPath, path),
      title: options.title,
    }),
  );
  writeDoc(pkg, itemPath, doc);
  return { ok: true, stimulusPath: path, identifier, resource, messages: finalizePackage(pkg) };
}

/**
 * "Only in this item: make a copy" (ADR 0050): the item gets its own copy of the shared text it
 * shows through the `qti-assessment-stimulus-ref` `refIdentifier`; other items keep the original.
 * The copy is a stimulus with a new identifier and its own resource; the item's reference and
 * dependency move to it. Without `path` the copy is `<name>-copy.xml` in the folder of the original.
 * Not copied: the LOM of the original resource.
 */
export function copyStimulusForItem(
  pkg: QtiPackage,
  itemPath: string,
  refIdentifier: string,
  options: { path?: string; title?: string } = {},
): SharedTextResult {
  const fail = (m: PackageMessage): SharedTextResult => ({ ok: false, messages: [m] });
  const item = parseDoc(pkg, itemPath);
  const ref = item?.root.children.find(
    (c): c is XmlElement =>
      isQ(c, 'qti-assessment-stimulus-ref') && c.attributes['identifier'] === refIdentifier,
  );
  if (!item || !ref) return fail(msg('cp.item-unreadable', 'error', { path: itemPath }));
  const source = resolvePackagePath(itemPath, ref.attributes['href'] ?? '');
  const sdoc = source === undefined ? undefined : parseDoc(pkg, source);
  if (source === undefined || !sdoc || sdoc.root.name !== 'qti-assessment-stimulus')
    return fail(
      msg('cp.file-missing', 'error', {
        resource: '',
        path: source ?? ref.attributes['href'] ?? '',
      }),
    );
  let path = options.path === undefined ? undefined : normalisePackagePath(options.path);
  if (options.path !== undefined && (path === undefined || path === ''))
    return fail(msg('cp.unsafe-path', 'error', { path: options.path }));
  if (path === undefined) {
    const name = baseName(source);
    const ext = extOf(name);
    const stem = ext === '' ? name : name.slice(0, -ext.length);
    let n = 1;
    do {
      path = `${dirOf(source)}${stem}-copy${n > 1 ? `-${String(n)}` : ''}${ext}`;
      n++;
    } while (pkg.files.has(path));
  } else if (pkg.files.has(path)) return fail(msg('cp.file-exists', 'error', { path }));
  const taken = stimulusIdentifiers(pkg);
  const identifier = unique(`${sdoc.root.attributes['identifier'] ?? 'stimulus'}-copy`, taken);
  sdoc.root.attributes['identifier'] = identifier;
  if (options.title !== undefined) sdoc.root.attributes['title'] = options.title;
  rebaseReferences(sdoc.root, source, path, (p) => pkg.files.has(p));
  const stimulus = parseStimulus(serializeXml(sdoc));
  const resource = addStimulus(pkg, stimulus, { path });
  ref.attributes['href'] = relativeReference(itemPath, path);
  // the ref takes over the title of its stimulus (§4.3): a new title is the title of the ref too
  if (options.title !== undefined) ref.attributes['title'] = options.title;
  writeDoc(pkg, itemPath, item);
  return { ok: true, stimulusPath: path, identifier, resource, messages: finalizePackage(pkg) };
}

// ---- 4. draft -----------------------------------------------------------------------------------------------------------

/** `lifeCycle/status = draft` for the owners ("Mark as a draft"; ADR 0051 decision 5). */
export function markAsDraft(
  pkg: QtiPackage,
  owners: readonly MetadataOwner[] | 'all-resources' = 'all-resources',
): PackageMessage[] {
  const list: MetadataOwner[] =
    owners === 'all-resources'
      ? getResources(pkg.manifest.root).map((r) => ({ resource: r.identifier }))
      : [...owners];
  return list.flatMap((o) => setLom(pkg, o, { status: 'draft' }));
}
