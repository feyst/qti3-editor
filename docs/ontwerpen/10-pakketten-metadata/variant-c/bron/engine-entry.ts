// What the prototype uses from packages/qti-model, bundled by build.mjs. Reading, upgrading, building, writing and checking the
// package are the model's. The prototype has no manifest logic of its own, with one exception: the model has no function yet to
// rename or remove a file, so `renameFile` and `removeFile` below are written as a proposal for `cp/package.ts` (see rationale.md).
import type { XmlElement } from '../../../../../packages/qti-model/src/xml/nodes';
import { parseXml } from '../../../../../packages/qti-model/src/xml/parse';
import { serializeXml } from '../../../../../packages/qti-model/src/xml/serialize';
import {
  bytesToText,
  getResources,
  normalisePackagePath,
  resolvePackagePath,
  resourceFilePaths,
  textToBytes,
  type QtiPackage,
} from '../../../../../packages/qti-model/src/cp/index';

export { parseXml, serializeXml };
export { parseItem, parseStimulus, serializeItem, serializeStimulus, asiVersionOf } from '../../../../../packages/qti-model/src/item';
export {
  addFile,
  addItem,
  addResource,
  addStimulus,
  addTest,
  bytesToText,
  canonicalResourceType,
  checkPackage,
  cpVersionOf,
  createPackage,
  deriveQtiMetadata,
  documentReferences,
  finalizePackage,
  getResources,
  minimalLom,
  normalisePackagePath,
  readPackage,
  readQtiMetadata,
  refreshItemMetadata,
  resolvePackagePath,
  resourceFilePaths,
  textToBytes,
  upgradeManifest,
  writeManifest,
  writePackage,
} from '../../../../../packages/qti-model/src/cp/index';
export { validatePackage, checkSerializable, formatMessage } from '../../../../../packages/qti-model/src/validation/index';

// ---- proposal for cp/package.ts ------------------------------------------------------------------------------

const REF_ATTRIBUTES = new Set(['src', 'data', 'href', 'poster', 'primary-path', 'fallback-path', 'template-location']);
const isXmlPath = (p: string): boolean => /\.xml$/i.test(p);

function relativePath(fromDocument: string, target: string): string {
  const a = fromDocument.split('/').slice(0, -1);
  const b = target.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}

function walk(el: XmlElement, visit: (el: XmlElement) => void): void {
  visit(el);
  for (const c of el.children) if (c.kind === 'element') walk(c, visit);
}

/**
 * Renames or moves a file inside the package. Every reference to it moves along: attributes and `qti-file-href` in every XML
 * document of the package, and `resource/@href` and `file/@href` in the manifest. When the file is an XML document that changes
 * folder, its own relative references are rewritten so that they still point at the same files.
 * Returns the package paths of the documents that were changed.
 */
export function renameFile(pkg: QtiPackage, from: string, to: string): { documents: string[] } {
  const target = normalisePackagePath(to);
  const bytes = pkg.files.get(from);
  if (target === undefined || target === 'imsmanifest.xml') throw new Error('cp.unsafe-path');
  if (!bytes) throw new Error('cp.file-missing');
  if (pkg.files.has(target)) throw new Error('cp.file-exists');
  // keep the order of the files
  const entries = [...pkg.files].map(([p, b]) => [p === from ? target : p, b] as const);
  pkg.files.clear();
  for (const [p, b] of entries) pkg.files.set(p, b);
  const documents: string[] = [];
  for (const [path, content] of [...pkg.files]) {
    if (!isXmlPath(path)) continue;
    let doc;
    try {
      doc = parseXml(bytesToText(content));
    } catch {
      continue;
    }
    const was = path === target ? from : path;
    let changed = false;
    walk(doc.root, (el) => {
      for (const [name, value] of Object.entries(el.attributes)) {
        if (value === undefined || !REF_ATTRIBUTES.has(name)) continue;
        const resolved = resolvePackagePath(was, value);
        if (resolved === undefined) continue;
        const next = relativePath(path, resolved === from ? target : resolved);
        if (resolved === from || (path === target && next !== value && pkg.files.has(resolved))) {
          el.attributes[name] = next;
          changed = true;
        }
      }
      if (el.name === 'qti-file-href') {
        const text = el.children.map((c) => (c.kind === 'text' ? c.value : '')).join('').trim();
        if (resolvePackagePath(was, text) === from) {
          el.children = [{ kind: 'text', value: relativePath(path, target) }];
          changed = true;
        }
      }
    });
    if (changed) {
      pkg.files.set(path, textToBytes(serializeXml(doc)));
      documents.push(path);
    }
  }
  const root = pkg.manifest.root;
  for (const r of getResources(root)) {
    // xml:base is left alone: with a base the href is relative to it, and only an href that resolves to the file is rewritten
    const based = resourceFilePaths(root, { ...r, files: ['x'] })[0] ?? 'x';
    const base = based.slice(0, -1);
    const rewrite = (el: XmlElement): void => {
      const href = el.attributes['href'];
      if (href === undefined || resolvePackagePath(`${base}x`, href) !== from) return;
      el.attributes['href'] = target.startsWith(base) ? target.slice(base.length) : relativePath(`${base}x`, target);
    };
    rewrite(r.element);
    for (const c of r.element.children) if (c.kind === 'element' && c.name === 'file') rewrite(c);
  }
  return { documents };
}

/**
 * Takes a file out of the package: the bytes, its `file` entries, and a resource that has no file left, together with the
 * dependencies on that resource. References from documents are not touched (the caller decides; they become PKG-01).
 * Returns the identifiers of the resources that were removed.
 */
export function removeFile(pkg: QtiPackage, path: string): { resources: string[] } {
  pkg.files.delete(path);
  const root = pkg.manifest.root;
  const gone: string[] = [];
  const container = root.children.find((c): c is XmlElement => c.kind === 'element' && c.name === 'resources');
  for (const r of getResources(root)) {
    const paths = resourceFilePaths(root, r);
    if (!paths.includes(path)) continue;
    let i = 0;
    r.element.children = r.element.children.filter((c) => !(c.kind === 'element' && c.name === 'file' && paths[i++] === path));
    if (!r.element.children.some((c) => c.kind === 'element' && c.name === 'file') && container) {
      container.children = container.children.filter((c) => c !== r.element);
      gone.push(r.identifier);
    }
  }
  if (gone.length > 0) {
    for (const r of getResources(root)) {
      r.element.children = r.element.children.filter(
        (c) =>
          !(c.kind === 'element' && (c.name === 'dependency' || c.name === 'variant') && gone.includes(c.attributes['identifierref'] ?? '')),
      );
    }
  }
  return { resources: gone };
}
