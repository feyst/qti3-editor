/**
 * Pictures as files of the package (user test #6, lead decision option b): "Choose file…" puts the
 * bytes next to the item as `images/<name>` and the item points at them with a relative `src`. The
 * manifest is never written here: on save {@link packageDataWithMedia} hands the files to the cp
 * functions of `@qti3-editor/qti-model`, which list each picture as a `file` of the item resource,
 * or as a `webcontent` resource with dependencies when more items use it (ADR 0015).
 */
import {
  cp,
  parseXml,
  pictureFromObject,
  type PackageMessage,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { createPackageData, type PackageData } from '@qti3-editor/platform';
import { create } from 'zustand';

/** The folder of a package path, with its trailing slash; `''` at the root. */
const folderOf = (path: string): string =>
  path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';

/**
 * A file name that is safe as one segment of a package path: no folder part, no control
 * characters, no characters a zip or a file system refuses. Spaces stay (ADR 0051 point 4: the
 * reference is written with `%20`).
 */
export function safeFileName(name: string): string {
  const base = name.replace(/^.*[\\/]/, '');
  // eslint-disable-next-line no-control-regex -- control characters are exactly what goes
  const clean = base.replace(/[\u0000-\u001f<>:"|?*]/g, '-').replace(/^\.+/, '');
  return clean === '' ? 'picture' : clean;
}

/**
 * Where a chosen file goes: `<folder>/<name>` next to the item (`images/` for a picture,
 * `modules/` for a PCI module). A name that is taken gets `-2`,
 * `-3`, ... before its extension; an existing file is never overwritten (lead decision step 4).
 * Names that differ only in capitals count as taken (ADR 0051 point 4). `href` is the `src` to
 * write into the item, relative to it and percent-encoded.
 */
export function mediaPathFor(
  taken: Iterable<string>,
  itemPath: string,
  fileName: string,
  folderName = 'images',
): { path: string; href: string } {
  const used = new Set([...taken].map((p) => p.toLowerCase()));
  const name = safeFileName(fileName);
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  const folder = `${folderOf(itemPath)}${folderName}/`;
  for (let n = 1; ; n += 1) {
    const candidate = n === 1 ? name : `${stem}-${String(n)}${ext}`;
    const path = cp.normalisePackagePath(`${folder}${candidate}`) ?? `${folderName}/${candidate}`;
    if (!used.has(path.toLowerCase()))
      return { path, href: `${folderName}/${encodeURIComponent(candidate)}` };
  }
}

/** The paths of the files chosen per document, for what the screen shows (the Media count). */
export const useMediaStore = create<{
  chosen: Readonly<Record<string, readonly string[]>>;
  publish: (docId: string, paths: readonly string[]) => void;
}>((set) => ({
  chosen: {},
  publish: (docId, paths) => {
    set((s) => ({ chosen: { ...s.chosen, [docId]: paths } }));
  },
}));

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * A chosen file whose path holds another file in `data` (a new item saved into a package that was
 * opened after the choice): it gets a free name, and the item at `itemPath` follows.
 */
function apart(
  data: PackageData,
  itemPath: string,
  wanted: readonly (readonly [string, Uint8Array])[],
): { data: PackageData; wanted: (readonly [string, Uint8Array])[] } {
  const files = new Map(data.files.map((f) => [f.path.toLowerCase(), f]));
  const item = files.get(itemPath.toLowerCase());
  const scratch = cp.createPackage({ identifier: 'media' });
  if (item) scratch.files.set(itemPath, item.bytes);
  const taken = new Set([...files.keys(), ...wanted.map(([p]) => p.toLowerCase())]);
  const out = wanted.map(([path, bytes]) => {
    const there = files.get(path.toLowerCase());
    if (!there || sameBytes(there.bytes, bytes)) return [path, bytes] as const;
    const dot = path.lastIndexOf('.');
    const [stem, ext] =
      dot > path.lastIndexOf('/') ? [path.slice(0, dot), path.slice(dot)] : [path, ''];
    let to = `${stem}-2${ext}`;
    for (let n = 3; taken.has(to.toLowerCase()); n += 1) to = `${stem}-${String(n)}${ext}`;
    taken.add(to.toLowerCase());
    scratch.files.set(path, bytes);
    cp.renameFile(scratch, path, to);
    return [to, bytes] as const;
  });
  const written = scratch.files.get(itemPath);
  return {
    data:
      written && written !== item?.bytes
        ? createPackageData(
            data.files.map((f) => (f === item ? { path: f.path, bytes: written } : f)),
          )
        : data,
    wanted: out,
  };
}

/** The pictures chosen per document, kept until the document is saved and closed. */
export interface MediaShelf {
  /** Puts the bytes in as a new file; returns the `src` for the item. */
  add(
    docId: string,
    itemPath: string,
    fileName: string,
    bytes: Uint8Array,
    taken: Iterable<string>,
    folderName?: string,
  ): string;
  /** The chosen files of a document: package path to bytes. */
  files(docId: string): ReadonlyMap<string, Uint8Array>;
  /** Whether `path` was put on the shelf of the document (it stays known after it is taken off). */
  owns(docId: string, path: string): boolean;
  /** Puts a shelf file back (`bytes`) or takes it off (`null`): undo and redo of a picture. */
  set(docId: string, path: string, bytes: Uint8Array | null): void;
  forget(docId: string): void;
  /** Every chosen file of every document that is not in a package yet: names that are in use. */
  all(): ReadonlyMap<string, Uint8Array>;
}

export function createMediaShelf(): MediaShelf {
  const shelves = new Map<string, Map<string, Uint8Array>>();
  const known = new Map<string, Set<string>>();
  return {
    add(docId, itemPath, fileName, bytes, taken, folderName) {
      const shelf = shelves.get(docId) ?? new Map<string, Uint8Array>();
      shelves.set(docId, shelf);
      // Another document may have chosen another file of this name: the two must stay two. The same
      // file chosen twice keeps one name. A name a document had and undid is its own on redo.
      const others: string[] = [];
      for (const [id, names] of known)
        if (id !== docId)
          for (const name of names) {
            const there = shelves.get(id)?.get(name);
            if (!there || !sameBytes(there, bytes)) others.push(name);
          }
      const { path, href } = mediaPathFor(
        [...taken, ...shelf.keys(), ...others],
        itemPath,
        fileName,
        folderName,
      );
      shelf.set(path, bytes);
      const own = known.get(docId) ?? new Set<string>();
      own.add(path);
      known.set(docId, own);
      useMediaStore.getState().publish(docId, [...shelf.keys()]);
      return href;
    },
    files: (docId) => shelves.get(docId) ?? new Map(),
    all: () => new Map([...shelves.values()].flatMap((shelf) => [...shelf])),
    owns: (docId, path) => known.get(docId)?.has(path) ?? false,
    set(docId, path, bytes) {
      const shelf = shelves.get(docId) ?? new Map<string, Uint8Array>();
      shelves.set(docId, shelf);
      if (bytes) {
        shelf.set(path, bytes);
        known.set(docId, (known.get(docId) ?? new Set<string>()).add(path));
      } else shelf.delete(path);
      useMediaStore.getState().publish(docId, [...shelf.keys()]);
    },
    forget(docId) {
      shelves.delete(docId);
      known.delete(docId);
      useMediaStore.getState().publish(docId, []);
    },
  };
}

/**
 * The files to save when pictures were chosen: the package of `data` (or the one loose item in it)
 * with the pictures added and the manifest completed by `finalizePackage`. Only pictures the item at
 * `itemPath` still points at go in (one chosen and then replaced is left out, so no file is left
 * over: PKG-01). A picture never replaces a file that is there already. Without pictures `data` is
 * returned as it is.
 *
 * Save never drops a file (impl§6.2): a manifest that does not list the document gets its resource
 * first (`cp.ensureResource`), so the pictures become its files; a manifest that cannot be read
 * (a bare `<manifest/>`) stays as it is and the pictures are written next to the files.
 */
export function packageDataWithMedia(
  data: PackageData,
  itemPath: string,
  media: ReadonlyMap<string, Uint8Array>,
): { data: PackageData; messages: PackageMessage[] } {
  const item = data.files.find((f) => f.path === itemPath);
  if (media.size === 0 || !item) return { data, messages: [] };
  let used: string[];
  try {
    used = cp.documentReferences(
      parseXml(cp.bytesToText(item.bytes)),
      itemPath,
      (p) => media.has(p) || data.files.some((f) => f.path === p),
    ).media;
  } catch {
    return { data, messages: [] };
  }
  const chosen = [...media].filter(([path]) => used.includes(path));
  if (chosen.length === 0) return { data, messages: [] };
  const { data: own, wanted } = apart(data, itemPath, chosen);
  const { opened, messages } = cp.openPackageData(own);
  if (!opened) {
    // The package cannot be read as a package: nothing can be listed, but nothing is dropped.
    const have = new Set(own.files.map((f) => f.path));
    const more = wanted.filter(([path]) => !have.has(path));
    return {
      data: createPackageData([...own.files, ...more.map(([path, bytes]) => ({ path, bytes }))]),
      messages,
    };
  }
  cp.ensureResource(opened.package, itemPath);
  for (const [path, bytes] of wanted)
    if (!opened.package.files.has(path)) cp.addFile(opened.package, path, bytes);
  const written = cp.toPackageData(opened.package);
  return {
    data: createPackageData(written.data.files),
    messages: [...messages, ...written.messages],
  };
}

const MIME: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogg: 'audio/ogg',
  vtt: 'text/vtt',
};
/**
 * A package address as the author reads it: `images/river%20map%20%C3%A9.png` is
 * `images/river map é.png`. For what the screen says only; the address in the item stays encoded.
 * A part that is no valid escape, or holds an escaped slash, stays as it is.
 */
export const readablePath = (href: string): string =>
  href
    .split('/')
    .map((part) => {
      try {
        const read = decodeURIComponent(part);
        // An escaped slash would read as a folder that is not there.
        return read.includes('/') ? part : read;
      } catch {
        return part;
      }
    })
    .join('/');

/** Whether a package path is a media file (picture, sound, film, subtitles): what Media counts. */
export const isMediaPath = (path: string): boolean =>
  path.slice(path.lastIndexOf('.') + 1).toLowerCase() in MIME;
export const mimeOf = (path: string): string => {
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  // A PCI module is a script, not media: it is not in MIME, which also says what Media counts.
  if (extension === 'js') return 'text/javascript';
  return MIME[extension] ?? 'application/octet-stream';
};

/**
 * Turns an address in an item into one the screen can load (step 2 of the lead decision): a path
 * to a file of the package becomes a blob URL of its bytes; a URL, or a path to a file that is not
 * there, stays as it is. One blob URL per file and bytes; it is revoked when the bytes change.
 */
export function createMediaResolver(
  /** The item path of the shown document and the bytes of a package path, or nothing. */
  context: () => { itemPath: string; file: (path: string) => Uint8Array | undefined } | null,
): (src: string) => string {
  const urls = new Map<string, { bytes: Uint8Array; url: string }>();
  return (src) => {
    const at = context();
    if (!at) return src;
    const path = cp.resolvePackagePath(at.itemPath, src);
    const bytes = path === undefined ? undefined : at.file(path);
    if (path === undefined || !bytes) return src;
    const known = urls.get(path);
    if (known?.bytes === bytes) return known.url;
    if (known) URL.revokeObjectURL(known.url);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeOf(path) }));
    urls.set(path, { bytes, url });
    return url;
  };
}

