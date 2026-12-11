import {
  checkSerializable,
  createPackageValidator,
  isQtiDocument,
  checkPackageSerializable,
  mergeProblems,
  resolvePath,
  validatePackage,
  type PackageInfo,
  type Problem,
  type Severity,
} from './validation';
import { resolvePackagePath } from './validation/refs';
import type { XmlDocument, XmlElement } from './xml/nodes';

/**
 * The Checkup: all problems of a package, grouped (ADR 0052, decision 6). Pure: it only sorts what
 * `validatePackage` and `checkPackageSerializable` found, one report per cause (`mergeProblems`).
 * The rules themselves belong to the validation layer; nothing here decides what is a problem.
 *
 * Where a problem goes:
 * - `package`: about the package as a whole. PKG-01 `no-manifest`, `nested-manifest`,
 *   `organizations-not-empty`; every PKG-05 (safe import); PKG-06 on the manifest's own LOM.
 * - `tests`: problems in a test file or a shared section file, per place of the outline: the test,
 *   a part, a section or an item ref (TEST-*, XSD, ...). `section` names the section it stands in,
 *   so the Checkup can group by section.
 * - `questions`: problems in an item: the content rules, CAT-*, IDREF-*, XSD. Per item file.
 * - `files`: package rules per file (PKG-01 for the rest, PKG-02, PKG-03, PKG-04, PKG-06 of a
 *   resource, PKG-07, STIM-01), and everything found in a stimulus file.
 * A problem is in exactly one group, so nothing counts twice. Errors block Export and Check
 * package, never Save (ADR 0013, `blocksExport`).
 */

export type FileKind = 'item' | 'stimulus' | 'test' | 'section' | 'manifest' | 'other';

export interface CheckupProblem {
  readonly problem: Problem;
  /** The package path of the file the problem was found in (`imsmanifest.xml` for the manifest). */
  readonly documentPath: string;
  /**
   * The file the problem is about: where it sits, except for a manifest problem about a resource or
   * a file (the file it names). `null` for a problem about the package as a whole.
   */
  readonly file: string | null;
}

export interface SeverityCounts {
  readonly error: number;
  readonly warning: number;
  readonly note: number;
}

export type OutlinePlaceKind = 'test' | 'part' | 'section' | 'item-ref' | 'section-ref';

export interface OutlinePlace {
  readonly kind: OutlinePlaceKind;
  /** `identifier` of the place (the test, part, section or item ref). */
  readonly identifier: string;
  /** Path of the place element (as `Problem.path`), to find it in the Outline. */
  readonly path: string;
  /** The nearest section the place stands in or is (identifier), `null` for test and parts. */
  readonly section: string | null;
  /** The part it stands in or is, when the file has one. */
  readonly part: string | null;
  readonly problems: readonly CheckupProblem[];
}

export interface TestGroup {
  /** The test file or the section file. */
  readonly documentPath: string;
  readonly kind: 'test' | 'section';
  readonly identifier: string;
  readonly title: string;
  /** In document order of the places; the problems of a place errors first. */
  readonly places: readonly OutlinePlace[];
  readonly counts: SeverityCounts;
}

export interface QuestionGroup {
  readonly documentPath: string;
  readonly identifier: string;
  readonly title: string;
  readonly problems: readonly CheckupProblem[];
  readonly counts: SeverityCounts;
}

export interface FileGroup {
  readonly path: string;
  readonly kind: FileKind;
  /** The manifest resource of the file, when the problem names one. */
  readonly resource?: string;
  readonly problems: readonly CheckupProblem[];
  readonly counts: SeverityCounts;
}

/** One kind of problem: "15 places in 10 questions". */
export interface KindCount {
  readonly ruleId: string;
  /** `validation.<rule>.<variant>`: one kind per message. */
  readonly messageKey: string;
  readonly severity: Severity;
  /** Number of reports. */
  readonly places: number;
  /** Distinct item files among them. */
  readonly questions: number;
  /** Distinct files among them. */
  readonly files: number;
}

