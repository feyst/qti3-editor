import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { XmllintCrashError, memoryPages, runXmllint } from '@qti3-editor/xmllint-runner';
import { XSD_DIR, xsdAvailable } from './paths';
import { readXmlText, rootInfo } from './xml-text';

/** QTI version to validate against. The editor targets 3.0.1; 3.0.0 is for old material. */
export type QtiVersion = '3.0.0' | '3.0.1';

/** Schema ids as in spec/xsd/roots.json. */
export type SchemaId =
  | 'asi-3.0.1'
  | 'asi-3.0.0'
  | 'cp-3.0.1'
  | 'cp-3.0.0'
  | 'md-3.0'
  | 'pnp-3.0'
  | 'result-3.0'
  | 'usagedata-3.0';

export interface ValidateOptions {
  /** Default `3.0.1`. Picks the ASI or content-packaging XSD for that version. */
  readonly version?: QtiVersion;
  /** Overrides the schema chosen from the root namespace and `version`. */
  readonly schema?: SchemaId;
}

export interface ValidationIssue {
  readonly line: number | null;
  readonly message: string;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly schema: SchemaId;
  readonly errors: readonly ValidationIssue[];
}

/** Thrown by `expectValidQti`; `message` is a readable multi-line report. */
export class QtiValidationError extends Error {
  readonly result: ValidationResult;
  constructor(message: string, result: ValidationResult) {
    super(message);
    this.name = 'QtiValidationError';
    this.result = result;
  }
}

export const DEFAULT_VERSION: QtiVersion = '3.0.1';

/** Namespace of the document element -> schema family. */
const NAMESPACE_FAMILY: Readonly<Record<string, 'asi' | 'cp' | SchemaId>> = {
  'http://www.imsglobal.org/xsd/imsqtiasi_v3p0': 'asi',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1': 'cp',
  'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0': 'md-3.0',
  'http://www.imsglobal.org/xsd/imsqti_result_v3p0': 'result-3.0',
  'http://www.imsglobal.org/xsd/imsqti_usagedata_v3p0': 'usagedata-3.0',
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imsafa3p0pnp_v1p0': 'pnp-3.0',
};

/** Picks the schema for a document; `null` if the root is not a QTI 3 namespace. */
export function selectSchema(xml: string, options: ValidateOptions = {}): SchemaId | null {
  if (options.schema) return options.schema;
  const ns = rootInfo(xml)?.namespace;
  const family = ns ? NAMESPACE_FAMILY[ns] : undefined;
  if (!family) return null;
  if (family === 'asi' || family === 'cp') {
    return `${family}-${options.version ?? DEFAULT_VERSION}`;
  }
  return family;
}

interface SchemaSet {
  readonly schema: { fileName: string; contents: string }[];
  readonly preload: { fileName: string; contents: string }[];
}

let catalogCache: Map<string, string> | undefined;
let rootsCache: Record<string, string> | undefined;
const schemaSets = new Map<SchemaId, SchemaSet>();

function loadCatalog(): { catalog: Map<string, string>; roots: Record<string, string> } {
  if (!xsdAvailable()) {
    throw new Error(
      'spec/xsd is missing: run spec/fetch.sh first (see packages/conformance/README.md)',
    );
  }
  catalogCache ??= new Map(
    [
      ...readFileSync(join(XSD_DIR, 'catalog.xml'), 'utf8').matchAll(
        /<uri name="([^"]+)" uri="([^"]+)"/g,
      ),
    ].flatMap((m) => (m[1] && m[2] ? [[m[1], m[2]] as const] : [])),
  );
  rootsCache ??= JSON.parse(readFileSync(join(XSD_DIR, 'roots.json'), 'utf8')) as Record<
    string,
    string
  >;
  return { catalog: catalogCache, roots: rootsCache };
}

/**
 * Loads a root XSD plus everything it imports from spec/xsd. Remote schemaLocations are
 * rewritten to flat in-memory file names (basenames are unique in the set); the files on disk
 * are never modified.
 */
