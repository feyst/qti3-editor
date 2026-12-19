import { cp } from '@qti3-editor/qti-model';
import type { PackageData } from '@qti3-editor/platform';
import { testOutline } from '@qti3-editor/editor';

/** A free path in the package for a new section file next to the test (`practice.xml`, `practice-2.xml`). */
export function freeSectionPath(
  testPath: string,
  name: string,
  taken: ReadonlySet<string>,
): string {
  const folder = testPath.includes('/') ? testPath.slice(0, testPath.lastIndexOf('/') + 1) : '';
  const file = name.toLowerCase().endsWith('.xml') ? name : `${name}.xml`;
  let path = `${folder}${file}`;
  for (let n = 2; taken.has(path); n += 1)
    path = `${folder}${file.replace(/\.xml$/i, '')}-${String(n)}.xml`;
  return path;
}

/** A file name from a title: lower case, words joined with `-` (`Practice: fractions` → `practice-fractions.xml`). */
export function fileNameFor(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
  return `${slug || 'section'}.xml`;
}

export interface SectionFileWrite {
  readonly ok: boolean;
  /** Files to write into the open package (`path` → bytes), the manifest included. */
  readonly files: ReadonlyMap<string, Uint8Array>;
}

const MANIFEST = 'imsmanifest.xml';

/**
 * Puts a section file in the package as a resource of its own (`imsqti_section_xmlv3p0`, impl§6.2.8),
 * a dependency of the test, which is the document that points at it (ADR 0015, ADR 0046 §2).
 */
export function writeSectionFile(
  data: PackageData,
  testPath: string,
  file: testOutline.MovedToFile['file'],
): SectionFileWrite {
  const pkg = cp.openPackageData(data).opened?.package;
  if (!pkg) return { ok: false, files: new Map() };
  const owner = cp
    .getResources(pkg.manifest.root)
    .find((r) => r.href !== undefined && cp.normalisePackagePath(r.href) === testPath);
  const r = cp.importFile(pkg, {
    path: file.path,
    bytes: cp.textToBytes(file.xml),
    ...(owner ? { dependencyOf: owner.identifier } : {}),
  });
  if (!r.ok || r.path === undefined) return { ok: false, files: new Map() };
  const written = cp.toPackageData(pkg, { finalize: false }).data.files;
  const files = new Map<string, Uint8Array>();
  for (const f of written) if (f.path === r.path || f.path === MANIFEST) files.set(f.path, f.bytes);
  return { ok: true, files };
}
