import type { XmlDocument } from '../xml/nodes';
import { validate } from './engine';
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
