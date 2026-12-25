import {
  convertPackage,
  convertQti2,
  decodeXml,
  readManifest2,
  type ImportMessage,
  type ImportReport,
  type PackageReport,
} from '@qti3-editor/qti-import';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, type PackageData } from '@qti3-editor/platform';
import { indexPackage } from '../package/lines';
import { appTool } from '../appTool';
import { packageDataWithMedia } from '../media';
import { plainOf } from './report';

const firstPlain = (messages: readonly ImportMessage[]): string => {
  const first = messages[0];
  return first ? plainOf(first) : '';
};

/** What the import made of a file: a new package in memory, with what the converter reported. */
export type Prepared =
  | {
      readonly kind: 'item' | 'package';
      readonly data: PackageData;
      readonly version: '2.1' | '2.2' | null;
      /** The reports by package path (an item import has one). */
      readonly reports: Readonly<Record<string, ImportReport>>;
      /** The messages about the package list itself, and what was left out; `null` for one item. */
      readonly manifest: ImportReport | null;
      readonly omitted: readonly string[];
      /** Paths that carry something that was not converted: their label status is draft. */
      readonly drafts: readonly string[];
    }
  | { readonly kind: 'refused'; readonly reason: string };

const NS_2X =
  /xmlns(?::[\w.-]+)?\s*=\s*["']http:\/\/www\.imsglobal\.org\/xsd\/(?:apip\/apipv1p0\/(?:qtiitem\/)?)?(?:imsqti_v2p\d|imsqti_v1p\d|ims_qtiasiv1p\d)/;

const decoder = new TextDecoder();

/** Whether this file is QTI before 3.0 (one item file or a package with a 2.x manifest). */
export function isQti2(data: PackageData): boolean {
  const manifest = data.files.find((f) => f.path === cp.MANIFEST_PATH);
  if (manifest) return readManifest2(decoder.decode(manifest.bytes)) !== null;
  const only = data.files.length === 1 ? data.files[0] : undefined;
  if (!only || !/\.xml$/i.test(only.path)) return false;
  return NS_2X.test(decoder.decode(only.bytes.subarray(0, 4000)));
}

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

const toolOption = (): { tool: { name: string; version: string } } => ({ tool: appTool() });

const atRoot = (data: PackageData): PackageData => {
  try {
    return createPackageData(cp.entriesAtRoot(data.files));
  } catch {
    return data; // two files that end up with one path: read the package as it came
  }
};

/**
 * Converts a QTI 2.1/2.2 file or package (ADR 0063). `null` when the file is not QTI 2.x at all: the
 * caller opens it as it always did. The result is a package in memory that has never been saved.
 * `beside` are the files next to a single item file: those its item names go into the package.
 */
export function prepareImport(
  opened: PackageData,
  markerText: (message: ImportMessage) => string,
  beside: ReadonlyMap<string, Uint8Array> = new Map(),
): Prepared | null {
  // `IMSMANIFEST.XML`, or a package zipped with its folder, is read as the editor reads a 3.0 package
  const data = atRoot(opened);
  if (!isQti2(data)) return null;
  const hasManifest = data.files.some((f) => f.path === cp.MANIFEST_PATH);
  return hasManifest ? preparePackage(data, markerText) : prepareItem(data, markerText, beside);
}

function prepareItem(
  data: PackageData,
  markerText: (message: ImportMessage) => string,
  beside: ReadonlyMap<string, Uint8Array>,
): Prepared {
  const file = data.files[0];
  if (!file) return { kind: 'refused', reason: '' };
  const result = convertQti2(decodeXml(file.bytes), { markerText, ...toolOption() });
  if (result.output === null)
    return { kind: 'refused', reason: firstPlain(result.report.messages) };
  const path = cp.normalisePackagePath(baseName(file.path)) ?? 'item.xml';
  const pkg = cp.createEmptyPackage();
  cp.addItem(pkg, parseItem(result.output), { path });
  if (result.report.draft) cp.markAsDraft(pkg);
  const out = cp.toPackageData(pkg).data;
  return {
    kind: 'item',
    data: packageDataWithMedia(createPackageData(out.files), path, beside).data,
    version: result.report.version,
    reports: { [path]: result.report },
    manifest: null,
    omitted: [],
    drafts: result.report.draft ? [path] : [],
  };
}

function preparePackage(
  data: PackageData,
  markerText: (message: ImportMessage) => string,
): Prepared {
  const result = convertPackage(new Map(data.files.map((f) => [f.path, f.bytes])), {
    markerText,
    ...toolOption(),
  });
  if (!result.files)
    return { kind: 'refused', reason: firstPlain(result.report.manifest.messages) };
  let files = createPackageData([...result.files].map(([path, bytes]) => ({ path, bytes })));
  const report: PackageReport = result.report;
  if (report.drafts.length > 0) {
    const pkg = cp.openPackageData(files).opened?.package;
    if (pkg) {
      const index = indexPackage(pkg);
      const owners = report.drafts.flatMap((path) => {
        const resource = index.byPath.get(path)?.resource;
        return resource ? [{ resource }] : [];
      });
      if (owners.length > 0) cp.markAsDraft(pkg, owners);
      files = createPackageData(cp.toPackageData(pkg, { finalize: false }).data.files);
    }
  }
  return {
    kind: 'package',
    data: files,
    version: report.version,
    reports: report.documents,
    manifest: report.manifest,
    omitted: report.omitted,
    drafts: report.drafts,
  };
}
