import type { XmlElement } from '../xml/nodes';
import { detectKind, type ImportKind } from './import-file';
import { canonicalResourceType, encodeHref, getResources, type PackageMessage } from './manifest';
import { setLom, type LomPatch } from './metadata';
import { RESOURCE_TYPES } from './namespaces';
import { baseOf, resolvePackagePath, type QtiPackage } from './package';

/**
 * What the package label (ADR 0051) sets on the package as a whole and on a resource: the package
 * identifier, the title and the LOM record of the manifest, the type of a resource, the resource a
 * file belongs to, and an `organizations` element that holds something (PKG-01). Every function
 * changes nothing when it refuses; the refusal is an error message.
 */

const msg = (
  code: string,
  severity: PackageMessage['severity'],
  params: Record<string, string> = {},
): PackageMessage => ({ code, severity, params });

const hasError = (m: readonly PackageMessage[]): boolean => m.some((x) => x.severity === 'error');

// `xs:ID` is an NCName: no colon, starts with a letter or underscore.
const NCNAME = /^[A-Za-z_][A-Za-z0-9._-]*$/;

export interface PackageProperties {
  /** The `identifier` of the manifest (`xs:ID`). */
  readonly identifier?: string;
  /** `general/title` of the manifest LOM, a text per language; `{}` takes it away. */
  readonly title?: Readonly<Record<string, string>>;
  /** Any other LOM fields of the manifest record (see {@link LomPatch}); `title` here is overridden by `title` above. */
  readonly lom?: LomPatch;
}

/**
 * Sets the identifier, the title and the LOM record of the manifest in one step. The identifier must
 * be an `xs:ID` (`cp.package-identifier-invalid`) and differ from every resource identifier, because an
 * `xs:ID` is unique in the whole document (`cp.package-identifier-taken`). Nothing is set when any
 * part is refused.
 */
export function setPackageProperties(
  pkg: QtiPackage,
  props: PackageProperties,
): { ok: boolean; messages: PackageMessage[] } {
  const root = pkg.manifest.root;
  if (props.identifier !== undefined) {
    if (!NCNAME.test(props.identifier))
      return {
        ok: false,
        messages: [msg('cp.package-identifier-invalid', 'error', { identifier: props.identifier })],
      };
    if (getResources(root).some((r) => r.identifier === props.identifier))
      return {
        ok: false,
        messages: [msg('cp.package-identifier-taken', 'error', { identifier: props.identifier })],
      };
  }
  const patch: LomPatch = {
    ...props.lom,
    ...(props.title === undefined ? {} : { title: props.title }),
  };
  const before = structuredClone(root);
  const messages: PackageMessage[] = [];
  if (Object.keys(patch).length > 0) {
    messages.push(...setLom(pkg, 'manifest', patch));
    if (hasError(messages)) {
      Object.assign(root, before);
      return { ok: false, messages };
    }
  }
  if (props.identifier !== undefined) root.attributes['identifier'] = props.identifier;
  return { ok: true, messages };
}

const KIND_OF_TYPE: Readonly<Record<string, ImportKind>> = {
  imsqti_item_xmlv3p0: 'item',
  imsqti_stimulus_xmlv3p0: 'stimulus',
  imsqti_test_xmlv3p0: 'test',
  imsqti_section_xmlv3p0: 'section',
  'qtiusagedata/xml': 'usage-data',
};

/**
 * Changes the `type` of a resource. The name must be one of the types of the CP 3.0.1 XSD (the Guide
 * spellings are written as the XSD names); `cp.resource-type-unknown` (error) otherwise,
 * `cp.resource-unknown` for a resource that is not there. When the resource's file is a QTI
 * document of another kind than the new type says (an item given the type test), the type is set
 * and `cp.resource-type-mismatch` (warning) says so: the author may know better, and the validator
 * reports it again at export.
 */
export function setResourceType(
  pkg: QtiPackage,
  resource: string,
  type: string,
): { ok: boolean; messages: PackageMessage[] } {
  const root = pkg.manifest.root;
  const res = getResources(root).find((r) => r.identifier === resource);
  if (!res) return { ok: false, messages: [msg('cp.resource-unknown', 'error', { resource })] };
  const xsdName = canonicalResourceType(type);
  if (!(RESOURCE_TYPES as readonly string[]).includes(xsdName))
    return { ok: false, messages: [msg('cp.resource-type-unknown', 'error', { resource, type })] };
  res.element.attributes['type'] = xsdName;
  const messages: PackageMessage[] = [];
  const base = baseOf(root, res.element);
  const file = [res.href, ...res.files]
    .map((h) => (h === undefined ? undefined : resolvePackagePath(`${base}x`, h)))
    .find((p) => p !== undefined && pkg.files.has(p));
  const bytes = file === undefined ? undefined : pkg.files.get(file);
  if (file !== undefined && bytes) {
    const kind = detectKind(bytes);
    const wanted = KIND_OF_TYPE[xsdName];
    if (kind !== 'file' && wanted !== undefined && kind !== wanted)
      messages.push(
        msg('cp.resource-type-mismatch', 'warning', { resource, path: file, type: xsdName, kind }),
      );
  }
  return { ok: true, messages };
}

