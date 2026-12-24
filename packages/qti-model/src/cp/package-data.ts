/**
 * The bridge between the files the platform layer reads and writes (`PackageData`: a list of
 * `{ path, bytes }`) and the package model of this directory. The platform knows only bytes
 * (ADR 0004); this module is what the shell calls after `openPackage()` and before `save()`.
 * The types are structural so that qti-model does not import the platform.
 *
 * - {@link openPackageData}: a content package (with `imsmanifest.xml`) is read with `readPackage`.
 *   A single loose QTI document (item, stimulus or test) becomes a package with one resource, so
 *   that the rest of the app has one model (impl§6: a QTI file on its own is a valid thing to open,
 *   `QTI Item` etc. in `schema`).
 * - {@link toPackageData}: finalises the resources (dependencies, media, pruning) and writes the
 *   package as CP 3.0.1 files, ready for `StorageDocument.save` (zip) or a folder.
 * - {@link singleDocumentData}: the one document of a package that was opened loose and is still
 *   only that, for a save as a single `.xml`.
 */
import { QtiParseError } from '../errors';
import { parseItem, parseStimulus } from '../item';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { parseXml } from '../xml/parse';
import { getResources, type PackageMessage } from './manifest';
import { MANIFEST_PATH } from './namespaces';
import {
  addItem,
  addStimulus,
  addTest,
  bytesToText,
  createPackage,
  finalizePackage,
  manifestCasedPath,
  normalisePackagePath,
  readPackage,
  wrapperFolder,
  writePackage,
  type QtiPackage,
} from './package';

export interface PackageDataLike {
  readonly files: ReadonlyArray<{ readonly path: string; readonly bytes: Uint8Array }>;
}

export type OpenedKind = 'package' | 'item' | 'stimulus' | 'test';

export interface OpenedQtiPackage {
  readonly package: QtiPackage;
  /** `'package'`: it had a manifest. Else the kind of the one loose document it was. */
  readonly kind: OpenedKind;
  /** The package path of the loose document (`kind` is not `'package'`). */
  readonly loosePath?: string;
}

const ROOTS: Readonly<Record<string, Exclude<OpenedKind, 'package'>>> = {
  'qti-assessment-item': 'item',
  'qti-assessment-stimulus': 'stimulus',
  'qti-assessment-test': 'test',
};

const ncName = (s: string): string => {
  const t = s.replace(/[^A-Za-z0-9._-]/g, '_');
  return /^[A-Za-z_]/.test(t) ? t : `_${t}`;
};

/**
 * Opens what the platform read: a package, or one loose QTI file.
 * `opened` is `undefined` (with an error message) when it is neither: no manifest and not a single
 * readable QTI document (`cp.no-manifest`, `cp.not-qti`), or a manifest that cannot be read.
 */
export function openPackageData(data: PackageDataLike): {
  opened: OpenedQtiPackage | undefined;
  messages: PackageMessage[];
} {
  const input = data.files.map((f) => [f.path, f.bytes] as const);
  const normal = input.map(([p]) => manifestCasedPath(normalisePackagePath(p) ?? p));
  if (normal.includes(MANIFEST_PATH) || wrapperFolder(normal) !== undefined) {
    const r = readPackage(input);
    return {
      opened: r.package ? { package: r.package, kind: 'package' } : undefined,
      messages: r.messages,
    };
  }
  const only = data.files.length === 1 ? data.files[0] : undefined;
  const notQti = (code: string): { opened: undefined; messages: PackageMessage[] } => ({
    opened: undefined,
    messages: [{ code, params: { path: only?.path ?? '' }, severity: 'error' }],
  });
  if (!only || !/\.xml$/i.test(only.path)) {
    return {
      opened: undefined,
      messages: [{ code: 'cp.no-manifest', params: { path: MANIFEST_PATH }, severity: 'error' }],
    };
  }
  let xml: string;
  let kind: Exclude<OpenedKind, 'package'> | undefined;
  try {
    xml = bytesToText(only.bytes);
    const root = parseXml(xml).root;
    kind = root.ns === QTI_ASI_NAMESPACE ? ROOTS[root.name] : undefined;
  } catch (e) {
    if (e instanceof QtiParseError)
      return {
        opened: undefined,
        messages: [
          {
            code: e.code,
            params: {
              ...e.params,
              path: only.path,
              ...(e.line === undefined ? {} : { line: e.line }),
            },
            severity: 'error',
          },
        ],
      };
    throw e;
  }
  if (!kind) return notQti('cp.not-qti');
  // The loose document keeps its name and sits at the root, so that relative references to files
  // next to it mean the same thing inside the package.
  const stem = only.path.replace(/^.*\//, '').replace(/\.xml$/i, '');
  const pkg = createPackage({
    identifier: ncName(`PKG-${stem}`),
    schema: kind === 'item' ? 'QTI Item' : kind === 'test' ? 'QTI Test' : 'QTI Package',
  });
  const path = only.path.replace(/^.*\//, '');
  if (kind === 'item') addItem(pkg, parseItem(xml), { path });
  else if (kind === 'stimulus') addStimulus(pkg, parseStimulus(xml), { path });
  else addTest(pkg, xml, { path, identifier: stem });
  return { opened: { package: pkg, kind, loosePath: path }, messages: [] };
}

/**
 * The files to hand to `StorageDocument.save`/`saveAs` (zip or folder). The resources are finalised
 * first unless `finalize` is `false`; the messages are those of finalising and writing (problems
 * with the package are messages, saving is never blocked: ADR 0013).
 */
export function toPackageData(
  pkg: QtiPackage,
  options: { finalize?: boolean; pretty?: boolean } = {},
): { data: { files: Array<{ path: string; bytes: Uint8Array }> }; messages: PackageMessage[] } {
  const messages = options.finalize === false ? [] : finalizePackage(pkg);
  const written = writePackage(pkg, options.pretty === undefined ? {} : { pretty: options.pretty });
  messages.push(...written.messages);
  return {
    data: { files: [...written.files].map(([path, bytes]) => ({ path, bytes })) },
    messages,
  };
}

/**
 * For a save as one `.xml` (platform format `'xml'`): the document of a package that is nothing but
 * one QTI document, in the shape `StorageDocument.save` takes. `undefined` when the package has more
 * than one resource or file, so that the caller offers zip or folder instead.
 */
export function singleDocumentData(
  pkg: QtiPackage,
): { files: Array<{ path: string; bytes: Uint8Array }> } | undefined {
  const resources = getResources(pkg.manifest.root);
  if (pkg.files.size !== 1 || resources.length !== 1) return undefined;
  const [path, bytes] = [...pkg.files][0] as [string, Uint8Array];
  const type = resources[0]?.type ?? '';
  return /^imsqti_(item|stimulus|test)_xmlv3p0$/.test(type)
    ? { files: [{ path, bytes }] }
    : undefined;
}
