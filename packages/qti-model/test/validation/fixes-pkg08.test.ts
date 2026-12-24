import { describe, expect, it } from 'vitest';
import { parseXml, serializeXml } from '../../src';
import type { PackageInfo } from '../../src/validation';
import { itemRefsByPath } from '../../src/validation/refs';
import { applyFix, fixesFor, formatFix, validatePackage } from '../../src/validation';
import { buildPackage, item, itemRef, part, section, test } from './builders';

/**
 * PKG-08 (info§2.2) fix, "Give each question the identifier of its reference" (ADR 0069): items that
 * share an identifier take the identifier of the one reference that points at them (as TEST-10
 * asks), in one step over the files of the package; the identifier in the metadata follows. Offered
 * only when the package is right afterwards: no PKG-08, no TEST-10, no new clash.
 */
const CP = 'xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1"';
const LOM = 'xmlns:lom="http://ltsc.ieee.org/xsd/LOM"';
const itemDoc = (id: string): string =>
  item('<qti-item-body><p>x</p></qti-item-body>').replace('identifier="i1"', `identifier="${id}"`);
const res = (id: string, type: string, href: string, md = ''): string =>
  `<resource identifier="${id}" type="${type}" href="${href}">${md}<file href="${href}"/></resource>`;
const lomId = (entry: string): string =>
  `<metadata><lom:lom><lom:general><lom:identifier><lom:catalog>c</lom:catalog><lom:entry>${entry}</lom:entry></lom:identifier></lom:general></lom:lom></metadata>`;

function setup(items: Record<string, string>, refs: string, metadata: Record<string, string> = {}) {
  const resources =
    Object.keys(items)
      .map((p) => res(`r-${p}`, 'imsqti_item_xmlv3p0', p, metadata[p] ?? ''))
      .join('') + res('r-t', 'imsqti_test_xmlv3p0', 't.xml');
  const files: Record<string, string> = {
    'imsmanifest.xml': `<manifest ${CP} ${LOM} identifier="m"><organizations/><resources>${resources}</resources></manifest>`,
    't.xml': test(part(section(refs))),
  };
  for (const [p, id] of Object.entries(items)) files[p] = itemDoc(id);
  const pkg = buildPackage({ files });
  const manifest = pkg.manifest;
  if (!manifest) throw new Error('no manifest');
  const problem = validatePackage(pkg)
    .get('imsmanifest.xml')
    ?.find((p) => p.ruleId === 'PKG-08');
  return { pkg, manifest, problem };
}

/** The package with the files a fix changed put in place. */
function after(
  pkg: PackageInfo,
  manifest: PackageInfo['manifest'],
  files: ReadonlyMap<string, unknown>,
): PackageInfo {
  const documents = new Map(pkg.documents ?? []);
  for (const [path, doc] of files) {
    if (path === 'imsmanifest.xml') continue;
    documents.set(path, doc as never);
  }
  return { ...pkg, ...(manifest ? { manifest } : {}), documents };
}