export interface Checkup {
  readonly package: readonly CheckupProblem[];
  readonly tests: readonly TestGroup[];
  readonly questions: readonly QuestionGroup[];
  readonly files: readonly FileGroup[];
  /** Per kind of problem, errors first, then by count. */
  readonly kinds: readonly KindCount[];
  readonly totals: SeverityCounts;
  /** Errors block Export for delivery and Check package (ADR 0013). */
  readonly blocksExport: boolean;
  /** Always false: Save is never blocked (ADR 0013). */
  readonly blocksSave: false;
}

export interface CheckupInput {
  readonly package: PackageInfo;
  /** `validatePackage` of the package, when the caller has it already (incremental validator). */
  readonly results?: ReadonlyMap<string, readonly Problem[]>;
  /** `checkPackageSerializable`, when the caller has it already. */
  readonly xsd?: ReadonlyMap<string, readonly Problem[]>;
}

const MANIFEST = 'imsmanifest.xml';
const RANK: Readonly<Record<Severity, number>> = { error: 0, warning: 1, note: 2 };
const bySeverity = (a: CheckupProblem, b: CheckupProblem): number =>
  RANK[a.problem.severity] - RANK[b.problem.severity];

function count(list: readonly CheckupProblem[]): SeverityCounts {
  const c = { error: 0, warning: 0, note: 0 };
  for (const p of list) c[p.problem.severity] += 1;
  return c;
}

const variantOf = (p: Problem): string => p.messageKey.split('.').pop() ?? '';

function kindOfDoc(doc: XmlDocument | undefined, path: string): FileKind {
  if (path === MANIFEST) return 'manifest';
  switch (doc?.root.name) {
    case 'qti-assessment-item':
      return 'item';
    case 'qti-assessment-stimulus':
      return 'stimulus';
    case 'qti-assessment-test':
      return 'test';
    case 'qti-assessment-section':
      return 'section';
    default:
      return 'other';
  }
}

const attrOf = (el: XmlElement | undefined, name: string): string => el?.attributes[name] ?? '';

/** The elements on the way from the root to the problem, outermost first. */
function ancestors(doc: XmlDocument, p: Problem): XmlElement[] {
  const out: XmlElement[] = [];
  for (let n = 1; n <= p.location.steps.length; n++) {
    const el = resolvePath(doc, { steps: p.location.steps.slice(0, n) });
    if (el) out.push(el);
  }
  return out;
}

const PLACE_OF: Readonly<Record<string, OutlinePlaceKind>> = {
  'qti-assessment-test': 'test',
  'qti-test-part': 'part',
  'qti-assessment-section': 'section',
  'qti-assessment-item-ref': 'item-ref',
  'qti-assessment-section-ref': 'section-ref',
};

function placeOf(
  doc: XmlDocument,
  entry: CheckupProblem,
): Omit<OutlinePlace, 'problems'> & { readonly key: string } {
  const chain = ancestors(doc, entry.problem);
  let at = -1;
  chain.forEach((el, i) => {
    if (PLACE_OF[el.name] !== undefined) at = i;
  });
  const el = chain[at] ?? doc.root;
  const kind =
    PLACE_OF[el.name] ?? (doc.root.name === 'qti-assessment-section' ? 'section' : 'test');
  const upTo = chain.slice(0, Math.max(at, 0) + 1);
  const section = [...upTo].reverse().find((e) => e.name === 'qti-assessment-section');
  const part = [...upTo].reverse().find((e) => e.name === 'qti-test-part');
  const steps = entry.problem.location.steps.slice(0, Math.max(at, 0) + 1);
  const path = steps.map((s) => `/${s.name}[${String(s.index + 1)}]`).join('');
  return {
    kind,
    identifier: attrOf(el, 'identifier'),
    path,
    section: section ? attrOf(section, 'identifier') : null,
    part: part ? attrOf(part, 'identifier') : null,
    key: path,
  };
}

