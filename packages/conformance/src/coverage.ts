import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { ROUND_TRIP_VIAS, attributeRoundTripCases, type RoundTripVia } from './attribute-roundtrip';
import { COVERAGE_DIR, REPO_ROOT, SPEC_DIR } from './paths';
import { expandTemplateTitles } from './template-titles';
import { loadRpCaseFiles, refsOf } from './rp/load';
import { loadOutcomeCaseFiles, loadTemplateCaseFiles } from './rp/extra-load';
import { loadSessionCaseFiles, sessionRefsOf } from './rp/session-load';
import { loadTestSessionCaseFiles, testSessionRefsOf } from './rp/test-session-load';
import { loadValidationCaseFiles } from './validation/load';

/** The subset of a matrix row (spec/coverage, 04-qti3-scope) the coverage test needs. */
export interface MatrixRow {
  readonly id: string;
  readonly kind: string;
  readonly category?: string;
  readonly specRef?: string | null;
  readonly attribute?: string;
  readonly element?: string;
  readonly declaredIn?: string | null;
  readonly schema?: string;
  readonly uiLocation?: string | null;
  readonly tests?: readonly string[];
  readonly status?: string;
  /** A deliberate exception to "feature-complete" (ADR 0014). Hand-maintained. */
  readonly exception?: RowException | null;
}

export interface RowException {
  readonly adr: string;
  /** What is not required: `ui` (no uiLocation), `tests` or `all`. */
  readonly scope: 'ui' | 'tests' | 'all';
  readonly reason: string;
  /** Still to be built (ADR 0076): left out of the figures, and listed as open. */
  readonly pending?: boolean;
}

const exemptFromUi = (r: MatrixRow): boolean =>
  r.exception?.scope === 'ui' || r.exception?.scope === 'all';
const exemptFromTests = (r: MatrixRow): boolean =>
  r.exception?.scope === 'tests' || r.exception?.scope === 'all';

export interface MatrixCategory {
  readonly id: string;
  readonly label: string;
}

/** A generic coverage for an inherited attribute (ADR 0008, `shared` in index.json). */
export interface SharedCoverage {
  readonly declaredIn: string;
  readonly attribute: string;
  readonly uiLocation?: string | null;
  readonly tests?: readonly string[];
  /** Elements that inherit the attribute but that this coverage does not reach (ADR 0076). */
  readonly excludes?: readonly string[];
}

export interface Matrix {
  readonly categories: readonly MatrixCategory[];
  readonly rows: readonly MatrixRow[];
  readonly shared: readonly SharedCoverage[];
  readonly files: readonly string[];
  /** Row count the index announces, `null` without an index. */
  readonly expectedRows: number | null;
  /** Spec anchors that tests cite and that deliberately have no row (`anchorsWithoutRow`). */
  readonly anchorsWithoutRow: readonly AnchorWithoutRow[];
  /**
   * The elements an author can really set the shared attributes on (`reach.json`, measured by
   * apps/web attributeReach.test.tsx); `null` without the file: then every element counts.
   */
  readonly reach?: ReadonlySet<string> | null;
}

/**
 * A spec anchor that tests may cite but that is no element or attribute and has no row: a section
 * of explanation or guidance, or an abstract group of the information model. Hand-maintained in
 * index.json and kept by generate-inventory.mjs, like `shared`.
 */
export interface AnchorWithoutRow {
  readonly ref: string;
  readonly reason: string;
}

interface IndexFile {
  readonly categories?: MatrixCategory[];
  readonly files?: { readonly file: string; readonly rows?: number }[];
  readonly shared?: SharedCoverage[];
  readonly anchorsWithoutRow?: AnchorWithoutRow[];
}

/**
 * Loads the coverage matrix (ADR 0008): `index.json` lists the per-category files (`files`),
 * the categories and the generic coverages (`shared`); every category file has `entries`.
 * Without an index every JSON file with an `entries` array under the directory is merged, which
 * also covers the old single `matrix.json`. Rows are de-duplicated by `id`.
 */
export function loadMatrix(dir: string = COVERAGE_DIR): Matrix {
  const indexPath = join(dir, 'index.json');
  const index = existsSync(indexPath)
    ? (JSON.parse(readFileSync(indexPath, 'utf8')) as IndexFile)
    : undefined;
  const reachPath = join(dir, 'reach.json');
  const reach = existsSync(reachPath)
    ? new Set((JSON.parse(readFileSync(reachPath, 'utf8')) as { elements: string[] }).elements)
    : null;
  const names = index?.files
    ? index.files.map((f) => f.file)
    : readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'));
  const rows = new Map<string, MatrixRow>();
  let categories: readonly MatrixCategory[] = index?.categories ?? [];
  const used: string[] = index ? [relative(REPO_ROOT, indexPath)] : [];
  for (const name of names.sort()) {
    const file = join(dir, name);
    if (file === indexPath) continue;
    const json = JSON.parse(readFileSync(file, 'utf8')) as {
      categories?: MatrixCategory[];
      entries?: MatrixRow[];
    };
    if (json.categories && categories.length === 0) categories = json.categories;
    if (!Array.isArray(json.entries)) continue;
    used.push(relative(REPO_ROOT, file));
    for (const row of json.entries) rows.set(row.id, row);
  }
  if (rows.size === 0) throw new Error(`no matrix rows found under ${dir}`);
  const expectedRows = index?.files ? index.files.reduce((n, f) => n + (f.rows ?? 0), 0) : null;
  return {
    categories,
    rows: [...rows.values()],
    shared: index?.shared ?? [],
    files: used,
    expectedRows,
    anchorsWithoutRow: index?.anchorsWithoutRow ?? [],
    reach,
  };
}

/** A spec reference found in a test. */
export interface SpecTestRef {
  readonly ref: string;
  /** Stable test id: `<file relative to repo root>#<test name>`. */
  readonly testId: string;
}

const SPEC_TEST_FILE = /\.(test|spec)\.(ts|tsx|mts)$/;
const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-tauri', 'coverage', '.turbo']);

function* walkTests(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walkTests(full);
    else if (SPEC_TEST_FILE.test(entry.name)) yield full;
  }
}

