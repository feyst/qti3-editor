import type { XmlDocument } from '../xml/nodes';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { validate } from './engine';
import { RULES } from './rules';
import { checkSerializable } from './serializable';
import type { PackageInfo, Problem, ValidateOptions } from './types';

export interface DocumentReport {
  /** Caller's id for the document: a corpus path, a package path. */
  readonly id: string;
  readonly problems: readonly Problem[];
}

/** Validates many documents (for example the official examples) and keeps the id of each. */
export function validateDocuments(
  docs: Iterable<{ id: string; doc: XmlDocument; options?: ValidateOptions }>,
): DocumentReport[] {
  const out: DocumentReport[] = [];
  for (const { id, doc, options } of docs) out.push({ id, problems: validate(doc, options) });
  return out;
}

/** Counts problems per rule id and the documents they occur in. */
export function summarizeByRule(
  reports: readonly DocumentReport[],
): Map<string, { count: number; documents: string[] }> {
  const out = new Map<string, { count: number; documents: string[] }>();
  for (const r of reports) {
    for (const p of r.problems) {
      const entry = out.get(p.ruleId) ?? { count: 0, documents: [] };
      entry.count++;
      if (!entry.documents.includes(r.id)) entry.documents.push(r.id);
      out.set(p.ruleId, entry);
    }
  }
  return out;
}

/**
 * Validates a whole package: the manifest rules (PKG-01 to PKG-05) and every parsed document
 * with the package as context, so that rules that look at other files can run. Keys are package
 * paths; the manifest is `imsmanifest.xml`.
 */
export function validatePackage(pkg: PackageInfo): Map<string, Problem[]> {
  const out = new Map<string, Problem[]>();
  if (pkg.manifest) {
    out.set(
      'imsmanifest.xml',
      validate(pkg.manifest, { package: pkg, documentPath: 'imsmanifest.xml' }),
    );
  }
  for (const [path, doc] of pkg.documents ?? []) {
    out.set(path, validate(doc, { package: pkg, documentPath: path }));
  }
  return out;
}

/** Whether a document is QTI content (item, test, section, stimulus): its root is in the ASI namespace. */
export function isQtiDocument(doc: XmlDocument): boolean {
  return doc.root.ns === QTI_ASI_NAMESPACE;
}

/**
 * The XSD check ({@link checkSerializable}) over the QTI documents of a package. Other XML in a
 * package (a LOM file, usage data, the manifest) is not QTI and does not belong to the QTI XSD:
 * it is skipped, not reported as `unknown-root`. Keys are package paths.
 */
export function checkPackageSerializable(pkg: PackageInfo): Map<string, Problem[]> {
  const out = new Map<string, Problem[]>();
  for (const [path, doc] of pkg.documents ?? []) {
    if (isQtiDocument(doc)) out.set(path, checkSerializable(doc));
  }
  return out;
}

/**
 * One list for the problems list: the rule problems of {@link validate} plus the XSD problems of
 * {@link checkSerializable}, with one report per cause. A dangling reference or a doubled id that a
 * rule already reports (IDREF-01, CAT-01: plain language, with a fix) is not shown a second time as
 * `XSD.dangling-idref` / `XSD.duplicate-id`; likewise a rule that names itself as superseding a schema
 * variant (`RuleDef.supersedes`, DETAILS-01 for `XSD.unexpected-child`) at the same place. The XSD problems stay the guard for export; this is
 * only the list the teacher sees. Order: rule problems first, then the remaining XSD problems.
 */
export function mergeProblems(rules: readonly Problem[], xsd: readonly Problem[]): Problem[] {
  const keyOf = (p: Problem, value: unknown): string =>
    `${p.location.attribute ?? ''}\0${typeof value === 'string' ? value : ''}`;
  const covered = new Set<string>();
  const supersedes = new Map(RULES.map((r) => [r.id, r.supersedes ?? []]));
  for (const p of rules) {
    for (const variant of supersedes.get(p.ruleId) ?? [])
      covered.add(`${variant}\0path\0${p.path}`);
    if (p.ruleId === 'IDREF-01')
      covered.add(`${p.messageKey.split('.').pop() ?? ''}\0${keyOf(p, p.params['id'])}`);
    else if (p.ruleId === 'CAT-01') covered.add(`path\0${p.path}`);
  }
  const kept = xsd.filter((p) => {
    const variant = p.messageKey.split('.').pop() ?? '';
    // A rule that says this schema message better, at the same place.
    if (covered.has(`${variant}\0path\0${p.path}`)) return false;
    if (variant !== 'dangling-idref' && variant !== 'duplicate-id') return true;
    if (covered.has(`path\0${p.path}`)) return false;
    const name = variant === 'dangling-idref' ? 'dangling' : 'duplicate-id';
    return !covered.has(`${name}\0${keyOf(p, p.params['value'])}`);
  });
  return [...rules, ...kept];
}
