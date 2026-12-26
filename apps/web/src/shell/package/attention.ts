import {
  cp,
  createCheckupValidator,
  getAttribute,
  isElement,
  orderCheckup,
  parseSection,
  parseTest,
  problemKey,
  validation,
  type CheckupProblem,
  type FileKind,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { quoted } from '@qti3-editor/editor';
import { editorT } from '../editorTexts';
import { placeInTest } from '../test/problemsOfTest';
import { messageText, withRuleCode } from '../plainParams';
import { importMarkerReasons } from '../import/scan';
import { ir } from '../import/texts';
import { fixText, MARGIN_VIEW_TEXTS } from '../margin/texts';
import { baseName, type LineKind, type PackageIndex } from './lines';
import { pk as pt } from './texts';

/**
 * "Not right yet" (ADR 0051): every report of the validation layer (`validatePackage`, grouped by
 * the Checkup of ADR 0052) in plain words, with the solution as a button. The groups are the
 * package, the places of a test, a question and a file. Pure: it reads the package and describes
 * what could be done; `fixes.ts` does it.
 */

export type Fix =
  /** An item that no test uses: choose the section of a test it goes in (ADR 0069). */
  | { readonly id: 'addToTest'; readonly path: string }
  /** The same: take the item out of the package. */
  | { readonly id: 'deleteItem'; readonly path: string }
  /** A file that nothing uses and no resource lists: take it out of the package. */
  | { readonly id: 'removeStray'; readonly path: string }
  /** The same file: keep it, on the list of the package. */
  | { readonly id: 'keepStray'; readonly path: string }
  /** A file a document or the list names but the package lacks: add it (stored at `path`). */
  | { readonly id: 'addFile'; readonly path: string }
  /** The same: the document points at another file of the package. */
  | { readonly id: 'useFile'; readonly path: string; readonly document: string }
  /** The same: take the reference out of the document. */
  | { readonly id: 'takeOut'; readonly path: string; readonly document: string }
  /** The list names a file the package lacks: take it off the list. */
  | { readonly id: 'unlist'; readonly path: string }
  /** The list of the package does not say what a document uses: complete it. */
  | { readonly id: 'finalize' }
  /** Files without a language (AUTH-16): one language for all of them, proposed and changeable. */
  | { readonly id: 'setLanguages'; readonly paths: readonly string[]; readonly suggested: string }
  /** The label does not name every language of the content (PKG-06). */
  | { readonly id: 'languages'; readonly owner: cp.MetadataOwner }
  /**
   * A solution of the validation layer for a problem of the manifest (PKG-01 href not in the
   * files, organizations not empty; PKG-02 type): the model's own fix, with its label in words.
   * `blocked` is why it is switched off now.
   */
  | {
      readonly id: 'rule';
      readonly rule: string;
      readonly fixId: string;
      readonly label: string;
      readonly problem: validation.Problem;
      readonly blocked?: string;
    }
  /** Open the question or test. */
  | { readonly id: 'openDoc'; readonly path: string }
  /** A note from another program in `file/metadata` that the schema cannot check: take it out. */
  | {
      readonly id: 'removeForeign';
      readonly resource: string;
      readonly file: string;
      readonly element: string;
    };

export type AttentionSeverity = 'error' | 'warning' | 'note';

export interface Attention {
  /** Stable for the same report after a fix elsewhere (`problemKey`), made unique among equals. */
  readonly key: string;
  readonly severity: AttentionSeverity;
  /** The rule (`PKG-01`), `FILE-METADATA` or `UNUSED-ITEM`. */
  readonly rule: string;
  /** In words. */
  readonly text: string;
  /** Where it is: an outline place or a file, for the second line. */
  readonly place: string;
  /** The element or attribute concerned, shown with QTI names. */
  readonly qn: string;
  readonly fixes: readonly Fix[];
  /** The package path the report is about; `null` for the package itself. */
  readonly path: string | null;
  /** In a test file: the place of the outline it is about (kind and identifier), to go to it. */
  readonly at?: { readonly kind: string; readonly identifier: string };
  /** The problem of the validation layer it comes from, for *Show in XML view*. */
  readonly source?: validation.Problem;
  /**
   * The package path of the file whose XML holds the report, for *Show in XML view*; absent for a
   * report in the manifest, which has no XML view of its own (ADR 0059 row 7).
   */
  readonly inXmlOf?: string;
  /** Work not done yet: shown as "To do", severity `note`. */
  readonly todo?: true;
  /** Set on every to-do: it stops the export for delivery until it is done (ADR 0013). */
  readonly blocks?: true;
}

export type AttentionScope = 'package' | 'test' | 'question' | 'file';

export interface AttentionGroup {
  readonly key: string;
  readonly scope: AttentionScope;
  /** `package/texts.ts` key of the heading kind ("Question"), with `name` as its value. */
  readonly kind: string;
  readonly name: string;
  readonly path: string | null;
  readonly entries: readonly Attention[];
}

export interface AttentionList {
  /** In the order of the page: the package, the tests, the questions, the files. */
  readonly groups: readonly AttentionGroup[];
  /** In the order F8 walks them (errors, warnings, notes). */
  readonly flat: readonly Attention[];
  readonly errors: number;
  readonly warnings: number;
  readonly notes: number;
  /** Of the notes, the work not done yet. */
  readonly todo: number;
  /** Errors block export (ADR 0013); saving is never blocked. */
  readonly blocksExport: boolean;
}

const KIND_OF_FILE: Readonly<Record<FileKind, string>> = {
  item: 'attention.kind.question',
  stimulus: 'attention.kind.stimulus',
  test: 'attention.kind.test',
  section: 'attention.kind.section',
  manifest: 'attention.kind.package',
  other: 'attention.kind.file',
};

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The root of a test or section file, or `null` when it cannot be read. */
function testRoot(pkg: cp.QtiPackage, path: string): XmlElement | null {
  const bytes = pkg.files.get(path);
  if (!bytes) return null;
  const xml = cp.bytesToText(bytes);
  try {
    return (xml.includes('<qti-assessment-test') ? parseTest(xml) : parseSection(xml)).root;
  } catch {
    return null;
  }
}

/** The name of the item a reference of a test points to (woordenlijst rule 4), if it has a file. */
function itemOfRef(
  root: XmlElement,
  testPath: string,
  identifier: string,
  index: PackageIndex,
): string | undefined {
  const refs: XmlElement[] = [];
  const walk = (el: XmlElement): void => {
    if (el.name === 'qti-assessment-item-ref') refs.push(el);
    else for (const child of el.children) if (isElement(child)) walk(child);
  };
  walk(root);
  const href = refs.find((r) => getAttribute(r, 'identifier') === identifier)?.attributes['href'];
  if (href === undefined) return undefined;
  return index.byPath.get(cp.resolvePackagePath(testPath, href) ?? '')?.title;
}

/** PKG-08 names the other item by its file: in teacher words it is its title. */
function otherByTitle(e: CheckupProblem, index: PackageIndex): Record<string, string> {
  if (e.problem.ruleId !== 'PKG-08') return {};
  const title = index.byPath.get(String(e.problem.params['other']))?.title;
  return title ? { other: title } : {};
}

/** The element names of the QTI side of a rule, for the technical view. */
const qnOf = (e: CheckupProblem): string =>
  `${e.problem.ruleId}${e.problem.location.attribute ? ` · @${e.problem.location.attribute}` : ''}`;

/** The owner of a PKG-06 report: the resource it sits in, or the manifest. */
function ownerOfProblem(pkg: cp.QtiPackage, e: CheckupProblem): cp.MetadataOwner {
  const steps = e.problem.location.steps;
  for (let n = steps.length; n >= 1; n -= 1) {
    const el: XmlElement | undefined = validation.resolvePath(pkg.manifest, {
      steps: steps.slice(0, n),
    });
    if (el?.name === 'resource') return { resource: el.attributes['identifier'] ?? '' };
  }
  return 'manifest';
}

/** The fixes of the validation layer for a problem in the manifest. */
function ruleFixes(pkg: cp.QtiPackage, index: PackageIndex, p: validation.Problem): Fix[] {
  try {
    return validation.fixesFor(pkg.manifest, p, { package: index.info }).map((f) => ({
      id: 'rule',
      rule: p.ruleId,
      fixId: f.id,
      label: fixText(f.labelKey, f.params),
      problem: p,
      ...(f.blocked ? { blocked: fixText(f.blocked.reasonKey, f.blocked.params) } : {}),
    }));
  } catch {
    return [];
  }
}

/**
 * TEST-10 seen from the other side (ADR 0069): the fix of PKG-08, which gives the item the
 * identifier of its reference, offered when it solves this report. The test cannot do that when
 * the identifier of the item is taken in it.
 */
function itemTakesRefIdentifier(
  pkg: cp.QtiPackage,
  index: PackageIndex,
  p: validation.Problem,
): Fix[] {
  const asPackage: validation.Problem = {
    ...p,
    ruleId: 'PKG-08',
    location: { steps: [{ name: pkg.manifest.root.name, index: 0 }] },
  };
  return ruleFixes(pkg, index, asPackage).filter((f) => {
    if (f.id !== 'rule') return false;
    const done = validation.applyFix(pkg.manifest, f.problem, f.fixId, undefined, {
      package: index.info,
    });
    return [...(done.files?.values() ?? [])].some(
      (d) => d.root.attributes['identifier'] === p.params['ref'],
    );
  });
}

function fixesOf(
  pkg: cp.QtiPackage,
  index: PackageIndex,
  e: CheckupProblem,
  kind: FileKind | undefined,
): Fix[] {
  const p = e.problem;
  const variant = p.messageKey.split('.').pop() ?? '';
  const rule = p.ruleId;
  const doc = e.documentPath;
  const missingFromDoc = (): Fix[] => {
    // `href` is as written in the document; PKG-01 also gives the resolved `path`.
    const target = str(p.params['path']) || cp.resolvePackagePath(doc, str(p.params['href']));
    if (!target) return [];
    return [
      { id: 'addFile', path: target },
      { id: 'useFile', path: target, document: doc },
      { id: 'takeOut', path: target, document: doc },
    ];
  };
  if (rule === 'PKG-01') {
    if (variant === 'file-not-in-resource')
      return [
        { id: 'removeStray', path: str(p.params['path']) },
        { id: 'keepStray', path: str(p.params['path']) },
      ];
    if (variant === 'referenced-file-missing') return missingFromDoc();
    if (variant === 'file-missing') {
      const path = cp.resolvePackagePath('', str(p.params['href']));
      return path
        ? [
            { id: 'addFile', path },
            { id: 'unlist', path },
          ]
        : [];
    }
    if (variant === 'href-not-in-files' || variant === 'organizations-not-empty')
      return ruleFixes(pkg, index, p);
    return [];
  }
  if (rule === 'PKG-02' || rule === 'PKG-08') return ruleFixes(pkg, index, p);
  if ((rule === 'STIM-01' || rule === 'TEST-07' || rule === 'CAT-03') && variant === 'file-missing')
    return missingFromDoc();
  if (rule === 'PKG-03') return [{ id: 'finalize' }];
  if (rule === 'PKG-06') return [{ id: 'languages', owner: ownerOfProblem(pkg, e) }];
  const line = index.byPath.get(doc);
  const open: Fix[] =
    line && (line.kind === 'item' || line.kind === 'test') && (kind === 'item' || kind === 'test')
      ? [{ id: 'openDoc', path: doc }]
      : [];
  return rule === 'TEST-10' ? [...itemTakesRefIdentifier(pkg, index, p), ...open] : open;
}

/** The language to propose: what the package says, else what its files use, else the computer's. */
function suggestedLanguage(pkg: cp.QtiPackage): string {
  return (
    cp.readLomRecords(pkg, 'manifest')[0]?.fields.languages[0] ||
    cp.packageLanguagesUsed(pkg).find((l) => l !== '') ||
    (typeof navigator === 'undefined' ? '' : navigator.language) ||
    'en'
  );
}

const lacksLanguage = (e: CheckupProblem): boolean =>
  e.problem.messageKey === 'validation.AUTH-16.no-language';

/**
 * The items on the list of a package that no test of it uses, directly or through a section file.
 * Without a test there is nothing to say (an item bank). A version of another item (CP 3.0.0
 * variant) goes with that item.
 */
function unusedItems(index: PackageIndex): string[] {
  const reached = new Set(index.lines.filter((l) => l.kind === 'test').map((l) => l.path));
  if (reached.size === 0) return [];
  // A `Set` also visits what is added to it while it is walked.
  for (const path of reached)
    for (const used of index.byPath.get(path)?.uses ?? []) reached.add(used);
  return index.lines
    .filter((l) => l.kind === 'item' && l.resource !== undefined && !l.variantOf)
    .filter((l) => !reached.has(l.path))
    .map((l) => l.path);
}

/** One validator for the packing list: a recheck after an edit only validates the documents that changed. */
const checkupValidator = createCheckupValidator();

/** Forgets what the validator knows (a test that changes a package in place; the editor never does). */
export const resetCheckup = (): void => {
  checkupValidator.reset();
};

/** The paths the last `attentionOf` validated again (rules, XSD); for the test of the incremental recheck. */
export const lastRecheck = (): { rules: readonly string[]; xsd: readonly string[] } => ({
  rules: checkupValidator.lastValidated,
  xsd: checkupValidator.lastChecked,
});

/**
 * Everything that is not right yet in the package, in plain words with its solutions. The
 * validation layer finds the problems; nothing here decides what is a problem, except what that
 * layer does not report: a foreign element in `file/metadata` that stays but cannot be checked, a
 * part the import could not convert, and an item that no test uses (valid, so only a note).
 */
export function attentionOf(pkg: cp.QtiPackage, index: PackageIndex, qti = false): AttentionList {
  const checkup = checkupValidator.update(index.info);
  const counts = new Map<string, number>();
  const made = new Map<CheckupProblem, Attention>();
  const make = (
    e: CheckupProblem,
    place: string,
    kind: FileKind | undefined,
    at?: Attention['at'],
    params: Readonly<Record<string, string>> = {},
  ): Attention => {
    const base = problemKey(e);
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    const todoKey = `marginView.todo.${e.problem.ruleId}.${e.problem.messageKey.split('.').pop() ?? ''}`;
    const todo = validation.isUnfinished(e.problem);
    const a: Attention = {
      key: `${base}\u0001${String(n)}`,
      severity: todo ? 'note' : e.problem.severity,
      rule: e.problem.ruleId,
      ...(todo ? { todo: true as const } : {}),
      ...(todo ? { blocks: true as const } : {}),
      text:
        todo && todoKey in MARGIN_VIEW_TEXTS
          ? editorT(todoKey)
          : withRuleCode(
              messageText(
                e.problem.messageKey,
                { ...e.problem.params, ...(qti ? {} : otherByTitle(e, index)), ...params },
                qti,
              ),
              e.problem.ruleId,
              qti,
            ),
      place,
      qn: qnOf(e),
      fixes: fixesOf(pkg, index, e, kind),
      path: e.file,
      source: e.problem,
      ...(e.documentPath !== cp.MANIFEST_PATH ? { inXmlOf: e.documentPath } : {}),
      ...(at ? { at } : {}),
    };
    made.set(e, a);
    return a;
  };
  const titleOf = (path: string, title?: string): string =>
    title || index.byPath.get(path)?.title || baseName(path);

  const groups: AttentionGroup[] = [];
  // Many files without a language are one thing to do, not one warning per file.
  const unnamed = [...checkup.questions, ...checkup.files].flatMap((g) =>
    g.problems.some(lacksLanguage) ? [g.problems.find(lacksLanguage) as CheckupProblem] : [],
  );
  const together = unnamed.length > 1;
  const separately = (list: readonly CheckupProblem[]): readonly CheckupProblem[] =>
    together ? list.filter((e) => !lacksLanguage(e)) : list;
  const packageEntries = checkup.package.map((e) => make(e, '', 'manifest'));
  if (together)
    packageEntries.push({
      key: 'AUTH-16\u0001package',
      severity: 'note',
      rule: 'AUTH-16',
      text: withRuleCode(pt('attention.noLanguage', { count: unnamed.length }), 'AUTH-16', qti),
      place: '',
      qn: 'AUTH-16 · @xml:lang',
      fixes: [
        {
          id: 'setLanguages',
          paths: unnamed.map((e) => e.documentPath),
          suggested: suggestedLanguage(pkg),
        },
      ],
      path: null,
    });
  if (packageEntries.length)
    groups.push({
      key: 'package',
      scope: 'package',
      kind: 'attention.kind.package',
      name: '',
      path: null,
      entries: packageEntries,
    });
  for (const t of checkup.tests) {
    const name = titleOf(t.documentPath, t.title);
    const entries: Attention[] = [];
    let root: XmlElement | null | undefined;
    for (const place of t.places)
      for (const e of place.problems) {
        const at = { kind: place.kind, identifier: place.identifier };
        if (qti) {
          entries.push(make(e, `${place.kind} ${place.identifier}`.trim(), 'test', at));
          continue;
        }
        root ??= testRoot(pkg, t.documentPath);
        // In teacher words: an item by its title, a section or part as the outline names it.
        const item =
          root && place.kind === 'item-ref'
            ? itemOfRef(root, t.documentPath, place.identifier, index)
            : undefined;
        const named = e.problem.ruleId === 'TEST-10' && item !== undefined;
        // The test is named by its group, and TEST-10 names its item itself.
        const words =
          named || place.kind === 'test' || !root
            ? ''
            : item !== undefined
              ? editorT('page.problem.place', {
                  element: `${editorT('plain.el.assessment-item')} ${quoted(editorT, item)}`,
                })
              : (placeInTest(root, at) ?? '');
        entries.push(make(e, words, 'test', at, named ? { title: item } : {}));
      }
    groups.push({
      key: `test:${t.documentPath}`,
      scope: 'test',
      kind: t.kind === 'section' ? 'attention.kind.section' : 'attention.kind.test',
      name,
      path: t.documentPath,
      entries,
    });
  }
  for (const q of checkup.questions) {
    const own = separately(q.problems);
    if (own.length === 0) continue;
    groups.push({
      key: `question:${q.documentPath}`,
      scope: 'question',
      kind: 'attention.kind.question',
      name: titleOf(q.documentPath, q.title),
      path: q.documentPath,
      entries: own.map((e) => make(e, '', 'item')),
    });
  }
  for (const f of checkup.files) {
    const own = separately(f.problems);
    if (own.length === 0) continue;
    groups.push({
      key: `file:${f.path}`,
      scope: 'file',
      kind: KIND_OF_FILE[f.kind],
      name:
        f.kind === 'item' || f.kind === 'stimulus' || f.kind === 'test'
          ? titleOf(f.path)
          : baseName(f.path),
      path: f.path,
      entries: own.map((e) => make(e, '', f.kind)),
    });
  }

  // A foreign element in `file/metadata`: kept, never thrown away silently, and it makes the manifest
  // invalid because the schema of that element is not available (ADR 0051, herstellen 4).
  const foreign = cp.findForeignFileMetadata(pkg.manifest.root);
  for (const f of foreign) {
    const a: Attention = {
      key: `FILE-METADATA\u0000${f.resource}\u0000${f.path}\u0000${f.element}`,
      severity: 'error',
      rule: 'FILE-METADATA',
      text: editorT('packageList.attention.foreign', {
        file: baseName(f.path),
        element: f.element,
      }),
      place: '',
      qn: 'imscp:file/imscp:metadata',
      fixes: [{ id: 'removeForeign', resource: f.resource, file: f.path, element: f.element }],
      path: f.path,
    };
    const hit = groups.find((g) => g.key === `file:${f.path}`);
    if (hit) (hit.entries as Attention[]).push(a);
    else
      groups.push({
        key: `file:${f.path}`,
        scope: 'file',
        kind: KIND_OF_FILE[index.byPath.get(f.path)?.kind === 'item' ? 'item' : 'other'],
        name: baseName(f.path),
        path: f.path,
        entries: [a],
      });
  }

  // A part that the QTI 2.x import could not convert stays on the page as a marker until it is taken
  // away (ADR 0063): an error, so the package is not ready for delivery.
  const markers: Attention[] = [];
  for (const line of index.lines) {
    if (line.kind !== 'item') continue;
    const bytes = pkg.files.get(line.path);
    if (!bytes) continue;
    const reasons = importMarkerReasons(cp.bytesToText(bytes));
    const entries = reasons.map((reason, n): Attention => ({
      key: `IMPORT-01\u0000${line.path}\u0000${String(n)}`,
      severity: 'error',
      rule: 'IMPORT-01',
      text: ir('problem', { text: reason }),
      place: '',
      qn: 'import-marker',
      fixes: [{ id: 'openDoc', path: line.path }],
      path: line.path,
    }));
    if (entries.length === 0) continue;
    markers.push(...entries);
    const hit = groups.find((g) => g.path === line.path && g.scope !== 'package');
    if (hit) (hit.entries as Attention[]).push(...entries);
    else
      groups.push({
        key: `question:${line.path}`,
        scope: 'question',
        kind: 'attention.kind.question',
        name: titleOf(line.path),
        path: line.path,
        entries,
      });
  }

  const unused = unusedItems(index).map((path): Attention => ({
    key: `UNUSED-ITEM\u0000${path}`,
    severity: 'note',
    rule: 'UNUSED-ITEM',
    text: editorT('packageList.attention.unusedItem'),
    place: '',
    qn: 'qti-assessment-item-ref',
    fixes: [
      { id: 'addToTest', path },
      { id: 'deleteItem', path },
    ],
    path,
  }));
  for (const entry of unused) {
    const path = entry.path as string;
    const hit = groups.find((g) => g.path === path && g.scope !== 'package');
    if (hit) (hit.entries as Attention[]).push(entry);
    else
      groups.push({
        key: `question:${path}`,
        scope: 'question',
        kind: 'attention.kind.question',
        name: titleOf(path),
        path,
        entries: [entry],
      });
  }

  const ordered = orderCheckup(checkup).flatMap((e) => {
    const a = made.get(e);
    return a ? [a] : [];
  });
  const rank = { error: 0, warning: 1, note: 2 } as const;
  const flat = [
    ...ordered,
    ...groups.flatMap((g) => g.entries).filter((a) => a.fixes.some((f) => f.id === 'setLanguages')),
    ...groups.flatMap((g) => g.entries).filter((a) => a.rule === 'FILE-METADATA'),
    ...markers,
    ...unused,
  ].sort((a, b) => rank[a.severity] - rank[b.severity]);
  // `sort` is stable: the order of the Checkup stays within a severity.
  const count = (s: AttentionSeverity): number => flat.filter((a) => a.severity === s).length;
  const todos = flat.filter((a) => a.todo === true).length;
  return {
    groups,
    flat,
    errors: count('error'),
    warnings: count('warning'),
    notes: count('note'),
    todo: todos,
    blocksExport: checkup.blocksExport || foreign.length > 0 || markers.length > 0,
  };
}

export type { LineKind };
