import { parseItem, parseStimulus } from '../item';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { parseXml } from '../xml/parse';
import type { XmlElement } from '../xml/nodes';
import { checkNewFile } from './filenames';
import { addResource, getResources, type PackageMessage } from './manifest';
import {
  addItem,
  addStimulus,
  baseOf,
  bytesToText,
  finalizePackage,
  resolvePackagePath,
  uniqueId,
  type QtiPackage,
} from './package';
import { addTypedResource } from './typed';

/**
 * Importing a file from disk into the package (ADR 0051; impl§6 resource types, PKG-01..04). The kind
 * is chosen on the content, never on the extension: the root element and its namespace of a
 * well-formed XML file decide.
 *
 * | root element (namespace)                                  | kind         | resource type            |
 * | `qti-assessment-item` (ASI)                               | `item`       | `imsqti_item_xmlv3p0`    |
 * | `qti-assessment-stimulus` (ASI)                           | `stimulus`   | `imsqti_stimulus_xmlv3p0`|
 * | `qti-assessment-test` (ASI)                               | `test`       | `imsqti_test_xmlv3p0`    |
 * | `qti-assessment-section` (ASI)                            | `section`    | `imsqti_section_xmlv3p0` |
 * | `usageData` (`imsqti_usagedata_v3p0`)                     | `usage-data` | `qtiusagedata/xml`       |
 * | any other element in the ASI namespace (`div`, ...)       | `fragment`   | `imsqti_fragment_xmlv3p0`|
 * | anything else (images, audio, other XML, not XML at all)  | `file`       | none: `finalizePackage` gives it to the resource that uses it |
 *
 * The bytes are stored exactly as given (ADR 0013: nothing of an incoming file is rewritten). A QTI
 * document must have a `.xml` name (`cp.import-extension`, error); the name is checked like a rename
 * (`checkNewFile`). A document that does not parse as its kind (an invalid item) is still added, as
 * a resource of its kind without generated metadata, so the validator can report it. Nothing changes
 * when `ok` is false.
 */

export type ImportKind =
  'item' | 'stimulus' | 'test' | 'section' | 'usage-data' | 'fragment' | 'file';

export interface ImportFile {
  /** Package path of the new file (folder and name). */
  readonly path: string;
  readonly bytes: Uint8Array;
  /** The resource identifier of the document that needs a section, usage data or fragment file (PKG-03). */
  readonly dependencyOf?: string;
}

export interface ImportFileResult {
  readonly ok: boolean;
  readonly kind: ImportKind | undefined;
  /** The path as written (the name may have been normalised, e.g. `./`). */
  readonly path: string | undefined;
  /** The resource identifier; `undefined` for a plain file. */
  readonly identifier: string | undefined;
  readonly messages: readonly PackageMessage[];
}

const USAGE_DATA_NAMESPACE = 'http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0';

const RESOURCE_TYPES = {
  item: 'imsqti_item_xmlv3p0',
  stimulus: 'imsqti_stimulus_xmlv3p0',
  test: 'imsqti_test_xmlv3p0',
  section: 'imsqti_section_xmlv3p0',
  'usage-data': 'qtiusagedata/xml',
  fragment: 'imsqti_fragment_xmlv3p0',
} as const;

/** The kind of a file by its content. */
export function detectKind(bytes: Uint8Array): ImportKind {
  let root: XmlElement;
  try {
    root = parseXml(bytesToText(bytes)).root;
  } catch {
    return 'file';
  }
  if (root.ns === QTI_ASI_NAMESPACE) {
    if (root.name === 'qti-assessment-item') return 'item';
    if (root.name === 'qti-assessment-stimulus') return 'stimulus';
    if (root.name === 'qti-assessment-test') return 'test';
    if (root.name === 'qti-assessment-section') return 'section';
    return 'fragment';
  }
  if (root.ns === USAGE_DATA_NAMESPACE && root.name === 'usageData') return 'usage-data';
  return 'file';
}

function kept(from: string | undefined, on: string | undefined): { from: string; on: string }[] {
  return from === undefined || on === undefined ? [] : [{ from, on }];
}

