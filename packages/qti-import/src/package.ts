/**
 * Converts a QTI 2.1 or 2.2 content package to a QTI 3.0.1 content package (ADR 0063, step 3): the manifest
 * (`convertManifest`), each QTI document of it (through `convertDocument`; items by `convertQti2`, tests, sections and stimuli by
 * `convertTestDocument`, unless told otherwise), the usage data, and every other file as it is. The input is never changed: the result is a new
 * map of files. Nothing is left out without a message in the report.
 */
import {
  cp,
  parseXml,
  serializeXml,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { convertQti2, type ConvertOptions } from './convert';
import { convertTestDocument } from './convert-test';
import { integerExpectations } from './score';
import { convertManifest, readManifest2, type ResourceRole } from './manifest';
import { decodeXml, withoutApipProfile } from './source';
import { makeReport, type ConvertResult, type ImportMessage, type ImportReport } from './report';

export type DocumentKind = Exclude<ResourceRole, 'usagedata' | 'webcontent' | 'other'>;

export interface PackageOptions extends ConvertOptions {
  /**
   * Converts one QTI 2.x document of the package. `undefined` for a kind that is not converted (yet): the
   * resource is then left out with an error message. The default converts items with `convertQti2`.
   */
  convertDocument?: (xml: string, kind: DocumentKind) => ConvertResult | undefined;
}

export interface PackageReport {
  readonly version: '2.1' | '2.2' | null;
  /** The messages about the manifest and the usage data. */
  readonly manifest: ImportReport;
  /** The report of each converted document, by package path. */
  readonly documents: Readonly<Record<string, ImportReport>>;
  /** Package paths of the documents that came out with something not converted: they become drafts (ADR 0063). */
  readonly drafts: readonly string[];
  /** Identifiers of resources left out of the package. */
  readonly omitted: readonly string[];
  readonly counts: { readonly info: number; readonly warning: number; readonly error: number };
}

export interface PackageResult {
  /** The QTI 3.0.1 package; `null` when the input is not a QTI 2.1 or 2.2 package. */
  readonly files: Map<string, Uint8Array> | null;
  readonly report: PackageReport;
}

const NS_USAGE_3 = 'http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0';
const USAGE_SCHEMA_LOCATION =
  'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_usagedatav3p0_v1p0.xsd';

/**
 * A usage-data file (statistics about items): the namespace of its elements moves to the 3.0 one, the schema
 * location with it; names and values stay. A file in another vocabulary is kept as it is, with a warning.
 */
/**
 * An item resource whose file holds another kind of document: inside a package that is a file that
 * is not what the packing list says (`wrong-root`), not "open the zip file", for the package is
 * the zip file. A conversion that failed (`variant` failed) stays as it is.
 */
function asWrongRoot(r: ConvertResult, kind: NonNullable<ImportMessage['kind']>): ConvertResult {
  if (r.output !== null) return r;
  const wrong = r.report.messages.find(
    (m) => m.code === 'import.unsupported-root' && m.variant !== 'failed',
  );
  if (!wrong) return r;
  return {
    output: null,
    report: makeReport(r.report.version, [
      { level: 'error', code: 'import.wrong-root', path: '/', kind, text: wrong.text },
    ]),
  };
}

export function convertUsageData(xml: string): ConvertResult {
  const messages: ImportMessage[] = [];
  if (xml.trim() === '')
    return {
      output: xml,
      report: makeReport(null, [
        {
          level: 'info',
          code: 'import.usagedata',
          text: 'The usage-data file is empty; it is kept as it is.',
          path: '/',
          variant: 'empty',
        },
      ]),
    };
  let doc: XmlDocument;
  try {
    doc = parseXml(xml);
  } catch (e) {
    messages.push({
      level: 'error',
      code: 'import.not-xml',
      text: `The usage data is not well-formed XML: ${(e as Error).message}`,
      path: '/',
      variant: 'usage-data',
    });
    return { output: null, report: makeReport(null, messages) };
  }
  const old = doc.root.ns?.match(/^http:\/\/www\.imsglobal\.org\/xsd\/imsqti_usagedata_v2p([12])$/);
  if (doc.root.name !== 'usageData' || !old) {
    messages.push({
      level: 'warning',
      code: 'import.usagedata',
      text: 'This usage-data file is not in the QTI 2.x usage-data format; it is kept as it is.',
      path: '/',
      variant: 'unknown',
    });
    return { output: xml, report: makeReport(null, messages) };
  }
  const move = (el: XmlElement): XmlElement => ({
    ...el,
    ns: el.ns === doc.root.ns ? NS_USAGE_3 : el.ns,
    namespaces: Object.fromEntries(
      Object.entries(el.namespaces).map(([p, u]) => [p, u === doc.root.ns ? NS_USAGE_3 : u]),
    ),
    attributes:
      el === doc.root && el.attributes['xsi:schemaLocation'] !== undefined
        ? { ...el.attributes, 'xsi:schemaLocation': `${NS_USAGE_3} ${USAGE_SCHEMA_LOCATION}` }
        : el.attributes,
    children: el.children.map((c) => (c.kind === 'element' ? move(c) : c)),
  });
  messages.push({
    level: 'info',
    code: 'import.usagedata',
    text: `The usage data is written in the QTI 3.0 namespace (from QTI 2.${old[1] ?? ''}).`,
    path: '/usageData',
    variant: 'converted',
  });
  return {
    output: serializeXml({ ...doc, root: move(doc.root) }),
    report: makeReport(null, messages),
  };
}

/** The files an adaptive selection (IMS CAT) of a converted test or section refers to, as package paths. */
function catFilesOf(
  output: string,
  documentPath: string,
): Array<{ kind: 'usagedata' | 'metadata' | 'settings'; path: string }> {
  const dir = documentPath.includes('/')
    ? documentPath.slice(0, documentPath.lastIndexOf('/'))
    : '';
  const kinds = {
    'usagedata-ref': 'usagedata',
    'metadata-ref': 'metadata',
    'adaptive-settings-ref': 'settings',
  } as const;
  const out: Array<{ kind: 'usagedata' | 'metadata' | 'settings'; path: string }> = [];
  for (const m of output.matchAll(
    /<qti-(usagedata-ref|metadata-ref|adaptive-settings-ref)\b[^>]*?\bhref="([^"]*)"/g,
  )) {
    const href = m[2] ?? '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) continue; // a URL, not a file of the package
    const parts = (dir === '' ? [] : dir.split('/')).concat(decodeURI(href).split('/'));
    const stack: string[] = [];
    for (const part of parts) {
      if (part === '..') stack.pop();
      else if (part !== '.' && part !== '') stack.push(part);
    }
    out.push({ kind: kinds[m[1] as keyof typeof kinds], path: stack.join('/') });
  }
  return out;
}