/** A quoted string literal: single, double or backtick quotes, with escapes. */
const QUOTED = String.raw`(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\x60(?:\\.|[^\x60\\])*\x60)`;
/**
 * specTest('ref', 'name' ...) and specTest(['a', 'b'], 'name' ...), also specTest.concurrent.
 * Skipped and todo variants do not match: they are not coverage.
 */
const SPEC_TEST_CALL = new RegExp(
  String.raw`\bspecTest(?:\.concurrent)?\(\s*(\[[^\]]*\]|${QUOTED})\s*,\s*(${QUOTED})`,
  'g',
);
/**
 * it('[ref1 | ref2] name') and test('[ref] name'): the form used for Playwright tests. A row id
 * may itself end in a bracket (`lom:duration[Duration.Type]`), so a `]` that is followed by
 * ` | ` separates two refs and does not close the list.
 */
const TITLE_CALL =
  /\b(?:it|test)(?:\.concurrent)?\(\s*(['"`])\[(.+?)\](?=\s)(?!\s*\|)\s*((?:\\.|(?!\1)[^\\])*)\1/g;

/** The refs and the name of one expanded title: `[ref1 | ref2] name`, split as TITLE_CALL does. */
const TITLE_PARTS = /^\[(.+?)\](?=\s)(?!\s*\|)\s*([\s\S]*)$/;

const unquote = (s: string): string => s.slice(1, -1);

/**
 * Scans test sources for `specTest(...)` and `[ref] name` titles. The harness's own self-tests
 * (`packages/conformance`) are skipped: they test the tooling, not the editor, and must not
 * count as coverage of matrix rows.
 */
/** Test id prefix of a case of the generated attribute round trip through the model. */
export const ROUND_TRIP_TEST = 'packages/conformance/attribute-roundtrip#';

/**
 * Test id of a case of the generated attribute round trip (agreed with conformance-tester): through the
 * model `packages/conformance/attribute-roundtrip#<row id>`, through another reader and writer
 * `packages/conformance/attribute-roundtrip@<via>#<row id>`, with <via> a key of ROUND_TRIP_VIAS.
 */
export const roundTripTestId = (rowId: string, via?: string): string =>
  via ? `packages/conformance/attribute-roundtrip@${via}#${rowId}` : `${ROUND_TRIP_TEST}${rowId}`;

const isVia = (key: string): key is RoundTripVia => key in ROUND_TRIP_VIAS;

/**
 * Whether a via runs through the editor (its key starts with `editor-`: the item save, the test
 * outline save). The other vias (the manifest writer) are code of the model and count with it.
 */
export const throughEditor = (via: string): boolean => via.startsWith('editor-');

/** The via of a round-trip test id: '' for the model, undefined for another test. */
export function roundTripVia(testId: string): string | undefined {
  const m = /^packages\/conformance\/attribute-roundtrip(?:@([\w-]+))?#/.exec(testId);
  return m ? (m[1] ?? '') : undefined;
}

export function discoverSpecTests(
  roots: readonly string[] = ['packages', 'apps'],
  /** Directories (relative to the repo root) that are skipped: the harness's own self-tests. */
  exclude: readonly string[] = ['packages/conformance'],
): SpecTestRef[] {
  const excluded = exclude.map((e) => resolve(REPO_ROOT, e));
  let wiresRpCases = false;
  let wiresSessionCases = false;
  let wiresTestSessionCases = false;
  let wiresTemplateCases = false;
  let wiresOutcomeCases = false;
  let wiresValidationCases = false;
  /**
   * Runs of the attribute round trip: `<via>|<area>` (via '' = the model, area '' = every area), read
   * from the calls `runAttributeRoundTrip(attributeRoundTripCases(...), ...)` of a file.
   */
  const roundTripRuns = new Set<string>();
  const found: SpecTestRef[] = [];
  for (const root of roots) {
    const abs = resolve(REPO_ROOT, root);
    if (!existsSync(abs)) continue;
    for (const file of walkTests(abs)) {
      const rel = relative(REPO_ROOT, file).split('\\').join('/');
      const text = readFileSync(file, 'utf8');
      // The engine is wired into runRpCases from a test in packages/conformance itself (ADR
      // 0017), so this check also looks at the excluded self-test directory.
      if (/\brunRpCases\(\s*(?!null\b|undefined\b)[^\s)]/.test(text)) wiresRpCases = true;
      if (/\brunSessionCases\(\s*(?!null\b|undefined\b)[^\s)]/.test(text)) wiresSessionCases = true;
      if (/\brunTestSessionCases\(\s*(?!null\b|undefined\b)[^\s)]/.test(text))
        wiresTestSessionCases = true;
      if (/\brunTemplateCases\(\s*(?!null\b|undefined\b)[^\s)]/.test(text))
        wiresTemplateCases = true;
      if (/\brunOutcomeCases\(\s*(?!null\b|undefined\b)[^\s)]/.test(text)) wiresOutcomeCases = true;
      if (/\brunValidationCases\(\s*(?!null\b|undefined\b)[^\s)]/.test(text))
        wiresValidationCases = true;
      // The generated attribute round trip (conformance-tester): one case per attribute row of
      // the matrix, its id the row id. It lives in packages/conformance, so it is read here too.
      // A call names its area as a literal; a variable or no argument means every area. A call with
      // `{ via: '<key>', ... }` runs through that reader and writer (ROUND_TRIP_VIAS), else the model's.
      for (const m of text.matchAll(
        /\brunAttributeRoundTrip\(\s*attributeRoundTripCases\(\s*(?:(['"])([^'"]*)\1)?[^)]*\)\s*(?:,\s*\{\s*via:\s*(['"])([\w-]+)\3)?/g,
      ))
        roundTripRuns.add(`${m[4] ?? ''}|${m[2] ?? ''}`);
      if (excluded.some((e) => file.startsWith(e + sep))) continue;
      for (const m of text.matchAll(SPEC_TEST_CALL)) {
        const first = m[1] ?? '';
        const refs = first.startsWith('[')
          ? [...first.matchAll(new RegExp(QUOTED, 'g'))].map((r) => unquote(r[0]))
          : [unquote(first)];
        const name = unquote(m[2] ?? "''");
        for (const ref of refs) found.push({ ref, testId: `${rel}#${name}` });
      }
      // A title in a loop (`[vocab:qti-labels-${t}] …`) is expanded to the titles the run gives.
      const expanded = /\x60\[[^\x60\]]*\$\{/.test(text)
        ? expandTemplateTitles(text, rel)
        : new Map<number, string[]>();
      for (const m of text.matchAll(TITLE_CALL)) {
        const titles = m[1] === '`' ? expanded.get(m.index) : undefined;
        const parts = titles
          ? titles.map((t) => TITLE_PARTS.exec(t)).filter((p) => p !== null)
          : [[m[0], m[2], m[3]] as const];
        for (const [, refs = '', title = ''] of parts) {
          const name = title.trim();
          for (const ref of refs.split(' | '))
            found.push({ ref: ref.trim(), testId: `${rel}#${name}` });
        }
      }
    }
  }
  // runRpCases registers its tests with computed refs, which the scan cannot read. When some
  // test wires an engine into it, the cases that actually run (not skipped, no open question)
  // count as spec-bound tests.
  // A case counts when it is not skipped and, through another reader, its document has a root that
  // reader reads (the same filter the run applies).
  for (const run of roundTripRuns) {
    const [via = '', area = ''] = run.split('|');
    if (via !== '' && !isVia(via)) continue;
    const roots: readonly string[] | undefined =
      via === '' ? undefined : ROUND_TRIP_VIAS[via].roots;
    for (const c of attributeRoundTripCases(area === '' ? undefined : area))
      if (!c.skip && (!roots || roots.includes(c.root ?? '')))
        found.push({ ref: c.id, testId: roundTripTestId(c.id, via || undefined) });
  }
  if (wiresRpCases) {
    for (const file of loadRpCaseFiles()) {
      for (const c of file.cases) {
        if (c.skip ?? (c.ambiguity && !c.ambiguity.decision)) continue;
        for (const ref of refsOf(file, c)) {
          found.push({ ref, testId: `packages/conformance/rp-cases/${file.file}#${c.id}` });
        }
      }
    }
  }
  // The same for runSessionCases (item sessions over several attempts).
  if (wiresSessionCases) {
    for (const file of loadSessionCaseFiles()) {
      for (const c of file.cases) {
        if (c.skip ?? (c.ambiguity && !c.ambiguity.decision)) continue;
        for (const ref of sessionRefsOf(file, c)) {
          found.push({ ref, testId: `packages/conformance/session-cases/${file.file}#${c.id}` });
        }
      }
    }
  }
  // The same for runTestSessionCases (walks through a test, ADR 0036/0037).
  if (wiresTestSessionCases) {
    for (const file of loadTestSessionCaseFiles()) {
      for (const c of file.cases) {
        if (c.skip ?? (c.ambiguity && !c.ambiguity.decision)) continue;
        for (const ref of testSessionRefsOf(file, c)) {
          found.push({
            ref,
            testId: `packages/conformance/test-session-cases/${file.file}#${c.id}`,
          });
        }
      }
    }
  }
  // Template, outcome and validation cases: the same rule (a runner wired to an engine or to the
  // validation layer; cases that are skipped or have an open question do not count).
  const refList = (
    file: { specRef: string | readonly string[] },
    c: { specRef?: string | readonly string[] },
  ): string[] => ([] as string[]).concat(c.specRef ?? file.specRef);
  const isRunnable = (c: { skip?: string; ambiguity?: { decision?: string } }): boolean =>
    !(c.skip ?? (c.ambiguity && !c.ambiguity.decision));
  if (wiresTemplateCases) {
    for (const file of loadTemplateCaseFiles())
      for (const c of file.cases)
        if (isRunnable(c))
          for (const ref of refList(file, c))
            found.push({ ref, testId: `packages/conformance/template-cases/${file.file}#${c.id}` });
  }
  if (wiresOutcomeCases) {
    for (const file of loadOutcomeCaseFiles())
      for (const c of file.cases)
        if (isRunnable(c))
          for (const ref of refList(file, c))
            found.push({ ref, testId: `packages/conformance/outcome-cases/${file.file}#${c.id}` });
  }
  if (wiresValidationCases) {
    for (const file of loadValidationCaseFiles())
      for (const c of file.cases)
        for (const ref of refList(file, {}))
          found.push({ ref, testId: `packages/conformance/validation-cases/${file.file}#${c.id}` });
  }
  return found;
}

/** `ref  (test)` entries grouped per ref, with the number of tests. */
function distinctRefs(entries: readonly string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const ref = e.slice(0, e.indexOf('  ('));
    counts.set(ref, (counts.get(ref) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b));
}

export type Grouping = 'declaredIn' | 'off';

export interface CoverageCounts {
  readonly total: number;
  /** Rows exempt from a UI location by an `exception` (ADR 0014); not in the UI figures. */
  readonly uiExempt: number;
  /** Rows exempt from tests by an `exception`; not in the test figures. */
  readonly testsExempt: number;
  readonly withUi: number;
  readonly withTests: number;
}

export interface CategoryCoverage {
  readonly id: string;
  readonly label: string;
  readonly elements: CoverageCounts;
  /** Attributes; with grouping on, a shared coverage per (declaredIn, attribute) counts. */
  readonly attributes: CoverageCounts;
  /** Attributes, only their own uiLocation and tests (no shared coverage). */
  readonly attributesStrict: CoverageCounts;
  /** Of attributesStrict.withTests: rows whose only tests are cases of the attribute round trip. */
  readonly attributesRoundTripOnly: number;
  /** Attribute rows (not exempt from tests) with a case of the round trip through the model (and its manifest writer). */
  readonly attributesRoundTripModel: number;
  /** Attribute rows (not exempt from tests) with a case of the round trip through the editor (item save, test outline save). */
  readonly attributesRoundTripEditor: number;
  readonly constraints: CoverageCounts;
  readonly vocabulary: CoverageCounts;
}

export interface ExceptionGroup {
  readonly adr: string;
  readonly scope: string;
  readonly pending: boolean;
  readonly rows: number;
  /** The reason the rows share, `null` when they differ. */
  readonly reason: string | null;
}

export interface CoverageReport {
  readonly grouping: Grouping;
  readonly matrixFiles: readonly string[];
  readonly categories: readonly CategoryCoverage[];
  /** Elements + grouped attributes over all categories: the figure 04 asks to enforce. */
  readonly overall: CoverageCounts;
  /** Elements + attributes with only their own coverage (no shared coverage, ADR 0008). */
  readonly overallPerRow: CoverageCounts;
  readonly specTestCount: number;
  readonly specTestsLinked: number;
  /** Refs with an anchor or row id that match no matrix row (typos or stale anchors). */
  readonly dangling: readonly string[];
  /**
   * Refs whose anchor exists in the spec documents (a section heading, or a class that is neither
   * element nor attribute, such as Coords or ShapeEnum) but has no matrix row. Not typos: either a
   * more precise row exists, or the matrix lacks one (the spec-analist decides).
   */
  readonly unmatchedAnchors: readonly string[];
  /** Cited anchors that deliberately have no row (`anchorsWithoutRow`), with the number of tests. */
  readonly anchorsWithoutRow: readonly (AnchorWithoutRow & { readonly tests: number })[];
  /** Bracketed texts in test titles that are no spec reference (ADR numbers, rule ids): ignored. */
  readonly notSpecRefs: readonly string[];
  /** Refs to the QTI 2.x import matrix or a standard template: checked by spec-refs.ts, no matrix row. */
  readonly otherMatrixRefs: readonly string[];
  /** Refs with a placeholder (`${x}`) the scan could not expand: `ref  (test id)`. */
  readonly computedRefs: readonly string[];
  /** Refs without anchor (section references): recorded, link to no row. */
  readonly sectionRefs: readonly string[];
  readonly statusCounts: Readonly<Record<string, number>>;
  /** Rows with an `exception`, counted per ADR, scope and whether they are still to be built. */
  readonly exceptions: readonly ExceptionGroup[];
  /** The rows that are still to be built (`pending`), per element with their attributes. */
  readonly pending: readonly { element: string; attributes: readonly string[] }[];
}

const isRef = (s: string): boolean => s.includes('#') || /^[\w.-]+:/.test(s);
/**
 * Refs that are no matrix row but are checked elsewhere (spec-refs.ts): a row of the QTI 2.x import
 * matrix (`import:…`, spec/mapping; its own coverage in import-coverage.test.ts) and a standard
 * response processing template (`rptemplates:…`, spec/rptemplates).
 */
const isOtherMatrixRef = (s: string): boolean => /^(?:import|rptemplates):/.test(s);
/** A finding number of a walkthrough (`[#11] …`): no spec reference. */
const isFindingNumber = (s: string): boolean => /^#\d+$/.test(s);

const docAnchorCache = new Map<string, ReadonlySet<string> | undefined>();
/** Ref prefixes whose document has another file name: `md` is the Metadata binding. */
const DOC_FILES: Readonly<Record<string, string>> = { md: 'md-bind' };

/** Anchors (`id`, `name`, TOC `href="#..."`) of `spec/docs/<prefix>.html`; undefined without the file. */
function docAnchors(prefix: string): ReadonlySet<string> | undefined {
  if (docAnchorCache.has(prefix)) return docAnchorCache.get(prefix);
  const file = join(SPEC_DIR, 'docs', `${DOC_FILES[prefix] ?? prefix}.html`);
  let set: ReadonlySet<string> | undefined;
  if (existsSync(file)) {
    const html = readFileSync(file, 'utf8');
    set = new Set(
      [...html.matchAll(/(?:\bid|\bname|\bhref)\s*=\s*["']#?([^"'\s]+)["']/g)].map(
        (m) => m[1] ?? '',
      ),
    );
  }
  docAnchorCache.set(prefix, set);
  return set;
}

/** `info§5.35#Data_CorrectResponse`: does that anchor exist in the spec document `info`? */
export function specAnchorExists(ref: string): boolean {
  const m = /^([\w-]+)§[^#]*#(.+)$/.exec(ref);
  return m?.[1] !== undefined && (docAnchors(m[1])?.has(m[2] ?? '') ?? false);
}

/**
 * The hand-written links of the matrix (`tests`, also of a shared coverage) that have the form
 * `path/to/file.test.ts::Describe > test title` and point to a file or a title that is not there (any more).
 * A renamed test would otherwise keep counting as coverage. Links without `::` are free text and not checked.
 * The last part of the title must occur in the file as written (a quote may be escaped, `[refs] ` may be left out).
 */
export function danglingManualTests(matrix: Matrix, root: string = REPO_ROOT): string[] {
  const sources = new Map<string, string | null>();
  const source = (file: string): string | null => {
    if (!sources.has(file)) {
      const path = resolve(root, file);
      sources.set(file, existsSync(path) ? readFileSync(path, 'utf8') : null);
    }
    return sources.get(file) ?? null;
  };
  /** A title made at run time (`${name}`, `%s`): a literal of the file with those parts as wildcards matches. */
  const templated = (text: string, title: string): boolean => {
    for (const m of text.matchAll(/(['"`])((?:\\[\s\S]|(?!\1)[^\\])*)\1/g)) {
      const literal = m[2] ?? '';
      if (!/\$\{|%[sdi$]/.test(literal)) continue;
      const parts = literal.split(/\$\{.*?\}|%[sdi$]/);
      if (parts.join('').trim().length < 10) continue; // too little fixed text to say anything
      const pattern = parts.map((x) =>
        x.replace(/\\(.)/g, '$1').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      );
      if (new RegExp(`^${pattern.join('[\\s\\S]*?')}$`).test(title)) return true;
    }
    return false;
  };
  /** True when a test of the file has a title that is not (mostly) written out: made from data or from a variable. */
  const hasDataTitles = (text: string): boolean => {
    const call =
      /\b(?:it|test|specTest)(?:\.\w+)*(?:\.each\((?:[^()]|\([^()]*\))*\))?\(\s*(['"`]?)/g;
    for (const m of text.matchAll(call)) {
      const quote = m[1] ?? '';
      if (quote === '') return true;
      const rest = text.slice(m.index + m[0].length);
      const end = rest.search(new RegExp(`(?<!\\\\)${quote}`));
      const literal = end < 0 ? rest : rest.slice(0, end);
      if (literal.replace(/\$\{.*?\}|%[sdi$]/g, '').trim().length < 10) return true;
    }
    return false;
  };
  const present = (text: string, title: string): boolean => {
    const forms = new Set([title, title.replace(/^\[[^\]]*(?:\[[^\]]*\][^\]]*)*\]\s+/, '')]);
    for (const form of forms) {
      if (form === '') continue;
      if (text.includes(form)) return true;
      if (text.includes(form.replace(/(['"`\\])/g, '\\$1'))) return true;
      if (templated(text, form)) return true;
    }
    return hasDataTitles(text); // titles made from data cannot be read from the source
  };
  const found: string[] = [];
  const check = (owner: string, links: readonly string[] | undefined): void => {
    for (const link of links ?? []) {
      const at = link.indexOf('::');
      if (at < 0) continue;
      const file = link.slice(0, at);
      const title =
        link
          .slice(at + 2)
          .split(' > ')
          .pop() ?? '';
      const text = source(file);
      if (text === null) found.push(`${owner}  ${link}  (file not found)`);
      else if (!present(text, title)) found.push(`${owner}  ${link}  (title not in the file)`);
    }
  };
  for (const r of matrix.rows) check(r.id, r.tests);
  for (const sc of matrix.shared) check(`${sc.declaredIn}/@${sc.attribute}`, sc.tests);
  return found.sort();
}

/** Tests (from the scan and the matrix's own `tests` field) that cover each row. */
function linkTests(
  rows: readonly MatrixRow[],
  specTests: readonly SpecTestRef[],
): {
  byRow: Map<string, Set<string>>;
  linked: Set<string>;
  dangling: string[];
  unmatchedAnchors: string[];
  sectionRefs: string[];
  notSpecRefs: string[];
  otherMatrixRefs: string[];
  computedRefs: string[];
} {
  const byRef = new Map<string, MatrixRow[]>();
  const byPrefix: { prefix: string; rows: MatrixRow[] }[] = [];
  const index = (key: string, row: MatrixRow): void => {
    const list = byRef.get(key);
    if (list) list.push(row);
    else byRef.set(key, [row]);
  };
  for (const row of rows) {
    index(row.id, row);
    if (row.specRef) index(row.specRef, row);
  }
  const byRow = new Map<string, Set<string>>();
  const linked = new Set<string>();
  const dangling = new Set<string>();
  // Refs that link to no row. They only count when no other ref of the same test links to a row:
  // a section next to a row says why the row is tested (spec-analist, ADR 0025 follow-up).
  const unmatched: { ref: string; testId: string; kind: 'anchor' | 'section' }[] = [];
  const sectionRefs = new Set<string>();
  const notSpecRefs = new Set<string>();
  const otherMatrixRefs = new Set<string>();
  const computedRefs = new Set<string>();
  const add = (row: MatrixRow, testId: string): void => {
    let set = byRow.get(row.id);
    if (!set) byRow.set(row.id, (set = new Set()));
    set.add(testId);
  };
  for (const { ref, testId } of specTests) {
    let hits: MatrixRow[];
    if (ref.endsWith('*')) {
      const prefix = ref.slice(0, -1);
      let entry = byPrefix.find((p) => p.prefix === prefix);
      if (!entry) {
        entry = {
          prefix,
          rows: rows.filter((r) => r.id.startsWith(prefix) || r.specRef?.startsWith(prefix)),
        };
        byPrefix.push(entry);
      }
      hits = entry.rows;
    } else hits = byRef.get(ref) ?? [];
    if (hits.length > 0) {
      linked.add(testId);
      for (const row of hits) add(row, testId);
    } else if (/\$\{|%[sdi]/.test(ref)) {
      computedRefs.add(`${ref}  (${testId})`);
    } else if (isOtherMatrixRef(ref)) {
      otherMatrixRefs.add(ref);
    } else if (isFindingNumber(ref)) {
      notSpecRefs.add(ref);
    } else if (isRef(ref)) {
      if (specAnchorExists(ref)) unmatched.push({ ref, testId, kind: 'anchor' });
      else dangling.add(`${ref}  (${testId})`);
    } else if (/^[\w-]+§/.test(ref)) {
      unmatched.push({ ref, testId, kind: 'section' });
    } else {
      notSpecRefs.add(ref); // an ADR number, a rule id, free text in a title
    }
  }
  for (const row of rows) for (const t of row.tests ?? []) add(row, t);
  const unmatchedAnchors = new Set<string>();
  for (const u of unmatched) {
    if (linked.has(u.testId)) continue;
    if (u.kind === 'anchor') unmatchedAnchors.add(`${u.ref}  (${u.testId})`);
    else sectionRefs.add(u.ref);
  }
  return {
    byRow,
    linked,
    dangling: [...dangling].sort(),
    unmatchedAnchors: [...unmatchedAnchors].sort(),
    sectionRefs: [...sectionRefs].sort(),
    notSpecRefs: [...notSpecRefs].sort(),
    otherMatrixRefs: [...otherMatrixRefs].sort(),
    computedRefs: [...computedRefs].sort(),
  };
}

interface Predicates {
  readonly hasUi: (r: MatrixRow) => boolean;
  readonly hasTests: (r: MatrixRow) => boolean;
}

function count(rows: readonly MatrixRow[], p: Predicates): CoverageCounts {
  return {
    total: rows.length,
    uiExempt: rows.filter(exemptFromUi).length,
    testsExempt: rows.filter(exemptFromTests).length,
    withUi: rows.filter((r) => !exemptFromUi(r) && p.hasUi(r)).length,
    withTests: rows.filter((r) => !exemptFromTests(r) && p.hasTests(r)).length,
  };
}

function summariseExceptions(rows: readonly MatrixRow[]): CoverageReport['exceptions'] {
  const groups = new Map<string, ExceptionGroup>();
  for (const r of rows) {
    if (!r.exception) continue;
    const { adr, scope, reason, pending = false } = r.exception;
    const key = `${adr}|${scope}|${String(pending)}`;
    const g = groups.get(key);
    groups.set(
      key,
      g
        ? { ...g, rows: g.rows + 1, reason: g.reason === reason ? reason : null }
        : { adr, scope, pending, rows: 1, reason },
    );
  }
  return [...groups.values()].sort(
    (a, b) => a.adr.localeCompare(b.adr) || Number(a.pending) - Number(b.pending),
  );
}

function summarisePending(rows: readonly MatrixRow[]): CoverageReport['pending'] {
  const byElement = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.exception?.pending) continue;
    const element = r.element ?? r.id;
    byElement.set(element, [...(byElement.get(element) ?? []), r.attribute ?? r.id]);
  }
  return [...byElement]
    .map(([element, attributes]) => ({ element, attributes: attributes.sort() }))
    .sort((a, b) => a.element.localeCompare(b.element));
}

/** Computes coverage per category from matrix rows and discovered spec tests. */
export function computeCoverage(
  matrix: Matrix,
  specTests: readonly SpecTestRef[],
  grouping: Grouping = 'declaredIn',
): CoverageReport {
  const {
    byRow,
    linked,
    dangling,
    unmatchedAnchors: anchorRefs,
    sectionRefs,
    notSpecRefs,
    otherMatrixRefs,
    computedRefs,
  } = linkTests(matrix.rows, specTests);
  // Anchors the matrix lists as deliberately without a row leave the list of open anchors.
  const refOf = (entry: string): string => entry.split('  (')[0] ?? entry;
  const accepted = new Set(matrix.anchorsWithoutRow.map((a) => a.ref));
  const unmatchedAnchors = anchorRefs.filter((e) => !accepted.has(refOf(e)));
  const anchorsWithoutRow = matrix.anchorsWithoutRow.map((a) => ({
    ...a,
    tests: anchorRefs.filter((e) => refOf(e) === a.ref).length,
  }));
  const shared = new Map<string, SharedCoverage>();
  if (grouping === 'declaredIn') {
    for (const sc of matrix.shared) shared.set(`${sc.declaredIn}|${sc.attribute}`, sc);
  }
  const sharedOf = (r: MatrixRow): SharedCoverage | undefined => {
    if (r.kind !== 'attribute' || !r.declaredIn || !r.attribute) return undefined;
    const coverage = shared.get(`${r.declaredIn}|${r.attribute}`);
    return r.element && coverage?.excludes?.includes(r.element) ? undefined : coverage;
  };
  // One control covers the attribute on every element that inherits it, but only where an author can
  // reach that element (ADR 0008, addition 2026-12-26).
  const { reach } = matrix;
  const reachable = (r: MatrixRow): boolean => !reach || reach.has(r.element ?? '');
  const ownTests = (r: MatrixRow): boolean => (byRow.get(r.id)?.size ?? 0) > 0;
  const effective: Predicates = {
    hasUi: (r) => Boolean(r.uiLocation) || (Boolean(sharedOf(r)?.uiLocation) && reachable(r)),
    hasTests: (r) => ownTests(r) || (sharedOf(r)?.tests?.length ?? 0) > 0,
  };
  const strict: Predicates = { hasUi: (r) => Boolean(r.uiLocation), hasTests: ownTests };
  const roundTripOnly = (r: MatrixRow): boolean => {
    const t = byRow.get(r.id);
    return Boolean(t?.size) && [...(t ?? [])].every((id) => roundTripVia(id) !== undefined);
  };
  const roundTripThrough = (r: MatrixRow, editor: boolean): boolean =>
    [...(byRow.get(r.id) ?? [])].some((id) => {
      const via = roundTripVia(id);
      return via !== undefined && throughEditor(via) === editor;
    });
  const ids = matrix.categories.length
    ? matrix.categories
    : [...new Set(matrix.rows.map((r) => r.category ?? '?'))].map((id) => ({ id, label: id }));
  const categories = ids.map(({ id, label }): CategoryCoverage => {
    const inCat = matrix.rows.filter((r) => (r.category ?? '?') === id);
    const of = (...kinds: string[]): MatrixRow[] => inCat.filter((r) => kinds.includes(r.kind));
    return {
      id,
      label,
      elements: count(of('element'), effective),
      attributes: count(of('attribute'), effective),
      attributesStrict: count(of('attribute'), strict),
      attributesRoundTripOnly: of('attribute').filter((r) => !r.exception && roundTripOnly(r))
        .length,
      attributesRoundTripModel: of('attribute').filter(
        (r) => !exemptFromTests(r) && roundTripThrough(r, false),
      ).length,
      attributesRoundTripEditor: of('attribute').filter(
        (r) => !exemptFromTests(r) && roundTripThrough(r, true),
      ).length,
      constraints: count(of('constraint'), effective),
      vocabulary: count(of('vocabulary-class', 'vocabulary-attribute'), effective),
    };
  });
  const sum = (pick: (c: CategoryCoverage) => CoverageCounts): CoverageCounts =>
    categories.reduce(
      (a, c) => ({
        total: a.total + pick(c).total,
        uiExempt: a.uiExempt + pick(c).uiExempt,
        testsExempt: a.testsExempt + pick(c).testsExempt,
        withUi: a.withUi + pick(c).withUi,
        withTests: a.withTests + pick(c).withTests,
      }),
      { total: 0, uiExempt: 0, testsExempt: 0, withUi: 0, withTests: 0 },
    );
  const el = sum((c) => c.elements);
  const at = sum((c) => c.attributes);
  const atOwn = sum((c) => c.attributesStrict);
  const statusCounts: Record<string, number> = {};
  for (const r of matrix.rows)
    statusCounts[r.status ?? '?'] = (statusCounts[r.status ?? '?'] ?? 0) + 1;
  return {
    grouping,
    matrixFiles: matrix.files,
    categories,
    overall: {
      total: el.total + at.total,
      uiExempt: el.uiExempt + at.uiExempt,
      testsExempt: el.testsExempt + at.testsExempt,
      withUi: el.withUi + at.withUi,
      withTests: el.withTests + at.withTests,
    },
    overallPerRow: {
      total: el.total + atOwn.total,
      uiExempt: el.uiExempt + atOwn.uiExempt,
      testsExempt: el.testsExempt + atOwn.testsExempt,
      withUi: el.withUi + atOwn.withUi,
      withTests: el.withTests + atOwn.withTests,
    },
    specTestCount: new Set(specTests.map((t) => t.testId)).size,
    specTestsLinked: linked.size,
    dangling,
    unmatchedAnchors,
    anchorsWithoutRow,
    notSpecRefs,
    otherMatrixRefs,
    computedRefs,
    sectionRefs,
    statusCounts,
    exceptions: summariseExceptions(matrix.rows),
    pending: summarisePending(matrix.rows),
  };
}

const pct = (n: number, total: number): string =>
  total === 0 ? '-' : `${((100 * n) / total).toFixed(1)}%`;
const cell = (c: CoverageCounts, what: 'withUi' | 'withTests'): string => {
  const total = c.total - (what === 'withUi' ? c.uiExempt : c.testsExempt);
  return `${pct(c[what], total)} (${String(c[what])}/${String(total)})`;
};

/** Rows with a round-trip case, of the attribute rows that are not exempt from tests (as `cell`). */
const roundTripCell = (n: number, c: CoverageCounts): string => {
  const total = c.total - c.testsExempt;
  return `${pct(n, total)} (${String(n)}/${String(total)})`;
};

/** Markdown report for spec/coverage/report.md. Deterministic: no timestamps. */
export function renderReport(r: CoverageReport): string {
  const out: string[] = [
    '# Coverage report',
    '',
    'Generated by `packages/conformance` (coverage test); do not edit. Source: ' +
      r.matrixFiles.map((f) => `\`${f}\``).join(', ') +
      '.',
    '',
    'A row has a UI location when `uiLocation` is set. It has a test when `tests` is non-empty or a',
    '`specTest(...)` / `[ref] name` test refers to its `specRef` or `id` (see',
    '`packages/conformance/README.md`). Linked tests are not checked for passing here; the test',
    'run itself does that.',
    '',
    r.grouping === 'declaredIn'
      ? 'Per ADR 0008 an attribute row also counts as covered when `shared` in `index.json` has ' +
        'a coverage for its (`declaredIn`, `attribute`): one generic control or test covers the ' +
        'attribute on every element that inherits it (for example the ARIA attributes), except the ' +
        'elements in its `excludes` (ADR 0076). For the UI that holds only for the elements in ' +
        '`reach.json`: those on which `apps/web/src/shell/attributes/attributeReach.test.tsx` set the ' +
        'attributes in the panels.'
      : 'Shared coverage is ignored (grouping off): every row needs its own coverage.',
    '',
    `Elements and attributes together, shared coverage included: **UI ${cell(r.overall, 'withUi')}**, **tests ${cell(r.overall, 'withTests')}**.`,
    `Per row, own coverage only (no shared coverage): **UI ${cell(r.overallPerRow, 'withUi')}**, **tests ${cell(r.overallPerRow, 'withTests')}**.`,
    'The first figure counts an inherited attribute as covered when one generic control or test covers',
    'it on every element (ADR 0008); the second asks each row for its own. Read both.',
    '',
    `Rows with a UI exception are not in these figures (see "Exceptions"). Counted against every element and attribute, without leaving any out: **UI ${pct(r.overall.withUi, r.overall.total)} (${String(r.overall.withUi)}/${String(r.overall.total)})**; ${String(r.overall.uiExempt)} rows have an exception.`,
    '',
    '## Elements and attributes',
    '',
    '| Category | Elements UI | Elements tests | Attributes UI (shared incl.) | Attributes tests (shared incl.) | Attributes UI per row | Attributes tests per row | of which round trip only | Round trip: model | Round trip: via the editor |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...r.categories.map(
      (c) =>
        `| ${c.label} | ${cell(c.elements, 'withUi')} | ${cell(c.elements, 'withTests')} | ${cell(c.attributes, 'withUi')} | ${cell(c.attributes, 'withTests')} | ${cell(c.attributesStrict, 'withUi')} | ${cell(c.attributesStrict, 'withTests')} | ${String(c.attributesRoundTripOnly)} | ${roundTripCell(c.attributesRoundTripModel, c.attributesStrict)} | ${roundTripCell(c.attributesRoundTripEditor, c.attributesStrict)} |`,
    ),
    '',
    '"Round trip only": a row whose only own tests are cases of the generated attribute round trip',
    '(`runAttributeRoundTrip`): nothing is lost on reading and writing; the behaviour the spec describes',
    'is not tested there. "Round trip: model": the case runs through the parser and serializer of the',
    'model (the output is XSD-valid and canonically equal) or through the manifest writer of the model.',
    '"Round trip: via the editor": the case runs through the editor as it opens and saves an item or a',
    'test or section outline (only the roots that save reads; only that every attribute comes back).',
    'Both leave out rows exempt from tests, as the other test columns.',
    '',
    '## Constraints (Schematron) and vocabulary',
    '',
    '| Category | Constraints UI | Constraints tests | Vocabulary UI | Vocabulary tests |',
    '|---|---:|---:|---:|---:|',
    ...r.categories.map(
      (c) =>
        `| ${c.label} | ${cell(c.constraints, 'withUi')} | ${cell(c.constraints, 'withTests')} | ${cell(c.vocabulary, 'withUi')} | ${cell(c.vocabulary, 'withTests')} |`,
    ),
    '',
    '## Spec-bound tests',
    '',
    `- Tests that name a spec reference: ${String(r.specTestCount)}; linked to at least one matrix row: ${String(r.specTestsLinked)}.`,
    `- References to a section without a matrix row, in tests that link to no row at all: ${String(r.sectionRefs.length)}.`,
    `- Bracketed texts in test titles that are no spec reference (ADR numbers, rule ids; ignored): ${String(r.notSpecRefs.length)}.`,
    `- References to the QTI 2.x import matrix or a standard template (checked against spec/mapping and spec/rptemplates, no row here): ${String(r.otherMatrixRefs.length)}.`,
    `- References with a placeholder the scan cannot expand (write the values in the loop as a literal list): ${String(r.computedRefs.length)}.`,
    ...r.computedRefs.slice(0, 50).map((d) => `  - \`${d}\``),
    `- References that match no matrix row (typo or stale anchor): ${String(r.dangling.length)}.`,
    ...r.dangling.slice(0, 50).map((d) => `  - \`${d}\``),
    `- References to an anchor of the spec that has no matrix row (a section heading, or a class that is neither element nor attribute), in tests that link to no row at all: ${String(r.unmatchedAnchors.length)} test refs, ${String(distinctRefs(r.unmatchedAnchors).length)} distinct anchors.`,
    ...distinctRefs(r.unmatchedAnchors).map(([ref, n]) => `  - \`${ref}\` (${String(n)} tests)`),
    '',
    '## Exceptions',
    '',
    'Rows with a deliberate exception (`exception` in the matrix) are left out of the figure the',
    'exception covers, and listed here. Tests stay required unless the scope says otherwise.',
    '',
    ...(r.exceptions.length === 0
      ? ['None.']
      : r.exceptions.map(
          (e) =>
            `- ADR ${e.adr}, scope ${e.scope}${e.pending ? ', still to be built' : ''}: ${String(e.rows)} row(s). ${e.reason ?? 'The reason differs per row; see the matrix.'}`,
        )),
    ...(r.pending.length === 0
      ? []
      : [
          '',
          'Still to be built (`pending`; not counted as covered):',
          '',
          ...r.pending.map((p) => `- ${p.element}: ${p.attributes.join(', ')}`),
        ]),
    '',
    'Spec anchors that tests cite and that deliberately have no row (`anchorsWithoutRow` in',
    '`index.json`): no element or attribute, so nothing to count. Tests that cite only such an',
    'anchor are not listed above as an open anchor.',
    '',
    ...(r.anchorsWithoutRow.length === 0
      ? ['None.']
      : r.anchorsWithoutRow.map(
          (a) => `- \`${a.ref}\` (${String(a.tests)} tests without another row): ${a.reason}`,
        )),
    '',
    '## Status (all rows)',
    '',
    Object.entries(r.statusCounts)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(', '),
    '',
  ];
  return out.join('\n');
}

/** The sections of the QTI 2.x import matrix (ADR 0063), in report order. */
const IMPORT_SECTIONS = [
  'elements',
  'attributes',
  'structure',
  'required',
  'resourceTypes',
  'metadata',
  'constructs',
] as const;

/** The fields of an import row the report counts. */
export interface ImportRowCounts {
  readonly class?: string;
  readonly status?: string;
  readonly review?: boolean;
}

/** Rows per section of spec/mapping/qti2-to-qti3.json, `null` when there is no import matrix. */
export function loadImportMatrix(
  file: string = join(REPO_ROOT, 'spec', 'mapping', 'qti2-to-qti3.json'),
): Record<string, readonly ImportRowCounts[]> | null {
  if (!existsSync(file)) return null;
  const json = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  return Object.fromEntries(
    IMPORT_SECTIONS.map((s) => [s, Array.isArray(json[s]) ? (json[s] as never[]) : []]),
  );
}

/**
 * The import section of report.md: rows per class and status for each section of the QTI 2.x
 * import matrix. It is kept apart from the QTI 3.0 figures above; its own test is
 * import-coverage.test.ts.
 */
export function renderImportSection(
  m: Readonly<Record<string, readonly ImportRowCounts[]>> | null,
): string {
  if (!m) return '';
  const count = (rows: readonly ImportRowCounts[], f: (r: (typeof rows)[number]) => boolean) =>
    String(rows.filter(f).length);
  const line = (name: string, rows: readonly ImportRowCounts[]) =>
    `| ${name} | ${String(rows.length)} | ${count(rows, (r) => r.class === 'A')} | ${count(rows, (r) => r.class === 'B')} | ${count(rows, (r) => r.class === 'C')} | ${count(rows, (r) => r.status === 'getest')} | ${count(rows, (r) => r.status === 'niet-omzetbaar')} | ${count(rows, (r) => r.status === 'open')} | ${count(rows, (r) => r.review === true)} |`;
  const all = IMPORT_SECTIONS.flatMap((s) => m[s] ?? []);
  return [
    '## Import QTI 2.x (ADR 0063)',
    '',
    'From `spec/mapping/qti2-to-qti3.json`, apart from the QTI 3.0 figures above. Class A: mechanical,',
    'B: converted with a rule, C: not convertible (reported). Its own test is',
    '`packages/conformance/src/import-coverage.test.ts`.',
    '',
    '| Section | Rows | A | B | C | getest | niet-omzetbaar | open | to review |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...IMPORT_SECTIONS.map((s) => line(s, m[s] ?? [])),
    line('**all**', all),
    '',
  ].join('\n');
}

export function writeReport(report: CoverageReport, path = join(COVERAGE_DIR, 'report.md')): void {
  const imports = renderImportSection(loadImportMatrix());
  writeFileSync(path, renderReport(report) + (imports ? `\n${imports}` : ''));
}

export interface Thresholds {
  readonly minUi: number;
  readonly minTests: number;
}

/**
 * Thresholds from the environment. Reporting only by default. `QTI_COVERAGE_ENFORCE=1` demands
 * 100% (04: "faalt als een XSD-element of -attribuut geen uiLocation of geen test heeft");
 * `QTI_COVERAGE_MIN_UI` / `QTI_COVERAGE_MIN_TESTS` (percentages) set a ratchet in between.
 */
export function thresholdsFromEnv(env: NodeJS.ProcessEnv = process.env): Thresholds {
  const base = env['QTI_COVERAGE_ENFORCE'] === '1' ? 100 : 0;
  const num = (v: string | undefined): number => {
    const n = Number(v);
    return v !== undefined && v !== '' && Number.isFinite(n) ? n : base;
  };
  return { minUi: num(env['QTI_COVERAGE_MIN_UI']), minTests: num(env['QTI_COVERAGE_MIN_TESTS']) };
}

/** Human-readable threshold violations per category (empty when everything passes). */
export function thresholdViolations(report: CoverageReport, t: Thresholds): string[] {
  const out: string[] = [];
  for (const c of report.categories) {
    const all = [c.elements, c.attributes];
    const uiTotal = all.reduce((n, x) => n + x.total - x.uiExempt, 0);
    const testsTotal = all.reduce((n, x) => n + x.total - x.testsExempt, 0);
    const ui = uiTotal === 0 ? 100 : (all.reduce((n, x) => n + x.withUi, 0) / uiTotal) * 100;
    const tests =
      testsTotal === 0 ? 100 : (all.reduce((n, x) => n + x.withTests, 0) / testsTotal) * 100;
    if (ui < t.minUi) out.push(`${c.id}: uiLocation ${ui.toFixed(1)}% < ${String(t.minUi)}%`);
    if (tests < t.minTests)
      out.push(`${c.id}: tests ${tests.toFixed(1)}% < ${String(t.minTests)}%`);
  }
  return out;
}
