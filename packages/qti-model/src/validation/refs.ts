import type { XmlDocument, XmlElement } from '../xml/nodes';
import { attr, isQ, qDescendants } from './context';
import { isAbsoluteReference, mergeBase } from '../cp/xml-base';
import type { RuleContext } from './types';

/** Whether a reference points outside the package (a URL with a scheme, a network path, an anchor). */
export function isExternalReference(href: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(href) || href.startsWith('//') || href.startsWith('#');
}

/**
 * Resolves a relative reference against the package path of the referring file. Returns
 * `undefined` for external references, empty ones and references that climb out of the package.
 */
export function resolvePackagePath(
  documentPath: string | undefined,
  href: string,
): string | undefined {
  // an absolute `xml:base` makes every reference a reference to somewhere else
  if (documentPath !== undefined && isAbsoluteReference(documentPath)) return undefined;
  const bare = href.split('#')[0]?.split('?')[0]?.trim() ?? '';
  if (bare === '' || isExternalReference(bare) || bare.startsWith('/')) return undefined;
  const base = documentPath === undefined ? [] : documentPath.split('/').slice(0, -1);
  const out: string[] = [];
  // the directory part may hold `..` too (an `xml:base` such as `../items/`)
  for (const part of [...base, ...decodeURIComponent(bare).split('/')]) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (out.length === 0) return undefined;
      out.pop();
    } else out.push(part);
  }
  return out.join('/');
}

/** The package document a reference (`href`) of the current document points at, if known. */
export function resolveDocument(ctx: RuleContext, href: string): XmlDocument | undefined {
  const pkg = ctx.options.package;
  if (!pkg?.documents) return undefined;
  const path = resolvePackagePath(ctx.options.documentPath, href);
  return path === undefined ? undefined : pkg.documents.get(path);
}

export function resolveRefElement(ctx: RuleContext, ref: XmlElement): XmlDocument | undefined {
  const href = attr(ref, 'href');
  return href === undefined ? undefined : resolveDocument(ctx, href);
}

/**
 * The directory the `href`s of `resource` are read against: the `xml:base` of the manifest, of `resources` and of
 * the resource, each resolved against the one before it as RFC 3986 section 5.2.3 says
 * (cp-3.0.1:imscp:manifest/@xml:base, cp-3.0.1:imscp:resources/@xml:base, cp-3.0.1:imscp:resource/@xml:base).
 * `resources` is the parent of the resource, found from the manifest.
 */
export function resourceBase(manifest: XmlElement, resource: XmlElement): string {
  const parent = manifest.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' && c.name === 'resources' && c.children.includes(resource),
  );
  return mergeBase([
    manifest.attributes['xml:base'],
    parent?.attributes['xml:base'],
    resource.attributes['xml:base'],
  ]);
}

/** The `qti-assessment-item-ref` elements of a test or section document, in document order. */
export function itemRefElements(doc: XmlDocument): XmlElement[] {
  if (!isQ(doc.root, 'qti-assessment-test', 'qti-assessment-section')) return [];
  return [doc.root, ...qDescendants(doc.root)].filter((e) => isQ(e, 'qti-assessment-item-ref'));
}

/**
 * The identifiers of the references to each question of a package, by package path of the question:
 * read in every test and every section file, each identifier once. One reading for TEST-10 and the
 * PKG-08 fix (ADR 0069), so that they cannot see different lists.
 */
export function itemRefsByPath(
  documents: ReadonlyMap<string, XmlDocument>,
): Map<string, readonly string[]> {
  const out = new Map<string, string[]>();
  for (const [documentPath, doc] of documents) {
    for (const ref of itemRefElements(doc)) {
      const href = attr(ref, 'href');
      const id = attr(ref, 'identifier');
      const path = href === undefined ? undefined : resolvePackagePath(documentPath, href);
      if (path === undefined || id === undefined) continue;
      const known = out.get(path) ?? [];
      if (!known.includes(id)) out.set(path, [...known, id]);
    }
  }
  return out;
}