/** The file a manifest problem is about: the resource it sits in, or the file it names. */
function manifestFile(
  manifest: XmlDocument,
  p: Problem,
): { path: string | undefined; resource?: string } {
  const resource = ancestors(manifest, p).find((e) => e.name === 'resource');
  if (resource) {
    const href = attrOf(resource, 'href');
    const first = resource.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'file',
    );
    const target = resolvePackagePath(undefined, href || attrOf(first, 'href'));
    const id = attrOf(resource, 'identifier');
    return { path: target, ...(id ? { resource: id } : {}) };
  }
  const named = p.params['path'];
  return { path: typeof named === 'string' ? named : undefined };
}

/** Groups the problems of a package for the Checkup (ADR 0052, decision 6). */
export function groupPackageProblems(input: CheckupInput): Checkup {
  const pkg = input.package;
  const rules = input.results ?? validatePackage(pkg);
  const xsd = input.xsd ?? checkPackageSerializable(pkg);
  const docs = pkg.documents ?? new Map<string, XmlDocument>();
  const docOf = (path: string): XmlDocument | undefined =>
    path === MANIFEST ? pkg.manifest : docs.get(path);

  const packageList: CheckupProblem[] = [];
  interface PlaceEntry {
    place: Omit<OutlinePlace, 'problems'>;
    list: CheckupProblem[];
  }
  type PlaceMap = Map<string, PlaceEntry>;
  const testMap = new Map<string, PlaceMap>();
  const questionMap = new Map<string, CheckupProblem[]>();
  const fileMap = new Map<string, { kind: FileKind; resource?: string; list: CheckupProblem[] }>();

  const toFile = (path: string, resource: string | undefined, entry: CheckupProblem): void => {
    const hit =
      fileMap.get(path) ??
      (() => {
        const created: { kind: FileKind; resource?: string; list: CheckupProblem[] } = {
          kind: kindOfDoc(docOf(path), path),
          list: [],
        };
        if (resource !== undefined) created.resource = resource;
        fileMap.set(path, created);
        return created;
      })();
    if (resource !== undefined && hit.resource === undefined) hit.resource = resource;
    hit.list.push(entry);
  };

  const all = new Set([...rules.keys(), ...xsd.keys()]);
  const everything: CheckupProblem[] = [];
  for (const path of all) {
    const merged = mergeProblems(rules.get(path) ?? [], xsd.get(path) ?? []);
    for (const problem of merged) {
      const id = problem.ruleId;
      const variant = variantOf(problem);
      const doc = docOf(path);
      const kind = kindOfDoc(doc, path);
      // Where the problem goes: the package, a file (with its resource), a question or the outline.
      let route: 'package' | 'file' | 'question' | 'outline' = 'outline';
      let file: string | null = path;
      let resource: string | undefined;
      if (id === 'PKG-05') {
        route = 'package';
        file = null;
      } else if (kind === 'manifest') {
        const wholePackage =
          id === 'PKG-01' &&
          ['no-manifest', 'nested-manifest', 'organizations-not-empty'].includes(variant);
        const target =
          pkg.manifest && !wholePackage ? manifestFile(pkg.manifest, problem) : { path: undefined };
        if (wholePackage || target.path === undefined) {
          route = 'package';
          file = null;
        } else {
          route = 'file';
          file = target.path;
          resource = target.resource;
        }
      } else if (
        id.startsWith('PKG-') ||
        id === 'STIM-01' ||
        kind === 'stimulus' ||
        kind === 'other'
      ) {
        route = 'file';
      } else if (kind === 'item') {
        route = 'question';
      }
      const entry: CheckupProblem = { problem, documentPath: path, file };
      everything.push(entry);
      if (route === 'package') packageList.push(entry);
      else if (route === 'file' && file !== null) toFile(file, resource, entry);
      else if (route === 'question') {
        const list = questionMap.get(path) ?? [];
        list.push(entry);
        questionMap.set(path, list);
      } else if (doc) {
        const place = placeOf(doc, entry);
        const places: PlaceMap = testMap.get(path) ?? (new Map() as PlaceMap);
        const hit = places.get(place.key) ?? { place, list: [] };
        hit.list.push(entry);
        places.set(place.key, hit);
        testMap.set(path, places);
      }
    }
  }

  const rootOf = (path: string): XmlElement | undefined => docOf(path)?.root;
  const tests: TestGroup[] = [...testMap].map(([documentPath, places]) => {
    const root = rootOf(documentPath);
    const list = [...places.values()].map(({ place, list: l }) => ({
      ...place,
      problems: [...l].sort(bySeverity),
    }));
    return {
      documentPath,
      kind: root?.name === 'qti-assessment-section' ? 'section' : 'test',
      identifier: attrOf(root, 'identifier'),
      title: attrOf(root, 'title'),
      places: list,
      counts: count(list.flatMap((p) => p.problems)),
    };
  });
  const questions: QuestionGroup[] = [...questionMap].map(([documentPath, list]) => ({
    documentPath,
    identifier: attrOf(rootOf(documentPath), 'identifier'),
    title: attrOf(rootOf(documentPath), 'title'),
    problems: [...list].sort(bySeverity),
    counts: count(list),
  }));
  const files: FileGroup[] = [...fileMap].map(([path, f]) => ({
    path,
    kind: f.kind,
    ...(f.resource !== undefined ? { resource: f.resource } : {}),
    problems: [...f.list].sort(bySeverity),
    counts: count(f.list),
  }));

  const kinds = new Map<string, { entries: CheckupProblem[] }>();
  for (const e of everything) {
    const hit = kinds.get(e.problem.messageKey) ?? { entries: [] };
    hit.entries.push(e);
    kinds.set(e.problem.messageKey, hit);
  }
  const kindCounts: KindCount[] = [...kinds].map(([messageKey, { entries }]) => {
    const first = entries[0] as CheckupProblem;
    return {
      ruleId: first.problem.ruleId,
      messageKey,
      severity: first.problem.severity,
      places: entries.length,
      questions: new Set(
        entries.flatMap((e) =>
          e.file !== null && kindOfDoc(docOf(e.file), e.file) === 'item' ? [e.file] : [],
        ),
      ).size,
      files: new Set(entries.flatMap((e) => (e.file === null ? [] : [e.file]))).size,
    };
  });
  kindCounts.sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.places - a.places);

  return {
    package: [...packageList].sort(bySeverity),
    tests,
    questions,
    files,
    kinds: kindCounts,
    totals: count(everything),
    blocksExport: everything.some((e) => e.problem.severity === 'error'),
    blocksSave: false,
  };
}

