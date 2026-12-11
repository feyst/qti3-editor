import { cp, parseXml, type XmlElement } from '@qti3-editor/qti-model';

/** A fragment of the package: a file included with `xi:include` (resource type `imsqti_fragment_xmlv3p0`). */
export interface FragmentFile {
  readonly path: string;
  readonly identifier: string;
}

const FRAGMENT = 'imsqti_fragment_xmlv3p0';

/** The fragments of the package, by path. */
export function fragmentFiles(pkg: cp.QtiPackage): FragmentFile[] {
  return cp
    .getResources(pkg.manifest.root)
    .filter((r) => cp.canonicalResourceType(r.type) === FRAGMENT && r.href !== undefined)
    .map((r) => ({
      path: cp.normalisePackagePath(r.href ?? '') ?? r.href ?? '',
      identifier: r.identifier,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** The `href` of an include in the document `from`, pointing at the package file `to`. */
export function relativeHref(from: string, to: string): string {
  const a = from.split('/').slice(0, -1);
  const b = to.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i += 1;
  const up = a.slice(i).map(() => '..');
  return cp.encodeHref([...up, ...b.slice(i)].join('/'));
}

/** The package path an `href` of the document `from` points at, or undefined. */
export function targetOf(from: string, href: string): string | undefined {
  return cp.resolvePackagePath(from, href);
}

/** The fragments as XML, by package path, for following includes (only those that parse). */
export function fragmentXml(
  pkg: cp.QtiPackage,
  fragments: readonly FragmentFile[],
): Record<string, XmlElement> {
  const out: Record<string, XmlElement> = {};
  for (const f of fragments) {
    const bytes = pkg.files.get(f.path);
    if (!bytes) continue;
    try {
      out[f.path] = parseXml(cp.bytesToText(bytes)).root;
    } catch {
      // A fragment that does not parse is not followed; the preview says so.
    }
  }
  return out;
}

/** The text of the pop-up and preview messages: `{name}` is replaced by its value. */
export function fill(text: string, params: Readonly<Record<string, unknown>> = {}): string {
  return text.replaceAll(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k];
    return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
  });
}

/** The resource of the package whose file is the document at `path`. */
export function resourceOf(pkg: cp.QtiPackage, path: string): cp.ResourceInfo | undefined {
  return cp
    .getResources(pkg.manifest.root)
    .find((r) => r.href !== undefined && cp.normalisePackagePath(r.href) === path);
}

export interface ImportedFragment {
  readonly ok: boolean;
  readonly path: string | undefined;
  /** Files to write into the open package (`path` → bytes), the manifest included. */
  readonly files: ReadonlyMap<string, Uint8Array>;
  readonly messages: readonly cp.PackageMessage[];
}

/** The manifest path as the package files hold it. */
const MANIFEST = 'imsmanifest.xml';

/**
 * Imports `bytes` as a fragment of the package (a file for `xi:include`) and makes it a dependency
 * of the document `docPath`. Only fragments are taken; anything else is refused with a message.
 */
export function importFragment(
  pkg: cp.QtiPackage,
  docPath: string,
  path: string,
  bytes: Uint8Array,
): ImportedFragment {
  const fail = (code: string, params: Record<string, string>): ImportedFragment => ({
    ok: false,
    path: undefined,
    files: new Map(),
    messages: [{ code, severity: 'error', params }],
  });
  const kind = cp.detectKind(bytes);
  if (kind !== 'fragment') return fail('include.not-fragment', { path, kind });
  const owner = resourceOf(pkg, docPath);
  const r = cp.importFile(pkg, {
    path,
    bytes,
    ...(owner ? { dependencyOf: owner.identifier } : {}),
  });
  if (!r.ok || r.path === undefined)
    return { ok: false, path: undefined, files: new Map(), messages: r.messages };
  const written = cp.toPackageData(pkg, { finalize: false }).data.files;
  const files = new Map<string, Uint8Array>();
  for (const f of written) if (f.path === r.path || f.path === MANIFEST) files.set(f.path, f.bytes);
  return { ok: true, path: r.path, files, messages: r.messages };
}