export function importFile(pkg: QtiPackage, init: ImportFile): ImportFileResult {
  const kind = detectKind(init.bytes);
  const fail = (messages: PackageMessage[]): ImportFileResult => ({
    ok: false,
    kind,
    path: undefined,
    identifier: undefined,
    messages,
  });
  const check = checkNewFile(pkg, init.path);
  if (!check.ok) return fail(check.messages);
  const path = check.to;
  if (kind !== 'file' && !path.toLowerCase().endsWith('.xml'))
    return fail([{ code: 'cp.import-extension', severity: 'error', params: { path, kind } }]);

  if (kind === 'file') {
    pkg.files.set(path, init.bytes);
    return {
      ok: true,
      kind,
      path,
      identifier: undefined,
      messages: [...check.messages, ...finalizePackage(pkg)],
    };
  }

  if (kind === 'section' || kind === 'usage-data' || kind === 'fragment') {
    const r = addTypedResource(pkg, {
      href: path,
      type: RESOURCE_TYPES[kind],
      data: init.bytes,
      ...(init.dependencyOf === undefined ? {} : { dependencyOf: init.dependencyOf }),
    });
    const ok = r.identifier !== undefined;
    return {
      ok,
      kind,
      path: ok ? path : undefined,
      identifier: r.identifier,
      messages: ok
        ? [
            ...r.messages,
            // the document does not include the fragment yet: this call must not prune it
            ...finalizePackage(pkg, { keepDependencies: kept(init.dependencyOf, r.identifier) }),
          ]
        : r.messages,
    };
  }

  const text = bytesToText(init.bytes);
  const known = new Set(getResources(pkg.manifest.root).map((r) => r.identifier));
  let identifier: string | undefined;
  try {
    if (kind === 'item') addItem(pkg, parseItem(text), { path });
    else if (kind === 'stimulus') addStimulus(pkg, parseStimulus(text), { path });
    else {
      const id = parseXml(text).root.attributes['identifier'];
      identifier = uniqueId(pkg, `RES-${id ?? 'test'}`);
      addResource(pkg.manifest.root, {
        identifier,
        type: RESOURCE_TYPES.test,
        href: path,
        files: [path],
      });
    }
  } catch {
    // an item or stimulus that does not parse as its kind: kept as it came, as a bare resource (ADR 0013)
    const id = parseXml(text).root.attributes['identifier'];
    identifier = uniqueId(pkg, `RES-${id ?? kind}`);
    addResource(pkg.manifest.root, {
      identifier,
      type: RESOURCE_TYPES[kind],
      href: path,
      files: [path],
    });
  }
  identifier ??= getResources(pkg.manifest.root).find((r) => !known.has(r.identifier))?.identifier;
  // the bytes as they came, not as the model writes them
  pkg.files.set(path, init.bytes);
  return {
    ok: true,
    kind,
    path,
    identifier,
    messages: [...check.messages, ...finalizePackage(pkg)],
  };
}

/**
 * A QTI document that is in the package but has no resource of its own (impl§6.2: the `href` of a
 * resource names the document): the resource is made, of the type its content says (item, stimulus,
 * test or section), and the document stays as it is. The identifier is `RES-` plus the identifier
 * of the document. Returns the identifier of the resource that lists `path`, made now or there
 * already; `undefined` when the file is not there or is not such a document.
 */
export function ensureResource(pkg: QtiPackage, path: string): string | undefined {
  const bytes = pkg.files.get(path);
  if (!bytes) return undefined;
  const listed = getResources(pkg.manifest.root).find(
    (r) =>
      r.href !== undefined &&
      resolvePackagePath(baseOf(pkg.manifest.root, r.element) + 'x', r.href) === path,
  );
  if (listed) return listed.identifier;
  const kind = detectKind(bytes);
  if (kind !== 'item' && kind !== 'stimulus' && kind !== 'test' && kind !== 'section')
    return undefined;
  const id = parseXml(bytesToText(bytes)).root.attributes['identifier'];
  const identifier = uniqueId(pkg, `RES-${id ?? kind}`);
  addResource(pkg.manifest.root, {
    identifier,
    type: RESOURCE_TYPES[kind],
    href: path,
    files: [path],
  });
  return identifier;
}