const encoder = new TextEncoder();

const ROOT_KINDS: Readonly<Record<string, DocumentKind>> = {
  assessmentItem: 'item',
  assessmentTest: 'test',
  assessmentSection: 'section',
  assessmentStimulus: 'stimulus',
};

/** The kind of a QTI 2.1 or 2.2 document; `undefined` for any other file (web content, data). */
function kindOf2x(xml: string): DocumentKind | undefined {
  const head = withoutApipProfile(xml.slice(0, 20000)).replace(/<!--[\s\S]*?(-->|$)/g, '');
  const root = /<(?![?!])(?:[\w.-]+:)?([\w.-]+)[^>]*>/.exec(head);
  return root && /imsqti_v2p[12]["']/.test(root[0]) ? ROOT_KINDS[root[1] ?? ''] : undefined;
}

/** The item outcomes that some test or section of the package needs to be whole numbers. */
function expectedByTests(input: ReadonlyMap<string, Uint8Array>): Set<string> {
  const found = new Set<string>();
  for (const [path, bytes] of input) {
    if (!/\.xml$/i.test(path)) continue;
    const xml = decodeXml(bytes);
    const kind = kindOf2x(xml);
    if (kind !== 'test' && kind !== 'section') continue;
    const { output } = convertTestDocument(xml, kind);
    if (output !== null) for (const id of integerExpectations(parseXml(output).root)) found.add(id);
  }
  return found;
}

/** A resource type that names only the QTI version, as older tools wrote it (`imsqti_v2p1`). */
const VERSION_ONLY_TYPE = /(\stype\s*=\s*["'])imsqti_v2p([12])(?=["'])/;

/**
 * The manifest with each `imsqti_v2p1`/`imsqti_v2p2` resource type written as the full 2.x type of the
 * document it lists (`imsqti_item_xmlv2p1`): the document says what it is. The official PCI example
 * package (`sample_pci.zip`) has such a type. Text in, text out, so the line numbers of messages hold.
 */
function withFullTypes(manifest: string, input: ReadonlyMap<string, Uint8Array>): string {
  return manifest.replace(/<(?:[\w.-]+:)?resource\s[^>]*>/g, (tag) => {
    if (!VERSION_ONLY_TYPE.test(tag)) return tag;
    const href = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(tag);
    const path = cp.resolvePackagePath('x', href?.[1] ?? href?.[2] ?? '');
    const bytes = path === undefined ? undefined : input.get(path);
    const kind = bytes ? kindOf2x(decodeXml(bytes)) : undefined;
    return kind ? tag.replace(VERSION_ONLY_TYPE, `$1imsqti_${kind}_xmlv2p$2`) : tag;
  });
}

/** Converts a package given as a map of package paths to bytes. The manifest is `imsmanifest.xml`. */
export function convertPackage(
  input: ReadonlyMap<string, Uint8Array>,
  options: PackageOptions = {},
): PackageResult {
  const noPackage = (
    text: string,
    code: ImportMessage['code'],
    variant?: ImportMessage['variant'],
  ): PackageResult => {
    const manifest = makeReport(null, [
      { level: 'error', code, text, path: '/', ...(variant ? { variant } : {}) },
    ]);
    return {
      files: null,
      report: {
        version: null,
        manifest,
        documents: {},
        drafts: [],
        omitted: [],
        counts: manifest.counts,
      },
    };
  };
  const manifestBytes = input.get(cp.MANIFEST_PATH);
  if (!manifestBytes) return noPackage('The package has no imsmanifest.xml.', 'import.not-qti2');
  const manifestText = withFullTypes(decodeXml(manifestBytes), input);
  const read = readManifest2(manifestText);
  if (!read) {
    const probe = convertManifest(manifestText);
    return noPackage(
      probe.report.messages[0]?.text ?? 'The manifest cannot be read.',
      probe.report.messages[0]?.code ?? 'import.not-qti2',
      probe.report.messages[0]?.variant,
    );
  }

  const itemOptions = { ...options, keepInteger: expectedByTests(input) };
  const convertDocument =
    options.convertDocument ??
    ((xml: string, kind: DocumentKind) =>
      kind === 'item'
        ? asWrongRoot(convertQti2(xml, itemOptions), 'item')
        : kind === 'test' || kind === 'section' || kind === 'stimulus'
          ? convertTestDocument(xml, kind, options)
          : undefined);
  const files = new Map(input);
  files.delete(cp.MANIFEST_PATH);
  const documents: Record<string, ImportReport> = {};
  const drafts: string[] = [];
  const omit = new Map<string, string>();
  const extra: ImportMessage[] = [];

  for (const r of read.resources) {
    if (r.role === 'webcontent' || r.role === 'other' || r.path === undefined) continue;
    const bytes = input.get(r.path);
    if (!bytes) {
      omit.set(r.identifier, `its file ${r.path} is not in the package.`);
      continue;
    }
    const xml = decodeXml(bytes);
    const result: ConvertResult | undefined =
      r.role === 'usagedata' ? convertUsageData(xml) : convertDocument(xml, r.role);
    if (result === undefined) {
      omit.set(r.identifier, `a QTI ${read.version ?? '2.x'} ${r.role} cannot be converted yet.`);
      files.delete(r.path);
      continue;
    }
    documents[r.path] = result.report;
    if (result.output === null) {
      omit.set(
        r.identifier,
        result.report.messages.find((m) => m.level === 'error')?.text ??
          'it could not be converted.',
      );
      files.delete(r.path);
      continue;
    }
    files.set(r.path, encoder.encode(result.output));
    if (result.report.draft) drafts.push(r.path);
    if (r.role === 'test' || r.role === 'section')
      for (const ref of catFilesOf(result.output, r.path)) {
        const file = files.get(ref.path);
        if (!file || documents[ref.path]) continue;
        if (ref.kind === 'usagedata') {
          const u = convertUsageData(decodeXml(file));
          documents[ref.path] = u.report;
          if (u.output !== null) files.set(ref.path, encoder.encode(u.output));
        } else
          documents[ref.path] = makeReport(read.version, [
            {
              level: 'info',
              code: 'import.cat-file-kept',
              text: `The file ${ref.path} is data of the adaptive engine (${ref.kind}); it has no QTI format and is kept as it is.`,
              path: '/',
            },
          ]);
      }
  }

  // A document the packing list does not name as a resource of its own would stay QTI 2.x inside a
  // 3.0 package: it is converted too.
  for (const [path, bytes] of input) {
    if (documents[path] || !files.has(path) || !/\.xml$/i.test(path)) continue;
    const xml = decodeXml(bytes);
    const kind = kindOf2x(xml);
    if (!kind) continue;
    const result = convertDocument(xml, kind);
    if (!result || result.output === null) {
      if (result) documents[path] = result.report;
      continue;
    }
    documents[path] = makeReport(result.report.version, [
      {
        level: 'info',
        code: 'import.unlisted-converted',
        text: `${path} is not a resource of its own in the manifest; it was converted too.`,
        path: '/',
      },
      ...result.report.messages,
    ]);
    files.set(path, encoder.encode(result.output));
    if (result.report.draft) drafts.push(path);
  }

  const manifest = convertManifest(manifestText, { omit });
  if (manifest.output === null)
    return noPackage(
      manifest.report.messages[0]?.text ?? '',
      'import.not-qti2',
      manifest.report.messages[0]?.variant,
    );
  files.set(cp.MANIFEST_PATH, encoder.encode(manifest.output));
  const manifestReport = makeReport(read.version, [...manifest.report.messages, ...extra]);
  const all = [manifestReport, ...Object.values(documents)];
  const counts = { info: 0, warning: 0, error: 0 };
  for (const rep of all)
    for (const k of ['info', 'warning', 'error'] as const) counts[k] += rep.counts[k];
  return {
    files,
    report: {
      version: read.version,
      manifest: manifestReport,
      documents,
      drafts,
      omitted: [...omit.keys()],
      counts,
    },
  };
}