// ---- F8 order (ADR 0052, decision 3) ---------------------------------------------------------------

/**
 * Every problem of the Checkup in the order F8 walks them: all errors, then all warnings, then all
 * notes (the severities of the rule catalogue; a note blocks nothing). Within a severity the order
 * of the Checkup: the package, the tests (place by place), the questions, the files.
 */
export function orderCheckup(checkup: Checkup): CheckupProblem[] {
  const flat: CheckupProblem[] = [
    ...checkup.package,
    ...checkup.tests.flatMap((t) => t.places.flatMap((p) => p.problems)),
    ...checkup.questions.flatMap((q) => q.problems),
    ...checkup.files.flatMap((f) => f.problems),
  ];
  return (['error', 'warning', 'note'] as const).flatMap((severity) =>
    flat.filter((e) => e.problem.severity === severity),
  );
}

/**
 * A key that stays the same for the same problem after a fix elsewhere: file, rule, message, path
 * and parameters. The same cause twice in one place (identical key) is told apart by `nextAfterFix`
 * by its rank among the equals.
 */
export function problemKey(e: CheckupProblem): string {
  const p = e.problem;
  return [e.documentPath, p.ruleId, p.messageKey, p.path, JSON.stringify(p.params)].join('\u0000');
}

/**
 * The next (`direction` 1) or previous (-1) problem after `current` in `list`, going round at the
 * ends. `current` null gives the first (or, backwards, the last). Undefined for an empty list. A
 * `current` that is no longer in the list is found by its key.
 */