function loadSchemaSet(id: SchemaId): SchemaSet {
  const cached = schemaSets.get(id);
  if (cached) return cached;
  const { catalog, roots } = loadCatalog();
  const rootRel = roots[id];
  if (!rootRel) throw new Error(`unknown schema id ${id}`);
  const files = new Map<string, string>();
  const queue = [rootRel];
  for (let rel = queue.shift(); rel !== undefined; rel = queue.shift()) {
    const name = basename(rel);
    if (files.has(name)) continue;
    const remote = [...catalog].find(([, v]) => v === rel)?.[0];
    const text = readXmlText(join(XSD_DIR, rel)).replace(
      /(<xs(?:d)?:(?:import|include|redefine)\b[^>]*?schemaLocation\s*=\s*["'])([^"']+)(["'])/g,
      (_all, a: string, loc: string, z: string) => {
        const abs = remote ? new URL(loc, remote).href : loc;
        const target = catalog.get(abs);
        if (!target) throw new Error(`no local copy for ${abs} (imported from ${rel})`);
        queue.push(target);
        return a + basename(target) + z;
      },
    );
    files.set(name, text);
  }
  const entries = [...files].map(([fileName, contents]) => ({ fileName, contents }));
  const [first, ...rest] = entries;
  if (!first) throw new Error(`empty schema set for ${id}`);
  const set = { schema: [first], preload: rest };
  schemaSets.set(id, set);
  return set;
}

/** Validates documents against one schema in a single xmllint run. */
async function runBatch(id: SchemaId, docs: readonly string[]): Promise<ValidationResult[]> {
  const { schema, preload } = loadSchemaSet(id);
  const names = docs.map((_, i) => `doc${String(i)}.xml`);
  // In a child process: see @qti3-editor/xmllint-runner (xmllint-wasm's worker threads crash Node now and then).
  const { errors: allErrors } = await runXmllint({
    xml: docs.map((contents, i) => ({ fileName: names[i] ?? '', contents })),
    schema,
    preload,
    initialMemoryPages: 256 * 16,
    maxMemoryPages: 2 * memoryPages.GiB,
  });
  if (docs.length > 1 && allErrors.some((e) => !e.loc || !names.includes(e.loc.fileName))) {
    throw new Error('unattributed error');
  }
  return docs.map((_, i) => {
    const errors = allErrors
      .filter((e) => (docs.length === 1 ? true : e.loc?.fileName === names[i]))
      .map((e) => ({ line: e.loc?.lineNumber ?? null, message: e.message.trim() }));
    return { valid: errors.length === 0, schema: id, errors };
  });
}

/**
 * Validates every document of one schema. A batch that throws (typically a document that is
 * not well-formed) is retried one document at a time so the failure lands on the right file.
 */
async function validateGroup(id: SchemaId, docs: readonly string[]): Promise<ValidationResult[]> {
  // Every xmllint run compiles the schema (seconds for the ASI XSD) and is one child process, so
  // the documents are cut into at most PARALLEL chunks of at least MIN_CHUNK that run side by side.
  const MIN_CHUNK = 40;
  const PARALLEL = 4;
  const chunks: string[][] = [];
  const size = Math.max(MIN_CHUNK, Math.ceil(docs.length / PARALLEL));
  for (let i = 0; i < docs.length; i += size) chunks.push(docs.slice(i, i + size));
  const results = await Promise.all(chunks.map((chunk) => validateChunk(id, chunk)));
  return results.flat();
}

async function validateChunk(id: SchemaId, chunk: readonly string[]): Promise<ValidationResult[]> {
  const out: ValidationResult[] = [];
  try {
    out.push(...(await runBatch(id, chunk)));
  } catch (batchError) {
    // A crashing xmllint is not a bad document: fail loudly instead of blaming the files.
    if (batchError instanceof XmllintCrashError) throw batchError;
    for (const doc of chunk) {
      try {
        out.push(...(await runBatch(id, [doc])));
      } catch (e) {
        if (e instanceof XmllintCrashError) throw e;
        const message = e instanceof Error ? e.message : String(e);
        out.push({ valid: false, schema: id, errors: [{ line: null, message: message.trim() }] });
      }
    }
  }
  return out;
}

const resultCache = new Map<string, ValidationResult>();
const cacheKey = (id: SchemaId, xml: string): string =>
  `${id}:${createHash('sha256').update(xml).digest('hex')}`;

/**
 * Auto-batching: xmllint-wasm recompiles the (18 MB) ASI schema on every call, which costs
 * seconds. Calls that arrive within a few milliseconds of each other (`Promise.all`,
 * `it.concurrent`, `validateQtiAll`) therefore share one xmllint run.
 */
