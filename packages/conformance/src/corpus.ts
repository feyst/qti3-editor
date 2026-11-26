import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { EXAMPLES_DIR } from './paths';
import type { QtiVersion } from './validator';
import { rootInfo } from './xml-text';

/** Kind of document in the corpus, decided by the root element. */
export type ExampleKind = 'item' | 'stimulus' | 'test' | 'section' | 'manifest' | 'other';

export interface Example {
  /** Path relative to `spec/examples`, with forward slashes. Stable id. */
  readonly id: string;
  readonly absPath: string;
  readonly kind: ExampleKind;
  /** Local name of the root element (`null` if the file has none). */
  readonly rootElement: string | null;
  /** True when the root is in a QTI 3 namespace (ASI or content packaging). */
  readonly qti3: boolean;
  /** Version named by the document's own xsi:schemaLocation, if recognisable. */
  readonly declaredVersion: QtiVersion | null;
  /** Set when the example is known to be invalid; the reason is for humans. */
  readonly knownInvalid: KnownInvalid | null;
}

export interface KnownInvalid {
  /** Why the official example fails validation (not a defect in our tooling). */
  readonly reason: string;
  /** Where the reason comes from. */
  readonly source: string;
  /** Schema version the example fails against; it may be valid against the other. */
  readonly version?: QtiVersion;
}

const ASI_NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const CP_NS = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';

const KIND_BY_ROOT: Readonly<Record<string, ExampleKind>> = {
  'qti-assessment-item': 'item',
  'qti-assessment-stimulus': 'stimulus',
  'qti-assessment-test': 'test',
  'qti-assessment-section': 'section',
};

/**
 * Examples that fail XSD validation for reasons in the examples themselves, keyed by
 * `Example.id`. Source: docs/spec-inventaris.md, "Validatie werkt". Keep this list honest: an
 * entry is a claim that the official example is wrong, so each needs a reason and a source.
 * The corpus test fails if a listed example turns out to be valid (stale entry) or an unlisted
 * one turns out to be invalid (new defect).
 */
export const KNOWN_INVALID: Readonly<Record<string, KnownInvalid>> = {
  'qti-examples/QTI3_BeginnersGuide_Examples/imsmanifest.xml': {
    reason:
      'Manifest points at the CP 3.0.0 schema but says schemaversion 3.0.1; valid against CP 3.0.1.',
    source: 'docs/spec-inventaris.md, Validatie werkt',
    version: '3.0.0',
  },
  'qti-examples/QTI3_BPIG_Examples/imsmanifest.xml': {
    reason:
      'Manifest points at the CP 3.0.0 schema but says schemaversion 3.0.1; valid against CP 3.0.1.',
    source: 'docs/spec-inventaris.md, Validatie werkt',
    version: '3.0.0',
  },
  'qti-examples/qtiv3-examples/packaging/lti/imsmanifest.xml': {
    reason:
      'Uses resource type imslti_xmlv1p1, which exists only in CP 3.0.1, while pointing at CP 3.0.0.',
    source: 'docs/spec-inventaris.md, Validatie werkt',
    version: '3.0.0',
  },
  'qti-examples/qtiv3-examples/packaging/testWithLti/imsmanifest.xml': {
    reason:
      'Uses resource type imslti_xmlv1p1, which exists only in CP 3.0.1, while pointing at CP 3.0.0.',
    source: 'docs/spec-inventaris.md, Validatie werkt',
    version: '3.0.0',
  },
  'qti-examples/qtiv3-examples/packaging/items/data-attributes.xml': {
    reason: 'qti-rubric-block without the required attribute use.',
    source: 'docs/spec-inventaris.md, Validatie werkt',
    version: '3.0.0',
  },
  'qti-examples/qtiv3-examples/packaging/pci/src/fractions_deps_2.xml': {
    reason:
      'fallback-configuration on qti-interaction-modules follows Implementation Guide 3.7.12.4 but is in neither XSD (twijfelpunt 9).',
    source: 'docs/spec-inventaris.md, twijfelpunt 9',
    version: '3.0.0',
  },
  'qti-examples/qtiv3-examples/results/full-example.xml': {
    reason: 'Result-reporting example is not well-formed (extra content after the root element).',
    source: 'docs/spec-inventaris.md, Validatie werkt',
  },
};

function walk(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((e) => e.endsWith('.xml'))
    .map((e) => join(dir, e))
    .sort();
}

function declaredVersion(xml: string): QtiVersion | null {
  const loc = /schemaLocation\s*=\s*["']([^"']+)["']/.exec(xml)?.[1];
  if (!loc) return null;
  if (/imsqti_asiv3p0p1_|imsqtiv3p0p1_/.test(loc)) return '3.0.1';
  if (/imsqti_asiv3p0_|imsqtiv3p0_/.test(loc)) return '3.0.0';
  return null;
}

function classify(absPath: string): Example {
  const xml = readFileSync(absPath, 'utf8');
  const root = rootInfo(xml);
  const id = relative(EXAMPLES_DIR, absPath).split('\\').join('/');
  let kind: ExampleKind = 'other';
  if (root?.namespace === ASI_NS) kind = KIND_BY_ROOT[root.localName] ?? 'other';
  else if (root?.namespace === CP_NS && root.localName === 'manifest') kind = 'manifest';
  return {
    id,
    absPath,
    kind,
    rootElement: root?.localName ?? null,
    qti3: root?.namespace === ASI_NS || root?.namespace === CP_NS,
    declaredVersion: declaredVersion(xml),
    knownInvalid: KNOWN_INVALID[id] ?? null,
  };
}

let cache: readonly Example[] | undefined;

/** All XML files under spec/examples, classified. Requires `spec/fetch.sh` to have run. */
export function listExamples(): readonly Example[] {
  cache ??= walk(EXAMPLES_DIR).map(classify);
  return cache;
}

export interface ExampleFilter {
  readonly kind?: ExampleKind | readonly ExampleKind[];
  /** Only QTI 3 documents (default true: QTI 2.x, LOM and LTI files are not our concern). */
  readonly qti3?: boolean;
  /** `true`: only examples not on the known-invalid list; `false`: only those on it. */
  readonly valid?: boolean;
}

/** Selects examples; by default QTI 3 documents of any kind, valid and known-invalid. */
export function selectExamples(filter: ExampleFilter = {}): Example[] {
  const kinds = filter.kind === undefined ? null : ([] as ExampleKind[]).concat(filter.kind);
  return listExamples().filter(
    (e) =>
      ((filter.qti3 ?? true) ? e.qti3 : true) &&
      (!kinds || kinds.includes(e.kind)) &&
      (filter.valid === undefined || (e.knownInvalid === null) === filter.valid),
  );
}

/** Reads an example as text. */
export function readExample(example: Example): string {
  return readFileSync(example.absPath, 'utf8');
}

/** Validation version for an example: what it declares itself, else 3.0.1. */
export function versionFor(example: Example): QtiVersion {
  return example.declaredVersion ?? '3.0.1';
}