/** The attributes that load a file, per element (HTML in the item body). An `object` is not among
 * them: see {@link withoutObjects}. */
const LOADS: ReadonlyArray<readonly [string, string]> = [
  ['img', 'src'],
  ['source', 'src'],
  ['track', 'src'],
  ['audio', 'src'],
  ['video', 'src'],
];

/**
 * The item XML for a player that loads files itself (the Citolab preview): every address of a
 * package file replaced by what {@link createMediaResolver} makes of it. The item that is saved is
 * never changed by this.
 */
export function withResolvedMedia(xml: string, resolve: (src: string) => string): string {
  return previewMedia(xml, resolve).xml;
}

/**
 * {@link withResolvedMedia}, and what {@link withoutObjects} did, with the files as the item has
 * them: the pictures written as `object` that the preview shows as `img`, and the other objects
 * of the package it does not show. The preview tells the author both.
 */
export function previewMedia(
  xml: string,
  resolve: (src: string) => string,
): { xml: string; pictures: string[]; objects: string[] } {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) return { xml, pictures: [], objects: [] };
  const pictures: string[] = [];
  const objects: string[] = [];
  let changed = withoutObjects(doc, resolve, pictures, objects);
  for (const [name, attr] of LOADS)
    for (const el of Array.from(doc.getElementsByTagNameNS('*', name))) {
      const value = el.getAttribute(attr);
      if (value === null || value === '') continue;
      const next = resolve(value);
      if (next !== value) {
        el.setAttribute(attr, next);
        changed = true;
      }
    }
  return { xml: changed ? new XMLSerializer().serializeToString(doc) : xml, pictures, objects };
}

