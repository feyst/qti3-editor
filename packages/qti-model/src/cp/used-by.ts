import { descendants } from '../model';
import { parseXml } from '../xml/parse';
import type { XmlDocument } from '../xml/nodes';
import { bytesToText, documentReferences, normalisePackagePath, type QtiPackage } from './package';

/**
 * What the package sheet and the shared-text views count (ADR 0050): which items use a shared text,
 * a file or a companion material. One function, so that every view gives the same number.
 */

/** The documents of a package: parsed (`documents`, as the validator has them) or a {@link QtiPackage}. */
export type UsedByPackage =
  | QtiPackage
  | {
      readonly documents: ReadonlyMap<string, XmlDocument>;
      /** The files of the package, to know where a module path of a PCI points. */
      readonly files?: ReadonlyMap<string, Uint8Array>;
    };

/** What is used: a package path (a shared text, an image, a stylesheet...) or a kind of companion material. */
export type UsedByTarget = string | { readonly material: string };

export interface UsedBy {
  /** Package paths of the items that use the target, in package order, each once. */
  readonly items: readonly string[];
  readonly count: number;
}

const ITEM_ROOT = 'qti-assessment-item';
const STIMULUS_ROOT = 'qti-assessment-stimulus';

/**
 * The parsed documents of a package by path; files that are not well-formed XML are skipped. A
 * file is parsed once for as long as its bytes object is the same one: every edit of the package
 * puts new bytes in `pkg.files` (the model never changes the bytes of a file in place), so a stale
 * parse is not possible, and the sharing sheet, the register and the counts do not parse the
 * package again for every view. The returned documents must not be changed.
 */
const parsedBytes = new WeakMap<Uint8Array, XmlDocument | null>();

export function parsedDocuments(pkg: UsedByPackage): ReadonlyMap<string, XmlDocument> {
  if ('documents' in pkg) return pkg.documents;
  const out = new Map<string, XmlDocument>();
  for (const [path, bytes] of pkg.files) {
    if (!path.endsWith('.xml')) continue;
    let doc = parsedBytes.get(bytes);
    if (doc === undefined) {
      try {
        doc = parseXml(bytesToText(bytes));
      } catch {
        // not our concern here: the validator reports unreadable XML
        doc = null;
      }
      parsedBytes.set(bytes, doc);
    }
    if (doc) out.set(path, doc);
  }
  return out;
}

const referencesOf = new WeakMap<XmlDocument, Map<string, ReturnType<typeof documentReferences>>>();
/** `documentReferences` of a document at a path, computed once per document and path. */
function cachedReferences(
  doc: XmlDocument,
  path: string,
  has: (path: string) => boolean,
): ReturnType<typeof documentReferences> {
  const byPath = referencesOf.get(doc) ?? new Map<string, ReturnType<typeof documentReferences>>();
  referencesOf.set(doc, byPath);
  const found = byPath.get(path);
  if (found) return found;
  const made = documentReferences(doc, path, has);
  // Where a module path points depends on the files of the package: not kept.
  if (!made.modules) byPath.set(path, made);
  return made;
}

/** The companion material elements of an item (`qti-companion-materials-info` children), by name. */
export function materialsOf(doc: XmlDocument): string[] {
  const out: string[] = [];
  for (const info of descendants(doc.root, 'qti-companion-materials-info'))
    for (const c of info.children)
      if (c.kind === 'element' && !out.includes(c.name)) out.push(c.name);
  return out;
}

/**
 * The items that use `target`.
 *
 * - A path: the item points at it itself (a stimulus-ref, an image, a stylesheet, any file reference
 *   of `documentReferences`), or through a shared text it shows: what a stimulus uses, its items
 *   use too (the student sees it). Tests and sections are not items and do not count.
 * - `{ material }`: the item has that element (`qti-calculator`, `qti-rule`, ...) in its
 *   `qti-companion-materials-info`.
 */
export function usedBy(pkg: UsedByPackage, target: UsedByTarget): UsedBy {
  const docs = parsedDocuments(pkg);
  const { files } = pkg;
  const wanted = typeof target === 'string' ? normalisePackagePath(target) : undefined;
  const items: string[] = [];
  if (typeof target === 'string' && wanted === undefined) return { items, count: 0 };
  const refsOf = (path: string, doc: XmlDocument): Set<string> => {
    const r = cachedReferences(doc, path, (p) => files?.has(p) ?? false);
    return new Set([...r.documents, ...r.media]);
  };
  for (const [path, doc] of docs) {
    if (doc.root.name !== ITEM_ROOT) continue;
    let uses = false;
    if (typeof target !== 'string') uses = materialsOf(doc).includes(target.material);
    else if (wanted !== undefined) {
      const direct = refsOf(path, doc);
      uses = direct.has(wanted);
      if (!uses) {
        for (const ref of direct) {
          const shared = docs.get(ref);
          if (shared?.root.name === STIMULUS_ROOT && refsOf(ref, shared).has(wanted)) {
            uses = true;
            break;
          }
        }
      }
    }
    if (uses) items.push(path);
  }
  return { items, count: items.length };
}
