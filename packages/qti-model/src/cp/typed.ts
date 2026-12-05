import { checkNewFile } from './filenames';
import {
  addResource,
  canonicalResourceType,
  getResources,
  type PackageMessage,
  type ResourceInfo,
} from './manifest';
import { uniqueId, type QtiPackage } from './package';

/**
 * Resource types a file can be added with when it is not an item, test or stimulus (impl§6, CP
 * 3.0.1 XSD `imscp:resource/@type`, which lists all): a section file of the test composer, a
 * usage data file and an inclusion fragment (impl§6.2, info§2.12).
 */
export const TYPED_RESOURCE_TYPES = [
  'imsqti_section_xmlv3p0',
  'qtiusagedata/xml',
  'imsqti_fragment_xmlv3p0',
] as const;
export type TypedResourceType = (typeof TYPED_RESOURCE_TYPES)[number];

export interface TypedResource {
  /** Package path of the new file (folder and name; the name is checked like a rename). */
  readonly href: string;
  readonly type: TypedResourceType;
  /** The bytes, or text (written as UTF-8). */
  readonly data: Uint8Array | string;
  /** The resource identifier of a test that needs this file: it gets a `dependency` (PKG-03). */
  readonly dependencyOf?: string;
  /** Wanted identifier; made unique when taken. Default `RES-<file name without extension>`. */
  readonly identifier?: string;
}

export interface TypedResourceResult {
  /** The resource identifier, `undefined` when nothing was added. */
  readonly identifier: string | undefined;
  /** Errors stop the add (nothing changes); warnings (a space in the name) do not. */
  readonly messages: PackageMessage[];
}

const encoder = new TextEncoder();

/**
 * Adds a file as a resource of its own type and, when `dependencyOf` is given, as a dependency of that
 * test (impl§6: a `resource` lists the resources it needs in `dependency`). Pure on the package:
 * either everything is added or, with an error in `messages`, nothing is.
 */
export function addTypedResource(pkg: QtiPackage, init: TypedResource): TypedResourceResult {
  const fail = (code: string, params: Record<string, string>): TypedResourceResult => ({
    identifier: undefined,
    messages: [{ code, severity: 'error', params }],
  });
  if (!(TYPED_RESOURCE_TYPES as readonly string[]).includes(init.type))
    return fail('cp.typed-resource-type', { type: init.type });
  const check = checkNewFile(pkg, init.href);
  if (!check.ok) return { identifier: undefined, messages: check.messages };
  let test: ResourceInfo | undefined;
  if (init.dependencyOf !== undefined) {
    test = getResources(pkg.manifest.root).find((r) => r.identifier === init.dependencyOf);
    if (!test) return fail('cp.resource-unknown', { resource: init.dependencyOf });
    const owners =
      init.type === 'imsqti_fragment_xmlv3p0'
        ? [
            'imsqti_item_xmlv3p0',
            'imsqti_stimulus_xmlv3p0',
            'imsqti_test_xmlv3p0',
            'imsqti_section_xmlv3p0',
          ]
        : ['imsqti_test_xmlv3p0'];
    if (!owners.includes(canonicalResourceType(test.type)))
      return fail('cp.typed-resource-not-test', { resource: init.dependencyOf, type: test.type });
  }
  const name = check.to.slice(check.to.lastIndexOf('/') + 1);
  const stem = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name;
  const identifier = uniqueId(pkg, init.identifier ?? `RES-${stem}`);
  pkg.files.set(check.to, typeof init.data === 'string' ? encoder.encode(init.data) : init.data);
  addResource(pkg.manifest.root, {
    identifier,
    type: init.type,
    href: check.to,
    files: [check.to],
  });
  if (test)
    test.element.children.push({
      kind: 'element',
      name: 'dependency',
      prefix: test.element.prefix,
      ns: test.element.ns,
      namespaces: {},
      attributes: { identifierref: identifier },
      children: [],
    });
  return { identifier, messages: check.messages };
}