/**
 * No `object` of the package loads in the preview (ADR 0071): as a `blob:` address it would get
 * the origin of the app, and a package could bring HTML or SVG with script in it. A picture as
 * `object` becomes the `img` QTI 3.0.1 asks for ({@link pictureFromObject}, info§5.68.5), which
 * then loads as any picture; any other `object` of the package loses its `data`, so the player
 * shows its fallback content. An address outside the package stays: it never gets the origin of
 * the app. Returns whether the document changed; the file of each picture it made an `img` goes
 * into `pictures`, that of each other object into `objects`.
 */
function withoutObjects(
  doc: Document,
  resolve: (src: string) => string,
  pictures: string[],
  objects: string[],
): boolean {
  let changed = false;
  for (const el of Array.from(doc.getElementsByTagNameNS('*', 'object'))) {
    const data = el.getAttribute('data');
    if (data === null || data === '' || resolve(data) === data) continue;
    const attributes: Record<string, string> = {};
    for (const a of Array.from(el.attributes)) attributes[a.name] = a.value;
    const children = Array.from(el.childNodes).map((n) =>
      n.nodeType === n.ELEMENT_NODE
        ? asElement(n.nodeName, {}, [])
        : { kind: 'text' as const, value: n.nodeType === n.TEXT_NODE ? (n.nodeValue ?? '') : '' },
    );
    const picture = pictureFromObject(asElement('object', attributes, children));
    if (picture) {
      const img = doc.createElementNS(el.namespaceURI, el.prefix ? `${el.prefix}:img` : 'img');
      img.setAttribute('src', picture.attributes['src'] ?? data);
      img.setAttribute('alt', picture.attributes['alt'] ?? '');
      // The other attributes as they were, namespaced ones (xml:lang) included.
      for (const a of Array.from(el.attributes))
        if (a.name !== 'data' && a.name !== 'type') img.setAttributeNode(a.cloneNode() as Attr);
      el.replaceWith(img);
      pictures.push(data);
    } else {
      el.removeAttribute('data');
      objects.push(data);
    }
    changed = true;
  }
  return changed;
}

const asElement = (
  name: string,
  attributes: Record<string, string>,
  children: XmlElement['children'],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: null,
  namespaces: {},
  attributes,
  children,
});