/**
 * Moves a file to another resource: its `file` entry leaves every resource that listed it and
 * joins `to`. A resource that was named by `href` after the file loses the `href`, and the target
 * takes the file as its `href` when it has none. A resource that would be left without a file is a
 * `cp.move-last-file` (error) unless `removeEmpty`: then it goes too, with the `dependency` entries
 * on it. Also `cp.resource-unknown`, `cp.file-missing` and `cp.move-same-resource` (error: it lists
 * the file already and no other does). Nothing is finalised: `finalizePackage` at export may add
 * the file to the resources that use it again (PKG-03).
 */
export function moveFileToResource(
  pkg: QtiPackage,
  path: string,
  to: string,
  options: { removeEmpty?: boolean } = {},
): { ok: boolean; removedResources: string[]; messages: PackageMessage[] } {
  const fail = (m: PackageMessage) => ({
    ok: false,
    removedResources: [] as string[],
    messages: [m],
  });
  const root = pkg.manifest.root;
  const resources = getResources(root);
  const target = resources.find((r) => r.identifier === to);
  if (!target) return fail(msg('cp.resource-unknown', 'error', { resource: to }));
  if (!pkg.files.has(path)) return fail(msg('cp.file-missing', 'error', { path }));
  const at = (r: (typeof resources)[number]) => {
    const base = baseOf(root, r.element);
    const is = (h: string | undefined): boolean =>
      h !== undefined && resolvePackagePath(`${base}x`, h) === path;
    return {
      files: r.element.children.filter(
        (c): c is XmlElement =>
          c.kind === 'element' && c.name === 'file' && is(c.attributes['href']),
      ),
      href: is(r.href),
    };
  };
  const holders = resources.filter((r) => r.identifier !== to && at(r).files.length > 0);
  if (at(target).files.length > 0 && holders.length === 0)
    return fail(msg('cp.move-same-resource', 'error', { resource: to, path }));
  const emptied = holders.filter((r) => r.files.length - at(r).files.length === 0);
  if (emptied.length > 0 && !options.removeEmpty)
    return fail(
      msg('cp.move-last-file', 'error', { resource: emptied[0]?.identifier ?? '', path }),
    );

  // add to the target first (the entry a holder had is reused), then take it from the holders
  const sample = holders[0] ? at(holders[0]).files[0] : undefined;
  if (at(target).files.length === 0) {
    const base = baseOf(root, target.element);
    const entry: XmlElement = {
      kind: 'element',
      name: 'file',
      prefix: target.element.prefix,
      ns: target.element.ns,
      namespaces: {},
      attributes: { href: relativeFrom(base, path) },
      children: sample ? structuredClone(sample.children) : [],
    };
    const lastFile = target.element.children
      .map((c) => c.kind === 'element' && c.name === 'file')
      .lastIndexOf(true);
    target.element.children.splice(lastFile + 1, 0, entry);
    if (target.href === undefined) target.element.attributes['href'] = entry.attributes['href'];
  }
  const removed: string[] = [];
  for (const r of holders) {
    const mine = at(r);
    r.element.children = r.element.children.filter((c) => !mine.files.includes(c as XmlElement));
    if (mine.href) delete r.element.attributes['href'];
    if (r.files.length - mine.files.length === 0) removed.push(r.identifier);
  }
  const ids = new Set(removed);
  if (ids.size > 0) {
    const list = root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'resources',
    );
    if (list)
      list.children = list.children.filter(
        (c) => !(c.kind === 'element' && ids.has(c.attributes['identifier'] ?? '')),
      );
    for (const r of getResources(root))
      r.element.children = r.element.children.filter(
        (c) =>
          !(
            c.kind === 'element' &&
            c.name === 'dependency' &&
            ids.has(c.attributes['identifierref'] ?? '')
          ),
      );
  }
  return { ok: true, removedResources: removed, messages: [] };
}

function relativeFrom(base: string, path: string): string {
  const prefix = base === '' ? '' : base.endsWith('/') ? base : `${base}/`;
  const rel = path.startsWith(prefix) ? path.slice(prefix.length) : path;
  // `file/@href` is a URI reference (ADR 0051 §4)
  return encodeHref(rel);
}

/**
 * Takes everything out of `organizations` (PKG-01: QTI packages describe no organization; the
 * element itself is required and stays). Returns how many organizations went.
 */
export function removeOrganizations(pkg: QtiPackage): {
  removed: number;
  messages: PackageMessage[];
} {
  let removed = 0;
  for (const org of pkg.manifest.root.children)
    if (org.kind === 'element' && org.name === 'organizations') {
      removed += org.children.filter((c) => c.kind === 'element').length;
      org.children = [];
    }
  return {
    removed,
    messages:
      removed > 0 ? [msg('cp.organizations-removed', 'info', { count: String(removed) })] : [],
  };
}
