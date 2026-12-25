import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml } from '../../src';
import { applyFix, fixesFor, formatFix, formatMessage, validate } from '../../src/validation';
import type { PackageInfo, Problem } from '../../src/validation';
import { buildPackage } from './builders';
import { allCases } from './cases';

/**
 * Group 4 of the fixes (the manifest and the metadata of a package): on the package case of each
 * variant the fix is offered with the package as context, its button says what it does, the
 * document has the edit and the problem of that variant is gone (the other files of the package are
 * not touched). The package cases are not part of `fixes-conformance.test.ts`.
 */
interface Row {
  readonly rule: string;
  readonly variant: string;
  readonly fix: string;
  readonly label: RegExp;
  readonly after?: RegExp;
}

const ROWS: readonly Row[] = [
  {
    rule: 'PKG-01',
    variant: 'file-missing',
    fix: 'delete-listed-file',
    label: /^Delete ".+" from the list of files$/,
  },
  {
    rule: 'PKG-01',
    variant: 'href-not-in-files',
    fix: 'list-href',
    label: /^List ".+" among its files$/,
  },
  {
    rule: 'PKG-01',
    variant: 'organizations-not-empty',
    fix: 'empty-organizations',
    label: /^Delete the table of contents$/,
  },
  {
    rule: 'PKG-01',
    variant: 'file-not-in-resource',
    fix: 'list-file',
    label: /^List ".+" with the question that uses it$/,
  },
  {
    rule: 'PKG-02',
    variant: 'type-mismatch',
    fix: 'use-found-type',
    label: /^Make the type imsqti_\w+_xmlv3p0$/,
  },
  {
    rule: 'PKG-04',
    variant: 'identifier-mismatch',
    fix: 'use-metadata-identifier',
    label: /^Use the identifier in the packing list/,
  },
  {
    rule: 'PKG-04',
    variant: 'title-mismatch',
    fix: 'use-metadata-title',
    label: /^Use the name in the packing list/,
  },
  {
    rule: 'PKG-06',
    variant: 'lom-language-missing',
    fix: 'add-languages',
    label: /^Add the missing languages: /,
  },
  {
    rule: 'PKG-06',
    variant: 'lom-language-incomplete',
    fix: 'add-languages',
    label: /^Add the missing languages: /,
  },
];

/** The package cases of a rule that have a problem of this variant, with the document it is in. */
function candidates(rule: string, variant: string) {
  const key = `validation.${rule}.${variant}`;
  return allCases
    .filter((c) => c.rule === rule && c.polarity !== 'positive' && c.pkg !== undefined)
    .flatMap((c) => {
      const pkg = buildPackage(c.pkg ?? { files: {} });
      const path = c.target ?? 'imsmanifest.xml';
      const doc = path === 'imsmanifest.xml' ? pkg.manifest : pkg.documents?.get(path);
      if (!doc) return [];
      const problem = validate(doc, { only: [rule], package: pkg, documentPath: path }).find(
        (p) => p.messageKey === key,
      );
      return problem ? [{ pkg, path, doc, problem, key }] : [];
    });
}

describe('fixes of group 4 (package and metadata): one edit, said in the button', () => {
  it.each(ROWS.map((r) => [`${r.rule} ${r.variant} > ${r.fix}`, r] as const))('%s', (_n, row) => {
    const found = candidates(row.rule, row.variant).find(({ doc, problem, pkg, path }) =>
      fixesFor(doc, problem, { package: pkg, documentPath: path }).some(
        (f) => f.id === row.fix && !f.blocked,
      ),
    );
    expect(found, `a package case of ${row.rule} with ${row.variant} and this fix`).toBeDefined();
    if (!found) return;
    const { doc, problem, pkg, path, key } = found;
    const context = { package: pkg, documentPath: path };
    const before = serializeXml(doc);
    const fix = fixesFor(doc, problem, context).find((f) => f.id === row.fix);
    expect(formatFix(fix ?? { labelKey: '', params: {} })).toMatch(row.label);
    const result = applyFix(doc, problem, row.fix, undefined, context);
    expect(result.error).toBeUndefined();
    expect(serializeXml(doc), 'the input is not changed').toBe(before);
    expect(serializeXml(result.document)).not.toBe(before);
    if (row.after) expect(serializeXml(result.document)).toMatch(row.after);
    const changed: PackageInfo =
      path === 'imsmanifest.xml'
        ? { ...pkg, manifest: result.document }
        : { ...pkg, documents: new Map([...(pkg.documents ?? []), [path, result.document]]) };
    const count = (d: typeof doc, p: PackageInfo): Problem[] =>
      validate(d, { only: [row.rule], package: p, documentPath: path }).filter(
        (x) => x.messageKey === key,
      );
    expect(count(result.document, changed).length).toBeLessThan(count(doc, pkg).length);
  });
});

describe('PKG-04 title-mismatch: the title of the question is leading (punt 18)', () => {
  it('offers "Use the title of the question" first, for the label; it changes the label, not the document', () => {
    const found = candidates('PKG-04', 'title-mismatch')[0];
    expect(found).toBeDefined();
    if (!found) return;
    const { doc, problem, pkg, path } = found;
    const context = { package: pkg, documentPath: path };
    const fixes = fixesFor(doc, problem, context);
    expect(fixes.map((f) => f.id)).toEqual(['use-document-title', 'use-metadata-title']);
    const [first] = fixes;
    expect(formatFix(first ?? { labelKey: '', params: {} })).toMatch(
      /^Use the title of the file: "/,
    );
    expect(first?.onLabel).toEqual({
      from: String(problem.params['metadata']),
      to: String(problem.params['document']),
    });
    expect(applyFix(doc, problem, 'use-document-title', undefined, context).error?.code).toBe(
      'fix.on-label',
    );
  });

  it('says it in the words of the teacher', () => {
    expect(
      formatMessage({
        messageKey: 'validation.PKG-04.title-mismatch',
        params: { metadata: 'A', document: 'B' },
      }),
    ).toBe('The name in the packing list ("A") differs from the title of the file ("B").');
  });
});

describe('PKG-01: what holds titles of the author is not emptied', () => {
  it('organizations with a title in it: the fix is disabled with its reason', () => {
    const found = candidates('PKG-01', 'organizations-not-empty')[0];
    expect(found).toBeDefined();
    if (!found) return;
    const manifest = parseDocument(
      serializeXml(found.doc).replace(
        '<organization identifier="o"/>',
        '<organization identifier="o"><title>Exam</title></organization>',
      ),
    );
    const pkg = { ...found.pkg, manifest };
    const problem = validate(manifest, { only: ['PKG-01'], package: pkg }).find(
      (p) => p.messageKey === found.key,
    );
    expect(problem).toBeDefined();
    if (!problem) return;
    const fix = fixesFor(manifest, problem, { package: pkg }).find(
      (f) => f.id === 'empty-organizations',
    );
    expect(fix?.blocked?.reasonKey).toBe('fix.PKG-01.reason.organizations-have-text');
    const result = applyFix(manifest, problem, 'empty-organizations', undefined, { package: pkg });
    expect(result.error?.code).toBe('fix.PKG-01.reason.organizations-have-text');
  });
});
