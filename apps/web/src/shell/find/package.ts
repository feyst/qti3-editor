import {
  cp,
  findInDocument,
  replaceMatches,
  serializeXml,
  type FindOptions,
} from '@qti3-editor/qti-model';
import { createPackageData } from '@qti3-editor/platform';
import type { PackageEditHost } from '../package/applyEdit';
import { indexPackage } from '../package/lines';
import type { PackageHit } from './model';

/**
 * Find in the whole package (docs/ontwerpen/find-replace/rationale.md §6; model: ADR 0061 §5).
 * The package is searched as the author has it now: a question open in a tab takes part with
 * what was typed there (ADR 0062 §2d), every other document as it was last saved.
 */
export function packageAsTabsHaveIt(
  host: PackageEditHost,
  docs: readonly { id: string }[],
): cp.QtiPackage | null {
  const saved = host.packageData();
  if (!saved) return null;
  const overlay = new Map(saved.files.map((f) => [f.path, f]));
  let open = false;
  for (const d of docs) {
    if (!host.inOpenPackage(d.id)) continue;
    const path = host.pathOfDoc(d.id);
    const bytes = overlay.has(path) ? (host.openFile?.(d.id) ?? null) : null;
    if (!bytes) continue;
    overlay.set(path, { path, bytes });
    open = true;
  }
  const data = open ? createPackageData([...overlay.values()]) : saved;
  return cp.openPackageData(data).opened?.package ?? null;
}

/**
 * The results in every question, test, section and shared text of the package, document by
 * document in the order of the package. Within a document a correct answer comes last: it is not
 * on the page (the order the bar walks one question in).
 */
export function searchPackage(
  pkg: cp.QtiPackage,
  query: string,
  options: FindOptions,
): PackageHit[] {
  if (query === '') return [];
  const index = indexPackage(pkg);
  const hits: PackageHit[] = [];
  for (const [path, doc] of index.docs) {
    const { matches } = findInDocument(doc, query, options, path);
    const title = index.byPath.get(path)?.title ?? path;
    const hit = (match: (typeof matches)[number]): PackageHit => ({
      match,
      path,
      title,
      ordinal: match.index,
    });
    hits.push(...matches.filter((m) => m.kind !== 'readonly').map(hit));
    hits.push(...matches.filter((m) => m.kind === 'readonly').map(hit));
  }
  return hits;
}

export interface PackageReplaced {
  replaced: number;
  /** Documents with at least one replacement. */
  documents: number;
  /** Correct answers that were found and left as they are. */
  kept: number;
}

/**
 * Replaces in the documents `paths` of `pkg`, in place: the edit of one step of the package
 * (`usePackageEdit`). With `only`, one match of one document. A document without a replacement
 * keeps its bytes, so it is not part of the step.
 */
export function replaceInPackage(
  pkg: cp.QtiPackage,
  paths: ReadonlySet<string>,
  query: string,
  replacement: string,
  options: FindOptions,
  only?: { path: string; ordinal: number },
): PackageReplaced {
  const index = indexPackage(pkg);
  const done: PackageReplaced = { replaced: 0, documents: 0, kept: 0 };
  for (const [path, doc] of index.docs) {
    if (!paths.has(path) || (only && only.path !== path)) continue;
    const found = findInDocument(doc, query, options, path).matches;
    const targets = only ? found.filter((m) => m.index === only.ordinal) : found;
    if (targets.length === 0) continue;
    const result = replaceMatches(doc, targets, replacement, query, options);
    done.kept += result.skipped.filter((s) => s.reason === 'not-replaceable').length;
    if (result.replaced === 0) continue;
    done.replaced += result.replaced;
    done.documents += 1;
    pkg.files.set(path, cp.textToBytes(serializeXml(result.doc)));
  }
  return done;
}

/** Per document: how many results, and how many of them Replace all would change. */
export function countPerDocument(
  hits: readonly PackageHit[],
): { path: string; title: string; count: number; replaceable: number }[] {
  const out = new Map<
    string,
    { path: string; title: string; count: number; replaceable: number }
  >();
  for (const h of hits) {
    const row = out.get(h.path) ?? { path: h.path, title: h.title, count: 0, replaceable: 0 };
    row.count += 1;
    if (h.match.kind !== 'readonly') row.replaceable += 1;
    out.set(h.path, row);
  }
  return [...out.values()];
}
