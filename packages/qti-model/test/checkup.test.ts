import { describe, expect, it } from 'vitest';
import {
  createPackageValidator,
  groupPackageProblems,
  mergeProblems,
  nextAfterFix,
  nextProblem,
  orderCheckup,
  problemKey,
  parseDocument,
  QTI_ASI_NAMESPACE,
  type Checkup,
  type PackageInfo,
  type Problem,
} from '../src';

const NS = QTI_ASI_NAMESPACE;
const CP = 'http://www.imsglobal.org/xsd/imscp_v1p1';
const item = (id: string, body: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Item ${id}" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

const BAD_CHOICE =
  '<qti-choice-interaction response-identifier="NOPE" max-choices="1"><qti-simple-choice identifier="A">A</qti-simple-choice><qti-simple-choice identifier="A">B</qti-simple-choice></qti-choice-interaction>';

function build(): PackageInfo {
  const documents = new Map([
    [
      'items/q1.xml',
      parseDocument(item('q1', BAD_CHOICE + '<img src="../media/missing.png" alt="x"/>')),
    ],
    ['items/q2.xml', parseDocument(item('q2', '<p>no interaction</p>'))],
    [
      'tests/t.xml',
      parseDocument(
        `<qti-assessment-test xmlns="${NS}" identifier="T" title="T"><qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="S1" title="s" visible="true"><qti-assessment-item-ref identifier="q1" href="../items/nope.xml"/><qti-assessment-item-ref identifier="q1" href="../items/q2.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`,
      ),
    ],
  ]);
  const manifest = parseDocument(
    `<manifest xmlns="${CP}" identifier="M"><metadata/><organizations><organization identifier="o"><item identifier="i"/></organization></organizations><resources>
      <resource identifier="R1" type="imsqti_item_xmlv3p0" href="items/q1.xml"><file href="items/q1.xml"/><dependency identifierref="GONE"/></resource>
      <resource identifier="R2" type="imsqti_test_xmlv3p0" href="tests/t.xml"><file href="tests/t.xml"/></resource></resources></manifest>`,
  );
  return {
    entries: ['imsmanifest.xml', 'items/q1.xml', 'items/q2.xml', 'tests/t.xml', 'media/x.png'],
    manifest,
    documents,
  };
}

const keys = (list: readonly { problem: Problem }[]): string[] =>
  list.map((p) => p.problem.messageKey.replace('validation.', ''));
const pkg = build();
const checkup: Checkup = groupPackageProblems({ package: pkg });
const everyEntry = (c: Checkup) => [
  ...c.package,
  ...c.tests.flatMap((t) => t.places.flatMap((p) => p.problems)),
  ...c.questions.flatMap((q) => q.problems),
  ...c.files.flatMap((f) => f.problems),
];
const everyProblem = (c: Checkup): string[] =>
  everyEntry(c).map(
    (e) =>
      `${e.documentPath}|${e.problem.messageKey}|${e.problem.path}|${JSON.stringify(e.problem.params)}`,
  );

describe('groupPackageProblems (ADR 0052, decision 6)', () => {
  it('[PKG-01] "The package": organizations in the manifest, not per file', () => {
    expect(keys(checkup.package)).toEqual(['PKG-01.organizations-not-empty']);
  });

  it('[TEST-04, TEST-07, TEST-10] test rules per place of the outline, with the section as group', () => {
    expect(checkup.tests).toHaveLength(1);
    const t = checkup.tests[0];
    expect(t).toMatchObject({ documentPath: 'tests/t.xml', kind: 'test', identifier: 'T' });
    expect(
      t?.places.map((p) => [p.kind, p.identifier, p.section, p.part, keys(p.problems)]),
    ).toEqual([
      ['item-ref', 'q1', 'S1', 'P1', ['TEST-07.file-missing']],
      // The second ref points at item q2, so its identifier q1 differs from the item's (TEST-10).
      ['item-ref', 'q1', 'S1', 'P1', ['TEST-04.duplicate', 'TEST-10.ref-identifier-differs']],
    ]);
    expect(t?.places[0]?.path).toBe(
      '/qti-assessment-test[1]/qti-test-part[1]/qti-assessment-section[1]/qti-assessment-item-ref[1]',
    );
  });

  it('item rules (BIND, ID, XSD, authoring) per question; package rules never land there', () => {
    expect(checkup.questions.map((q) => q.documentPath)).toEqual(['items/q1.xml', 'items/q2.xml']);
    const q1 = checkup.questions[0];
    expect(keys(q1?.problems ?? [])).toEqual(
      expect.arrayContaining(['BIND-01.undeclared', 'ID-01.duplicate', 'XSD.unexpected-child']),
    );
    expect(q1?.identifier).toBe('q1');
    expect(q1?.title).toBe('Item q1');
    expect(
      keys(checkup.questions.flatMap((q) => q.problems)).some((k) => k.startsWith('PKG-')),
    ).toBe(false);
    // errors first
    const sev = (q1?.problems ?? []).map((p) => p.problem.severity);
    expect(sev).toEqual(
      [...sev].sort(
        (a, b) => ['error', 'warning', 'note'].indexOf(a) - ['error', 'warning', 'note'].indexOf(b),
      ),
    );
  });

  it('[PKG-01, PKG-03] package rules per file; a resource problem goes to the file of the resource', () => {
    const byPath = new Map(checkup.files.map((f) => [f.path, f]));
    expect(keys(byPath.get('media/x.png')?.problems ?? [])).toEqual([
      'PKG-01.file-not-in-resource',
    ]);
    expect(byPath.get('items/q1.xml')).toMatchObject({ kind: 'item', resource: 'R1' });
    expect(keys(byPath.get('items/q1.xml')?.problems ?? [])).toEqual(
      expect.arrayContaining(['PKG-01.referenced-file-missing', 'PKG-03.unknown-dependency']),
    );
    expect(byPath.get('tests/t.xml')?.kind).toBe('test');
  });

  it('one problem sits in exactly one group (nothing counts twice)', () => {
    const all = everyEntry(checkup);
    expect(new Set(all.map((e) => e.problem)).size).toBe(all.length);
    expect(all.length).toBe(checkup.totals.error + checkup.totals.warning + checkup.totals.note);
  });

  it('counts per kind: places and distinct questions, errors first', () => {
    const k = (key: string) => checkup.kinds.find((x) => x.messageKey === `validation.${key}`);
    expect(k('BIND-04.unused')).toMatchObject({ severity: 'warning', places: 2, questions: 2 });
    expect(k('BIND-01.undeclared')).toMatchObject({ places: 1, questions: 1 });
    expect(k('PKG-01.file-not-in-resource')).toMatchObject({ places: 2, files: 2 });
    const sev = checkup.kinds.map((x) => x.severity);
    expect(sev).toEqual(
      [...sev].sort(
        (a, b) => ['error', 'warning', 'note'].indexOf(a) - ['error', 'warning', 'note'].indexOf(b),
      ),
    );
    expect(checkup.questions[0]?.counts.error).toBeGreaterThan(0);
  });

  it('[ADR 0013] errors block Export and Check package, never Save; warnings alone block nothing', () => {
    expect(checkup.blocksExport).toBe(true);
    expect(checkup.blocksSave).toBe(false);
    const clean = groupPackageProblems({
      package: { entries: [], documents: new Map() },
      results: new Map(),
      xsd: new Map(),
    });
    expect(clean).toMatchObject({
      blocksExport: false,
      blocksSave: false,
      totals: { error: 0, warning: 0, note: 0 },
    });
    expect(clean.package).toEqual([]);
  });

  it('one cause, one report: the list is the merged one (mergeProblems), and given results are used as they are', () => {
    const results = createPackageValidator().update(pkg);
    const again = groupPackageProblems({ package: pkg, results });
    expect(everyProblem(again)).toEqual(everyProblem(checkup));
    const q1 = pkg.documents?.get('items/q1.xml');
    expect(q1).toBeDefined();
    const merged = mergeProblems(results.get('items/q1.xml') ?? [], []);
    expect(checkup.questions[0]?.problems.length).toBeGreaterThanOrEqual(merged.length);
  });

  it('[PKG-05] a safe-import problem belongs to the package, wherever it was found', () => {
    const p = build();
    const documents = new Map(p.documents);
    documents.set(
      'items/q2.xml',
      parseDocument(`<!DOCTYPE qti-assessment-item [<!ENTITY x "y">]>` + item('q2', '<p>x</p>')),
    );
    const c = groupPackageProblems({ package: { ...p, documents } });
    expect(keys(c.package)).toEqual(expect.arrayContaining(['PKG-05.doctype']));
    expect(c.package.find((e) => e.problem.ruleId === 'PKG-05')?.file).toBeNull();
  });

  it('[PKG-06] a language gap on the manifest LOM goes to the package, one on a resource LOM to the file of that resource', () => {
    const LOM = 'http://ltsc.ieee.org/xsd/LOM';
    const manifest = parseDocument(
      `<manifest xmlns="${CP}" xmlns:lom="${LOM}" identifier="M">
        <metadata><lom:lom><lom:general><lom:language>nl</lom:language></lom:general></lom:lom></metadata>
        <organizations/>
        <resources>
          <resource identifier="R1" type="imsqti_item_xmlv3p0" href="items/a.xml"><metadata><lom:lom><lom:general/></lom:lom></metadata><file href="items/a.xml"/></resource>
          <resource identifier="R2" type="imsqti_item_xmlv3p0" href="items/b.xml"><file href="items/b.xml"/></resource>
        </resources></manifest>`,
    );
    const page = (id: string, lang: string): string =>
      item(id, '<p>x</p>').replace('xml:lang="en"', `xml:lang="${lang}"`);
    const documents = new Map([
      ['items/a.xml', parseDocument(page('a', 'nl'))],
      ['items/b.xml', parseDocument(page('b', 'en'))],
    ]);
    const c = groupPackageProblems({
      package: { entries: ['imsmanifest.xml', 'items/a.xml', 'items/b.xml'], manifest, documents },
    });
    const pkg06 = (list: readonly { problem: Problem }[]): string[] =>
      list.filter((e) => e.problem.ruleId === 'PKG-06').map((e) => e.problem.messageKey);
    expect(pkg06(c.package)).toEqual(['validation.PKG-06.lom-language-incomplete']);
    expect(c.package.find((e) => e.problem.ruleId === 'PKG-06')?.problem.params['languages']).toBe(
      'en',
    );
    const file = c.files.find((f) => f.path === 'items/a.xml');
    expect(file?.resource).toBe('R1');
    expect(pkg06(file?.problems ?? [])).toEqual(['validation.PKG-06.lom-language-missing']);
    // nowhere else: not on the other resource, not in the questions
    expect(
      pkg06(c.files.filter((f) => f.path !== 'items/a.xml').flatMap((f) => f.problems)),
    ).toEqual([]);
    expect(pkg06(c.questions.flatMap((q) => q.problems))).toEqual([]);
    const all = [...c.package, ...c.files.flatMap((f) => f.problems)].filter(
      (e) => e.problem.ruleId === 'PKG-06',
    );
    expect(all).toHaveLength(2);
  });
});

describe('F8 order over the Checkup (ADR 0052, decision 3)', () => {
  const list = orderCheckup(checkup);
  it('lists every problem once: errors, then warnings, then notes', () => {
    const total = checkup.totals.error + checkup.totals.warning + checkup.totals.note;
    expect(list).toHaveLength(total);
    const rank = { error: 0, warning: 1, note: 2 } as const;
    const ranks = list.map((e) => rank[e.problem.severity]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(list[0]?.problem.severity).toBe('error');
    // within the errors: the package first, then the tests
    expect(list[0]?.problem.ruleId).toBe('PKG-01');
    expect(list.findIndex((e) => e.problem.ruleId === 'TEST-07')).toBeLessThan(
      list.findIndex((e) => e.problem.ruleId === 'BIND-01'),
    );
  });

  it('nextProblem walks on, goes round, and goes back', () => {
    expect(nextProblem(list, null)).toBe(list[0]);
    expect(nextProblem(list, null, -1)).toBe(list[list.length - 1]);
    expect(nextProblem(list, list[0] as never)).toBe(list[1]);
    expect(nextProblem(list, list[list.length - 1] as never)).toBe(list[0]);
    expect(nextProblem(list, list[0] as never, -1)).toBe(list[list.length - 1]);
    expect(nextProblem([], null)).toBeUndefined();
    // a problem of an older run is found by its key
    const again = orderCheckup(groupPackageProblems({ package: build() }));
    expect(nextProblem(list, again[2] as never)).toBe(list[3]);
  });

  it('problemKey is the same for the same problem in a new run', () => {
    const again = orderCheckup(groupPackageProblems({ package: build() }));
    expect(again.map(problemKey)).toEqual(list.map(problemKey));
  });

  it('after a fix F8 goes to the next report, not to the first', () => {
    const fixed = list[3];
    const rest = {
      ...checkup,
      package: checkup.package.filter((e) => e !== fixed),
      tests: checkup.tests.map((t) => ({
        ...t,
        places: t.places.map((p) => ({ ...p, problems: p.problems.filter((e) => e !== fixed) })),
      })),
      questions: checkup.questions.map((q) => ({
        ...q,
        problems: q.problems.filter((e) => e !== fixed),
      })),
      files: checkup.files.map((f) => ({ ...f, problems: f.problems.filter((e) => e !== fixed) })),
    };
    expect(orderCheckup(rest)).toHaveLength(list.length - 1);
    expect(nextAfterFix(checkup, rest, fixed as never)).toBe(list[4]);
  });

  it('after a fix of the last report F8 goes to the first; a fix that leaves the problem goes on to the next', () => {
    const last = list[list.length - 1] as never;
    const without = { ...checkup, files: [], questions: [], tests: [], package: [] };
    expect(nextAfterFix(checkup, without, last)).toBeUndefined();
    const dropLast = {
      ...checkup,
      files: checkup.files.map((f) => ({ ...f, problems: f.problems.filter((e) => e !== last) })),
      questions: checkup.questions.map((q) => ({
        ...q,
        problems: q.problems.filter((e) => e !== last),
      })),
      tests: checkup.tests.map((t) => ({
        ...t,
        places: t.places.map((p) => ({ ...p, problems: p.problems.filter((e) => e !== last) })),
      })),
      package: checkup.package.filter((e) => e !== last),
    };
    expect(nextAfterFix(checkup, dropLast, last)).toBe(orderCheckup(dropLast)[0]);
    // the problem stays: next one, not itself
    expect(nextAfterFix(checkup, checkup, list[1] as never)).toBe(list[2]);
  });
});