describe('[info§2.2 | info§4.1.1] PKG-08 fix: give each question the identifier of its reference', () => {
  const REFS = itemRef('q1', 'a.xml') + itemRef('q2', 'b.xml') + itemRef('q3', 'c.xml');
  const ITEMS = { 'a.xml': 'dup', 'b.xml': 'dup', 'c.xml': 'dup' };

  it('is offered for items that share an identifier, with its label', () => {
    const { pkg, manifest, problem } = setup(ITEMS, REFS);
    expect(problem).toBeDefined();
    if (!problem) return;
    const fix = fixesFor(manifest, problem, { package: pkg }).find(
      (f) => f.id === 'use-ref-identifiers',
    );
    expect(fix && formatFix(fix)).toBe('Give each question the identifier of its reference');
  });

  it('changes the question files in one step and leaves no PKG-08 and no TEST-10', () => {
    const { pkg, manifest, problem } = setup(ITEMS, REFS);
    if (!problem) throw new Error('no problem');
    const result = applyFix(manifest, problem, 'use-ref-identifiers', undefined, { package: pkg });
    expect(result.error).toBeUndefined();
    expect([...(result.files?.keys() ?? [])].sort()).toEqual(['a.xml', 'b.xml', 'c.xml']);
    expect(serializeXml(result.files?.get('b.xml') ?? result.document)).toContain(
      'identifier="q2"',
    );
    const changed = after(pkg, result.document, result.files ?? new Map());
    const found = [...validatePackage(changed).values()].flat().map((p) => p.ruleId);
    expect(found.filter((r) => ['PKG-08', 'TEST-10', 'TEST-04', 'PKG-04'].includes(r))).toEqual([]);
    expect(serializeXml(pkg.documents?.get('b.xml') ?? result.document)).toContain(
      'identifier="dup"',
    );
  });

  it('the identifier in the metadata follows the question', () => {
    const { pkg, manifest, problem } = setup(ITEMS, REFS, {
      'a.xml': lomId('dup'),
      'b.xml': lomId('dup'),
    });
    if (!problem) throw new Error('no problem');
    const result = applyFix(manifest, problem, 'use-ref-identifiers', undefined, { package: pkg });
    expect(result.error).toBeUndefined();
    const xml = serializeXml(result.document);
    expect(xml).toContain('<lom:entry>q1</lom:entry>');
    expect(xml).toContain('<lom:entry>q2</lom:entry>');
    const changed = after(pkg, result.document, result.files ?? new Map());
    expect([...validatePackage(changed).values()].flat().map((p) => p.ruleId)).not.toContain(
      'PKG-04',
    );
  });

  it('is not offered when a question would take an identifier another question has', () => {
    // b.xml is not referenced and already has "q1", which a.xml would take.
    const { pkg, manifest, problem } = setup(
      { 'a.xml': 'dup', 'b.xml': 'q1', 'c.xml': 'dup' },
      itemRef('q1', 'a.xml') + itemRef('q3', 'c.xml'),
    );
    if (!problem) throw new Error('no problem');
    expect(fixesFor(manifest, problem, { package: pkg }).map((f) => f.id)).not.toContain(
      'use-ref-identifiers',
    );
  });

  it('is not offered when it would leave the identifiers shared (a question no reference points at)', () => {
    const { pkg, manifest, problem } = setup(
      ITEMS,
      itemRef('q1', 'a.xml') + itemRef('q2', 'b.xml'),
    );
    // c.xml keeps "dup" and a.xml, b.xml leave it: unique again, so it IS offered here.
    if (!problem) throw new Error('no problem');
    expect(fixesFor(manifest, problem, { package: pkg }).map((f) => f.id)).toContain(
      'use-ref-identifiers',
    );
    const two = setup({ 'a.xml': 'dup', 'b.xml': 'dup', 'c.xml': 'dup' }, itemRef('q1', 'a.xml'));
    if (!two.problem) throw new Error('no problem');
    expect(
      fixesFor(two.manifest, two.problem, { package: two.pkg }).map((f) => f.id),
    ).not.toContain('use-ref-identifiers');
  });

  it('a question with two references is left alone', () => {
    const { pkg, manifest, problem } = setup(
      { 'a.xml': 'dup', 'b.xml': 'dup' },
      itemRef('q1', 'a.xml') + itemRef('q1b', 'a.xml') + itemRef('q2', 'b.xml'),
    );
    if (!problem) throw new Error('no problem');
    const result = applyFix(manifest, problem, 'use-ref-identifiers', undefined, { package: pkg });
    expect([...(result.files?.keys() ?? [])]).toEqual(['b.xml']);
  });

  it('follows the references in a section file of its own', () => {
    const { pkg, manifest, problem } = setup(
      { 'a.xml': 'dup', 'b.xml': 'dup' },
      itemRef('q1', 'a.xml'),
    );
    if (!problem) throw new Error('no problem');
    const section = parseXml(
      `<qti-assessment-section xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s2" title="S" visible="true">${itemRef('q2', 'b.xml')}</qti-assessment-section>`,
    );
    const documents = new Map(pkg.documents ?? []);
    documents.set('s2.xml', section);
    const info: PackageInfo = { ...pkg, documents };
    const result = applyFix(manifest, problem, 'use-ref-identifiers', undefined, { package: info });
    expect([...(result.files?.keys() ?? [])].sort()).toEqual(['a.xml', 'b.xml']);
  });

  it('TEST-10 and the fix read the same references, also in a section file', () => {
    const { pkg } = setup({ 'a.xml': 'x1', 'b.xml': 'x2' }, itemRef('q1', 'a.xml'));
    const section = parseXml(
      `<qti-assessment-section xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="s2" title="S" visible="true">${itemRef('q2', 'b.xml')}${itemRef('q2', 'b.xml')}</qti-assessment-section>`,
    );
    const documents = new Map(pkg.documents ?? []);
    documents.set('s2.xml', section);
    const byPath = itemRefsByPath(documents);
    expect([...byPath]).toEqual([
      ['a.xml', ['q1']],
      ['b.xml', ['q2']],
    ]);
    // TEST-10 reports exactly the references the helper lists (the identifiers differ from the items').
    const info: PackageInfo = { ...pkg, documents };
    const reported = [...validatePackage(info).values()]
      .flat()
      .filter((p) => p.ruleId === 'TEST-10')
      .map((p) => String(p.params['ref']));
    expect([...new Set(reported)].sort()).toEqual([...byPath.values()].flat().sort());
  });
});