export function nextProblem(
  list: readonly CheckupProblem[],
  current: CheckupProblem | null,
  direction: 1 | -1 = 1,
): CheckupProblem | undefined {
  if (list.length === 0) return undefined;
  if (current === null) return direction === 1 ? list[0] : list[list.length - 1];
  let at = list.indexOf(current);
  if (at < 0) {
    const key = problemKey(current);
    at = list.findIndex((e) => problemKey(e) === key);
  }
  if (at < 0) return direction === 1 ? list[0] : list[list.length - 1];
  return list[(at + direction + list.length) % list.length];
}

/**
 * Where F8 goes after a fix: the first problem of `after` that stood behind `fixed` in `before`
 * (a new problem counts as behind it), else the first. The next F8 so starts at the next report,
 * not at 1.
 */
export function nextAfterFix(
  before: Checkup,
  after: Checkup,
  fixed: CheckupProblem,
): CheckupProblem | undefined {
  const old = orderCheckup(before);
  const now = orderCheckup(after);
  if (now.length === 0) return undefined;
  const fixedKey = problemKey(fixed);
  const fixedAt = Math.max(
    old.indexOf(fixed),
    old.findIndex((e) => problemKey(e) === fixedKey),
  );
  // rank of each key in the old list, per occurrence, so equal keys keep their places
  const seen = new Map<string, number>();
  const oldRank = new Map<string, number>();
  old.forEach((e, i) => {
    const key = problemKey(e);
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    oldRank.set(`${key}\u0001${String(n)}`, i);
  });
  const used = new Map<string, number>();
  for (const e of now) {
    const key = problemKey(e);
    const n = used.get(key) ?? 0;
    used.set(key, n + 1);
    const rank = oldRank.get(`${key}\u0001${String(n)}`);
    if (rank === undefined || rank > fixedAt) return e;
  }
  return now[0];
}

/**
 * The Checkup of a package that is checked again and again while it is edited (ADR 0005): the same
 * result as `groupPackageProblems({ package })`, but only the documents that changed are validated
 * again. The rules go through the incremental package validator (a document and what its rules read
 * of the package); the XSD check depends on the document alone, so it is kept per document object.
 * Documents the editor did not touch must stay the same object (structural sharing), as for the
 * package validator. Pure data: it runs in a Web Worker.
 */
export interface CheckupValidator {
  /** The Checkup of the package; equal to `groupPackageProblems({ package: pkg })`. */
  update(pkg: PackageInfo): Checkup;
  /** Package paths whose rules ran again in the last `update`. */
  readonly lastValidated: readonly string[];
  /** Package paths whose XSD check ran again in the last `update`. */
  readonly lastChecked: readonly string[];
  reset(): void;
}

export function createCheckupValidator(): CheckupValidator {
  let rules = createPackageValidator();
  let xsdCache = new WeakMap<XmlDocument, Problem[]>();
  let checked: string[] = [];
  return {
    get lastValidated() {
      return rules.lastValidated;
    },
    get lastChecked() {
      return checked;
    },
    reset() {
      rules = createPackageValidator();
      xsdCache = new WeakMap();
      checked = [];
    },
    update(pkg) {
      const results = rules.update(pkg);
      const xsd = new Map<string, Problem[]>();
      checked = [];
      for (const [path, doc] of pkg.documents ?? []) {
        if (!isQtiDocument(doc)) continue;
        let list = xsdCache.get(doc);
        if (!list) {
          list = checkSerializable(doc);
          xsdCache.set(doc, list);
          checked.push(path);
        }
        xsd.set(path, list);
      }
      return groupPackageProblems({ package: pkg, results, xsd });
    },
  };
}
