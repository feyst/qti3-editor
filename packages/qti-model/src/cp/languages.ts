/**
 * The languages of a package, in one place (ADR 0051 §3, ADR 0038): the label of the package, rule
 * PKG-06 and its fix all ask these functions, so they cannot disagree.
 *
 * Spec: Metadata `md§2.7.1.3` (`general/language`: one value for each language the resource uses),
 * info§4.1.4 (`xml:lang` on an item) and §4.3.4 (stimulus). Nothing here guesses a language and
 * nothing changes a document: a function returns what is there or what to write.
 */
import { descendants } from '../model';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlDocument } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { getResources } from './manifest';
import { bytesToText, resolvePackagePath, resourceFilePaths, type QtiPackage } from './package';

/**
 * The non-empty `xml:lang` values a QTI document uses (the root and its QTI descendants), as
 * written and in document order, each once (compared as written).
 */
export function languagesUsed(doc: XmlDocument): string[] {
  const out: string[] = [];
  for (const el of [doc.root, ...descendants(doc.root).filter((e) => e.ns === QTI_ASI_NAMESPACE)]) {
    const v = el.attributes['xml:lang']?.trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

/** The QTI documents of the package that are readable, by package path. */
function qtiDocuments(pkg: QtiPackage): Map<string, XmlDocument> {
  const out = new Map<string, XmlDocument>();
  for (const [path, bytes] of pkg.files) {
    if (!/\.xml$/i.test(path)) continue;
    try {
      const doc = parseXml(bytesToText(bytes));
      if (doc.root.ns === QTI_ASI_NAMESPACE) out.set(path, doc);
    } catch {
      // not well-formed: no language to report
    }
  }
  return out;
}

/** The languages the QTI documents of the whole package use, in the order of the manifest, then the rest. */
export function packageLanguagesUsed(pkg: QtiPackage): string[] {
  const docs = qtiDocuments(pkg);
  const order: string[] = [];
  for (const r of getResources(pkg.manifest.root))
    for (const p of resourceFilePaths(pkg.manifest.root, r))
      if (docs.has(p) && !order.includes(p)) order.push(p);
  for (const p of docs.keys()) if (!order.includes(p)) order.push(p);
  const out: string[] = [];
  for (const p of order)
    for (const l of languagesUsed(docs.get(p) as XmlDocument)) if (!out.includes(l)) out.push(l);
  return out;
}

/** The languages the document of one resource uses (its `href` file); `[]` when it has none or cannot be read. */
export function resourceLanguagesUsed(pkg: QtiPackage, resourceIdentifier: string): string[] {
  const r = getResources(pkg.manifest.root).find((x) => x.identifier === resourceIdentifier);
  const path = r?.href === undefined ? undefined : resolvePackagePath('', r.href);
  const doc = path === undefined ? undefined : qtiDocuments(pkg).get(path);
  return doc ? languagesUsed(doc) : [];
}

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/**
 * The languages in `used` that `declared` (the `general/language` values of a LOM record) does not
 * list, compared without regard to case (BCP 47 tags are case-insensitive). This is what PKG-06
 * reports; empty means complete.
 */
export function languageGap(declared: readonly string[], used: readonly string[]): string[] {
  return used.filter((u) => !declared.some((d) => same(d.trim(), u)));
}

/**
 * The `general/language` list to write when the author sets the content language (ADR 0051 §3): the
 * content language first, then what the record already lists, then the used languages that are still
 * missing. Nothing that was listed is left out; a value is not repeated (case-insensitive, first
 * spelling wins). Pass the result as `languages` to `setLom`.
 */
export function languageList(options: {
  content?: string;
  declared?: readonly string[];
  used?: readonly string[];
}): string[] {
  const out: string[] = [];
  for (const l of [options.content ?? '', ...(options.declared ?? []), ...(options.used ?? [])]) {
    const t = l.trim();
    if (t !== '' && !out.some((o) => same(o, t))) out.push(t);
  }
  return out;
}