interface Pending {
  readonly xml: string;
  readonly resolve: (r: ValidationResult) => void;
  readonly reject: (e: unknown) => void;
}
const pending = new Map<SchemaId, Pending[]>();
let timer: NodeJS.Timeout | undefined;

function flush(): void {
  timer = undefined;
  const groups = [...pending];
  pending.clear();
  for (const [id, items] of groups) {
    // Identical documents in one batch are validated once.
    const unique = [...new Map(items.map((p) => [p.xml, p])).keys()];
    validateGroup(id, unique).then(
      (results) => {
        const byXml = new Map(unique.map((xml, i) => [xml, results[i]]));
        for (const p of items) {
          const r = byXml.get(p.xml);
          if (r) {
            resultCache.set(cacheKey(id, p.xml), r);
            p.resolve(r);
          } else p.reject(new Error('missing validation result'));
        }
      },
      (e: unknown) => {
        for (const p of items) p.reject(e);
      },
    );
  }
}

/**
 * Validates a QTI 3 document against the official XSD. Resolves with the result; never
 * rejects for invalid documents (only for a missing spec/ directory or a non-QTI root).
 */
export function validateQti(xml: string, options: ValidateOptions = {}): Promise<ValidationResult> {
  const id = selectSchema(xml, options);
  if (!id) {
    const ns = rootInfo(xml)?.namespace ?? 'none';
    return Promise.reject(
      new Error(
        `cannot choose a QTI 3 schema: root namespace is ${ns}; pass { schema } explicitly`,
      ),
    );
  }
  const hit = resultCache.get(cacheKey(id, xml));
  if (hit) return Promise.resolve(hit);
  return new Promise<ValidationResult>((resolve, reject) => {
    let list = pending.get(id);
    if (!list) pending.set(id, (list = []));
    list.push({ xml, resolve, reject });
    timer ??= setTimeout(flush, 10);
  });
}

/** Validates many documents at once (one xmllint run per schema). Order is preserved. */
export function validateQtiAll(
  docs: readonly string[],
  options: ValidateOptions = {},
): Promise<ValidationResult[]> {
  return Promise.all(docs.map((xml) => validateQti(xml, options)));
}

/** Readable report: schema, error count and per error the line, message and source line. */
export function formatValidationReport(
  xml: string,
  result: ValidationResult,
  maxErrors = 10,
): string {
  const lines = xml.split('\n');
  const shown = result.errors.slice(0, maxErrors).map((e) => {
    const src = e.line === null ? undefined : lines[e.line - 1]?.trim();
    const where = e.line === null ? '' : `line ${String(e.line)}: `;
    const snippet = src ? `\n      > ${src.length > 160 ? `${src.slice(0, 157)}...` : src}` : '';
    return `  - ${where}${e.message}${snippet}`;
  });
  const more =
    result.errors.length > maxErrors
      ? [`  ... and ${String(result.errors.length - maxErrors)} more`]
      : [];
  return [
    `XML is not valid against ${result.schema} (${String(result.errors.length)} error(s)):`,
    ...shown,
    ...more,
  ].join('\n');
}

/**
 * Asserts that `xml` is valid QTI 3.0 according to the official XSD. Note: XSD validation does
 * not check the Schematron rules embedded in the schema (spec-inventaris, "Ingebedde
 * Schematron-regels").
 *
 * @throws QtiValidationError with a readable report
 */
export async function expectValidQti(xml: string, options: ValidateOptions = {}): Promise<void> {
  const result = await validateQti(xml, options);
  if (!result.valid) throw new QtiValidationError(formatValidationReport(xml, result), result);
}

/** Negative counterpart: asserts that `xml` is rejected, optionally with a matching message. */
export async function expectInvalidQti(
  xml: string,
  options: ValidateOptions & { readonly message?: RegExp | string } = {},
): Promise<ValidationResult> {
  const result = await validateQti(xml, options);
  if (result.valid) {
    throw new Error(`expected XML to be invalid against ${result.schema}, but it is valid`);
  }
  const { message } = options;
  if (message !== undefined) {
    const hit = result.errors.some((e) =>
      typeof message === 'string' ? e.message.includes(message) : message.test(e.message),
    );
    if (!hit) {
      throw new Error(
        `XML is invalid, but no error matches ${String(message)}:\n${formatValidationReport(xml, result)}`,
      );
    }
  }
  return result;
}
