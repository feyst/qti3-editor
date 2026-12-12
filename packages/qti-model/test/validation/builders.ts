import { parseDocument } from '../../src';
import type { PackageInfo, Problem } from '../../src/validation';
import { validate } from '../../src/validation';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const XSI = 'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"';

export const item = (inner: string, attrs = ''): string =>
  `<qti-assessment-item ${NS} ${XSI} identifier="i1" title="T" ${attrs.includes('time-dependent') ? '' : 'time-dependent="false"'} ${attrs}>${inner}</qti-assessment-item>`;
export const stimulus = (inner: string): string =>
  `<qti-assessment-stimulus ${NS} identifier="s1" title="S"><qti-stimulus-body>${inner}</qti-stimulus-body></qti-assessment-stimulus>`;
export const test = (inner: string, attrs = ''): string =>
  `<qti-assessment-test ${NS} identifier="t1" title="T" ${attrs}>${inner}</qti-assessment-test>`;
export const part = (
  inner: string,
  attrs = 'navigation-mode="linear" submission-mode="individual"',
  id = 'p1',
): string => `<qti-test-part identifier="${id}" ${attrs}>${inner}</qti-test-part>`;
export const section = (inner: string, id = 's1', attrs = ''): string =>
  `<qti-assessment-section identifier="${id}" title="S" visible="true" ${attrs}>${inner}</qti-assessment-section>`;
export const itemRef = (id: string, href = `${id}.xml`, inner = ''): string =>
  `<qti-assessment-item-ref identifier="${id}" href="${href}">${inner}</qti-assessment-item-ref>`;

export const resp = (
  id = 'RESPONSE',
  card = 'single',
  base: string | null = 'identifier',
  inner = '',
): string =>
  `<qti-response-declaration identifier="${id}" cardinality="${card}"${base ? ` base-type="${base}"` : ''}>${inner}</qti-response-declaration>`;
export const outc = (
  id = 'SCORE',
  base: string | null = 'float',
  card = 'single',
  inner = '',
  attrs = '',
): string =>
  `<qti-outcome-declaration identifier="${id}" cardinality="${card}"${base ? ` base-type="${base}"` : ''} ${attrs}>${inner}</qti-outcome-declaration>`;
export const tmpl = (id: string, base = 'integer', card = 'single'): string =>
  `<qti-template-declaration identifier="${id}" cardinality="${card}" base-type="${base}"/>`;
export const correct = (...values: string[]): string =>
  `<qti-correct-response>${values.map((v) => `<qti-value>${v}</qti-value>`).join('')}</qti-correct-response>`;
export const body = (inner: string): string => `<qti-item-body>${inner}</qti-item-body>`;
export const choice = (id: string, inner = ''): string =>
  `<qti-simple-choice identifier="${id}">${id}${inner}</qti-simple-choice>`;
export const choiceInt = (attrs = '', choices = choice('A') + choice('B')): string =>
  `<qti-choice-interaction response-identifier="RESPONSE" ${attrs}>${choices}</qti-choice-interaction>`;
export const rp = (inner = '', attrs = ''): string =>
  `<qti-response-processing ${attrs}>${inner}</qti-response-processing>`;
export const bv = (base: string, v: string): string =>
  `<qti-base-value base-type="${base}">${v}</qti-base-value>`;
export const v = (id: string): string => `<qti-variable identifier="${id}"/>`;
export const setOut = (id: string, expr: string): string =>
  `<qti-set-outcome-value identifier="${id}">${expr}</qti-set-outcome-value>`;
/** A valid single-choice item; the base for most positive cases. */
export const basicItem = (extraDecls = '', extraBody = '', extraAfter = ''): string =>
  item(
    resp('RESPONSE', 'single', 'identifier', correct('A')) +
      outc() +
      extraDecls +
      body(choiceInt() + extraBody) +
      extraAfter,
  );

export interface PackageSpec {
  /** File contents by package path; `.xml` files are parsed, others only listed. */
  readonly files: Readonly<Record<string, string>>;
}

export interface RuleCase {
  readonly rule: string;
  readonly polarity: 'positive' | 'negative' | 'deviation';
  readonly name: string;
  /** Document to validate (for package cases: the document at `target`). */
  readonly xml?: string;
  readonly pkg?: PackageSpec;
  /** Package path of the document to validate; default `imsmanifest.xml`. */
  readonly target?: string;
  /** Expected message variants of the rule, in document order; positive cases expect none. */
  readonly expect?: readonly string[];
  /** Expected severities, same order (optional check). */
  readonly severities?: readonly string[];
}

export function buildPackage(spec: PackageSpec): PackageInfo {
  const documents = new Map<string, ReturnType<typeof parseDocument>>();
  const texts = new Map<string, string>();
  let manifest: ReturnType<typeof parseDocument> | undefined;
  for (const [path, text] of Object.entries(spec.files)) {
    if (!path.endsWith('.xml')) {
      texts.set(path, spec.files[path] ?? '');
      continue;
    }
    const doc = parseDocument(text);
    if (path === 'imsmanifest.xml') manifest = doc;
    else documents.set(path, doc);
  }
  return { entries: Object.keys(spec.files), ...(manifest ? { manifest } : {}), documents, texts };
}

export function problemsOf(c: RuleCase): Problem[] {
  if (c.pkg) {
    const pkg = buildPackage(c.pkg);
    const path = c.target ?? 'imsmanifest.xml';
    const doc = path === 'imsmanifest.xml' ? pkg.manifest : pkg.documents?.get(path);
    if (!doc) throw new Error(`case "${c.name}": no document at ${path}`);
    return validate(doc, { only: [c.rule], package: pkg, documentPath: path });
  }
  return validate(parseDocument(c.xml ?? ''), { only: [c.rule] });
}
