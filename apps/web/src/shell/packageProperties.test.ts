// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/restrict-template-expressions -- numbers in generated test XML */
import { initialDoc, testOutline, writeItem } from '@qti3-editor/editor';
import { createPackageData, unzipPackage, zipPackage } from '@qti3-editor/platform';
import {
  cp,
  createItemRef,
  createSection,
  createTest,
  createTestPart,
  addItemRef,
  addSection,
  addTestPart,
  parseItem,
  parseTest,
  serializeItem,
  serializeTest,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { canonicalXml } from '../../../../packages/conformance/src/canonical';
import { validateXsd } from '../../../../packages/qti-model/test/helpers/validate';
import { replaceInPackage } from './find/package';
import { packageEditOf } from './package/applyEdit';
import { moveFile, removeWithReferences } from './package/fixes';
import { indexPackage } from './package/lines';
import { pasteIntoPackage } from './package/listClipboard';
import { copiedClip, copyQuestions, pasteQuestions } from './package/paste';
import { packageChangeKey, usePackageStore } from './package/state';
import { createTestRuntime } from './testing';

// Property test of the package (06-teststrategie layer 2, info§4.1, CP 3.0.1): random sequences of package edits through
// the controller on the in-memory platform: add a question, make a shared text and link it, make a test with sections and
// question references, move, remove, rename, copy and paste between two packages, Replace all over the package, change the
// scoring of a question, save, undo and redo. After every sequence: manifest and documents XSD-valid, no reference to a
// file that is not there, undoing to the start gives the starting package, redoing gives the end again, and saving
// twice gives the same bytes. The starting package has `xml:base` on its resources.
// A fixed list of seeds in CI; QTI_PKG_RUNS=<n> QTI_PKG_SEED=<first seed> make a longer run.

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
const WORDS = ['Capital', 'France', 'Pick', 'one', 'figure'];

const itemXml = (id: string, title: string, picture: boolean): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item ${NS} identifier="${id}" title="${title}" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration><qti-item-body><p>Capital of France? ${picture ? '<img src="../media/pic.png" alt="figure"/>' : ''}</p><p>Second block</p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Pick one</qti-prompt><qti-simple-choice identifier="A">Paris</qti-simple-choice><qti-simple-choice identifier="B">Rome</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>`;

/**
 * The starting package, written by hand so that `xml:base` is in it: the resources have `xml:base="content/"`, so every
 * href is relative to that folder.
 */
function startPackage(name: string, withBase: boolean, version = '3.0.1'): Uint8Array {
  const base = withBase ? 'content/' : '';
  const files: Array<[string, Uint8Array]> = [
    [`${base}items/q1.xml`, cp.textToBytes(itemXml(`${name}1`, 'One', true))],
    [`${base}items/q2.xml`, cp.textToBytes(itemXml(`${name}2`, 'Two', false))],
    [`${base}media/pic.png`, PNG],
  ];
  const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest xmlns="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="MANIFEST-${name}" xsi:schemaLocation="http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0p1_imscpv1p2_v1p0.xsd"><metadata><schema>QTI Package</schema><schemaversion>${version}</schemaversion></metadata><organizations/><resources${withBase ? ' xml:base="content/"' : ''}><resource identifier="RES-${name}1" type="imsqti_item_xmlv3p0" href="items/q1.xml"><file href="items/q1.xml"/><file href="media/pic.png"/></resource><resource identifier="RES-${name}2" type="imsqti_item_xmlv3p0" href="items/q2.xml"><file href="items/q2.xml"/></resource></resources></manifest>`;
  return zipPackage(
    createPackageData(
      [[cp.MANIFEST_PATH, cp.textToBytes(manifest)], ...files].map(([path, bytes]) => ({
        path: path as string,
        bytes: bytes as Uint8Array,
      })),
    ),
  );
}

type Op =
  | { k: 'addItem'; n: number; picture: boolean }
  | { k: 'sharedText'; pick: number; n: number }
  | { k: 'test'; n: number; sections: number; refs: number; pick: number }
  | { k: 'section'; pick: number; n: number }
  | { k: 'itemRef'; pick: number; item: number; n: number }
  | { k: 'move'; pick: number; folder: number }
  | { k: 'remove'; pick: number }
  | { k: 'rename'; pick: number; n: number }
  | { k: 'copy'; picks: number[]; toOther: boolean; suffix: number }
  | { k: 'pasteInTest'; picks: number[]; fromOther: boolean; test: number }
  | { k: 'replace'; word: number; to: number }
  | { k: 'scoring'; pick: number; value: number }
  | { k: 'save' }
  | { k: 'undo' }
  | { k: 'redo' };

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(seed: number): Op[] {
  const r = rng(seed);
  const n = 5 + Math.floor(r() * 26);
  const ops: Op[] = [];
  for (let i = 0; i < n; i += 1) {
    const roll = r();
    const num = Math.floor(r() * 1000);
    if (roll < 0.12) ops.push({ k: 'addItem', n: num, picture: r() < 0.4 });
    else if (roll < 0.22) ops.push({ k: 'sharedText', pick: r(), n: num });
    else if (roll < 0.3)
      ops.push({
        k: 'test',
        n: num,
        sections: 1 + Math.floor(r() * 3),
        refs: Math.floor(r() * 4),
        pick: r(),
      });
    else if (roll < 0.37) ops.push({ k: 'section', pick: r(), n: num });
    else if (roll < 0.46) ops.push({ k: 'itemRef', pick: r(), item: r(), n: num });
    else if (roll < 0.55)
      ops.push({ k: 'move', pick: r(), folder: Math.floor(r() * FOLDERS.length) });
    else if (roll < 0.62) ops.push({ k: 'remove', pick: r() });
    else if (roll < 0.7) ops.push({ k: 'rename', pick: r(), n: num });
    else if (roll < 0.76)
      ops.push({ k: 'copy', picks: [r(), r()], toOther: r() < 0.6, suffix: num });
    else if (roll < 0.81)
      ops.push({ k: 'replace', word: Math.floor(r() * WORDS.length), to: Math.floor(r() * 3) });
    else if (roll < 0.87) ops.push({ k: 'scoring', pick: r(), value: r() });
    else if (roll < 0.91) ops.push({ k: 'save' });
    else if (roll < 0.97) ops.push({ k: 'undo' });
    else ops.push({ k: 'redo' });
  }
  return ops;
}

const FOLDERS = ['items', 'items/sub', 'archive', ''];
const TO = ['Paris', 'a & b <c>', ''];

interface World {
  runtime: ReturnType<typeof createTestRuntime>['runtime'];
  disk: Map<string, Uint8Array>;
  path: string;
}

function otherPackage(): cp.QtiPackage {
  const opened = cp.openPackageData(unzipPackage(startPackage('b', false))).opened?.package;
  if (!opened) throw new Error('the other package does not open');
  return opened;
}

async function open(name: string, withBase: boolean, version = '3.0.1'): Promise<World> {
  const { runtime, controller } = createTestRuntime();
  const path = `/Documents/${name}.zip`;
  controller.disk.set(path, startPackage(name, withBase, version));
  controller.nextPick(path);
  await runtime.controller.openPackage('file');
  runtime.controller.openPackageList();
  return { runtime, disk: controller.disk, path };
}

const edit = (w: World) => packageEditOf(w.runtime.controller, w.runtime.store.getState().docs);
const pkgOf = (w: World): cp.QtiPackage | null => {
  const data = w.runtime.controller.packageData();
  return data ? (cp.openPackageData(data).opened?.package ?? null) : null;
};
/**
 * The files of the open package as the controller has them now. The manifest is compared canonically: the first edit
 * writes it in the form of the model (attribute order), which is the same manifest.
 */
const filesOf = async (w: World): Promise<Map<string, string>> => {
  const data = w.runtime.controller.packageData();
  const out = new Map<string, string>();
  for (const f of data?.files ?? [])
    out.set(
      f.path,
      f.path === cp.MANIFEST_PATH
        ? await canonicalXml(cp.bytesToText(f.bytes), { ignoreInterElementWhitespace: true })
        : hex(f.bytes),
    );
  return out;
};
const hex = (b: Uint8Array): string =>
  b.length > 64 ? `${b.length}:${[...b.slice(0, 32)].join(',')}` : cp.bytesToText(b);
const differ = (a: Map<string, string>, b: Map<string, string>): string =>
  [...new Set([...a.keys(), ...b.keys()])]
    .filter((k) => a.get(k) !== b.get(k))
    .map((k) => `${k} (${a.has(k) ? (b.has(k) ? 'changed' : 'gone') : 'new'})`)
    .join(', ');
const same = (a: Map<string, string>, b: Map<string, string>): boolean =>
  a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

const questions = (pkg: cp.QtiPackage): string[] => {
  const index = indexPackage(pkg);
  return [...index.byPath.values()]
    .filter((l) => l.kind === 'item')
    .map((l) => l.path)
    .sort();
};
const kindsOf = (pkg: cp.QtiPackage, kind: string): string[] =>
  [...indexPackage(pkg).byPath.values()]
    .filter((l) => l.kind === kind)
    .map((l) => l.path)
    .sort();
const at = <T>(list: readonly T[], f: number): T | undefined => list[Math.floor(f * list.length)];

/**
 * The other package: a package of the model next to the open one. (Two controllers would share the one history of the
 * packing list, as there is one package open in the app, so the other package takes part as the place a copy comes
 * from or goes to.)
 */
interface Other {
  pkg: cp.QtiPackage;
}

async function apply(worlds: { a: World; b: Other }, op: Op): Promise<void> {
  const w = worlds.a;
  const pkg = pkgOf(w);
  if (!pkg) throw new Error('no package');
  const run = edit(w);
  const key = packageChangeKey(op.k);
  switch (op.k) {
    case 'addItem':
      run((p) => {
        cp.addItem(
          p,
          parseItem(itemXml(`n${op.n}`, `New ${op.n}`, op.picture && p.files.has('media/pic.png'))),
          { path: `items/new${op.n}.xml` },
        );
      }, key);
      return;
    case 'sharedText': {
      const item = at(questions(pkg), op.pick);
      if (!item) return;
      run((p) => {
        cp.makeSharedText(p, item, {
          blocks: [0],
          path: `stimuli/text${op.n}.xml`,
          title: `Text ${op.n}`,
          placement: true,
        } as never);
      }, key);
      return;
    }
    case 'test': {
      run((p) => {
        let test = createTest({ identifier: `t${op.n}`, title: `Test ${op.n}` });
        test = {
          ...test,
          root: addTestPart(
            test.root,
            createTestPart({
              identifier: 'part1',
              navigationMode: 'linear',
              submissionMode: 'individual',
            } as never),
          ),
        };
        const items = questions(p);
        for (let s = 0; s < op.sections; s += 1) {
          test = {
            ...test,
            root: addSection(
              test.root,
              'part1',
              createSection({ identifier: `s${s}`, title: `Section ${s}` }),
            ),
          };
          for (let r = 0; r < op.refs; r += 1) {
            const target = items[(Math.floor(op.pick * 7) + r + s) % Math.max(items.length, 1)];
            if (!target) continue;
            test = {
              ...test,
              root: addItemRef(
                test.root,
                `s${s}`,
                createItemRef({
                  identifier: `r${s}${r}`,
                  href: relativeFrom(`tests/test${op.n}.xml`, target),
                }),
              ),
            };
          }
        }
        cp.addTest(p, serializeTest(test), {
          path: `tests/test${op.n}.xml`,
          identifier: `t${op.n}`,
        });
      }, key);
      return;
    }
    case 'section':
    case 'itemRef': {
      const testPath = at(kindsOf(pkg, 'test'), op.pick);
      if (!testPath) return;
      run((p) => {
        const doc = parseTest(cp.bytesToText(p.files.get(testPath) ?? new Uint8Array()));
        let root = doc.root;
        if (op.k === 'section') {
          root = addSection(
            root,
            'part1',
            createSection({ identifier: `x${op.n}`, title: `Extra ${op.n}` }),
          );
        } else {
          const items = questions(p);
          const target = at(items, op.item);
          const section = /<qti-assessment-section[^>]*identifier="([^"]+)"/.exec(
            serializeTest(doc),
          )?.[1];
          if (!target || !section) return;
          root = addItemRef(
            root,
            section,
            createItemRef({ identifier: `y${op.n}`, href: relativeFrom(testPath, target) }),
          );
        }
        p.files.set(testPath, cp.textToBytes(serializeTest({ ...doc, root })));
      }, key);
      return;
    }
    case 'move': {
      const path = at([...pkg.files.keys()].filter((f) => f !== cp.MANIFEST_PATH).sort(), op.pick);
      if (!path) return;
      run((p) => {
        moveFile(p, path, FOLDERS[op.folder] ?? '');
      }, key);
      return;
    }
    case 'remove': {
      const path = at([...pkg.files.keys()].filter((f) => f !== cp.MANIFEST_PATH).sort(), op.pick);
      if (!path) return;
      run((p) => {
        removeWithReferences(p, indexPackage(p), path);
      }, key);
      return;
    }
    case 'rename': {
      const path = at(questions(pkg), op.pick);
      if (!path) return;
      const name = `renamed${op.n}.xml`;
      if (cp.checkFileName(pkg, path, name).messages.some((m) => m.severity === 'error')) return;
      run((p) => {
        cp.renameFileChecked(p, path, name);
      }, key);
      return;
    }
    case 'copy': {
      const from = op.toOther ? pkg : worlds.b.pkg;
      const paths = op.picks
        .map((f) => at(questions(from), f))
        .filter((x): x is string => x !== undefined);
      if (paths.length === 0 || copyQuestions(from, indexPackage(from), paths) === 0) return;
      const clip = copiedClip();
      if (!clip) return;
      if (op.toOther) pasteQuestions(worlds.b.pkg, clip, `copy${op.suffix}`);
      else
        run((p) => {
          pasteQuestions(p, clip, `copy${op.suffix}`);
        }, key);
      return;
    }
    case 'pasteInTest': {
      // Edit > Paste in a test (TestView.pasteQuestions): the copied questions are written into the package, a question that
      // is there already and unchanged is used as it is (`reuse`), and they become item refs at the end of a section of the
      // test. The page does the second part in the test tab; here it is a second step of the package.
      const testPath = at(kindsOf(pkg, 'test'), op.test);
      const from = op.fromOther ? worlds.b.pkg : pkg;
      const paths = op.picks
        .map((f) => at(questions(from), f))
        .filter((x): x is string => x !== undefined);
      if (!testPath || paths.length === 0 || copyQuestions(from, indexPackage(from), paths) === 0)
        return;
      const out = pasteIntoPackage(w.runtime.controller, w.runtime.store.getState().docs, true);
      if (!out) return;
      run((p) => {
        const doc = testOutline.readTestDocument(
          cp.bytesToText(p.files.get(testPath) ?? new Uint8Array()),
        );
        const items = out.made.map((path) => ({
          identifier:
            /<qti-assessment-item\b[^>]*\sidentifier\s*=\s*"([^"]*)"/.exec(
              cp.bytesToText(p.files.get(path) ?? new Uint8Array()),
            )?.[1] ?? path.replace(/^.*\/|\.xml$/g, ''),
          href: testOutline.relativeHref(testPath, path),
        }));
        const done = testOutline.addItems(doc, [], items);
        if (done.changed)
          p.files.set(testPath, cp.textToBytes(testOutline.writeTestDocument(done.doc)));
      }, key);
      return;
    }
    case 'replace':
      run((p) => {
        replaceInPackage(
          p,
          new Set(p.files.keys()),
          WORDS[op.word] as string,
          TO[op.to] as string,
          {},
        );
      }, key);
      return;
    case 'scoring': {
      // Scoring of a question: the correct answer changes in the declaration, then the item is written again as the page
      // writes it (the scoring is synchronised: `syncScoring` in `writeItem`).
      const path = at(questions(pkg), op.pick);
      if (!path) return;
      run((p) => {
        const item = parseItem(cp.bytesToText(p.files.get(path) ?? new Uint8Array()));
        const text = serializeItem(item);
        const next = text.replace(
          /<qti-correct-response><qti-value>[^<]*<\/qti-value>/,
          `<qti-correct-response><qti-value>${op.value < 0.5 ? 'A' : 'B'}</qti-value>`,
        );
        const changed = parseItem(next);
        p.files.set(path, cp.textToBytes(serializeItem(writeItem(changed, initialDoc(changed)))));
      }, key);
      return;
    }
    case 'save':
      await w.runtime.controller.save();
      return;
    case 'undo':
    case 'redo':
      w.runtime.controller.undoRedo(op.k);
      return;
  }
}

/** The path of `target` as a reference from the document at `from` (both package paths). */
function relativeFrom(from: string, target: string): string {
  const a = from.split('/').slice(0, -1);
  const b = target.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i += 1;
  return [...Array.from({ length: a.length - i }, () => '..'), ...b.slice(i)].join('/');
}

const undoDepth = (): number => usePackageStore.getState().list.undo.length;
const redoDepth = (): number => usePackageStore.getState().list.redo.length;

interface Result {
  broken?: string;
  /** The saved zips: [a, b]. */
  saved?: Array<Map<string, Uint8Array>>;
}

async function run(ops: readonly Op[]): Promise<Result> {
  const worlds = { a: await open('a', true), b: { pkg: otherPackage() } };
  const startA = await filesOf(worlds.a);
  let i = 0;
  try {
    for (; i < ops.length; i += 1) await apply(worlds, ops[i] as Op);
  } catch (e) {
    return { broken: `op ${i} (${JSON.stringify(ops[i])}) threw: ${String(e)}` };
  }
  while (redoDepth() > 0) worlds.a.runtime.controller.undoRedo('redo');
  const endA = await filesOf(worlds.a);
  await worlds.a.runtime.controller.save();
  const saved: Array<Map<string, Uint8Array>> = [];
  const savedA = worlds.a.disk.get(worlds.a.path);
  if (!savedA) return { broken: 'the package was not saved' };
  saved.push(new Map(unzipPackage(savedA).files.map((f) => [f.path, f.bytes])));
  cp.finalizePackage(worlds.b.pkg, { prune: false });
  saved.push(
    new Map(cp.toPackageData(worlds.b.pkg).data.files.map((f) => [f.path, f.bytes] as const)),
  );
  // saved twice: the same bytes
  await worlds.a.runtime.controller.save();
  const again = worlds.a.disk.get(worlds.a.path);
  const first = saved[0];
  const second = again
    ? new Map(unzipPackage(again).files.map((f) => [f.path, f.bytes]))
    : undefined;
  if (
    !second ||
    !first ||
    !same(
      new Map([...first].map(([k, v]) => [k, hex(v)])),
      new Map([...second].map(([k, v]) => [k, hex(v)])),
    )
  )
    return { broken: 'saving twice gives other bytes', saved };
  // undo to the start
  const guard = 200;
  for (let n = 0; n < guard && undoDepth() > 0; n += 1)
    worlds.a.runtime.controller.undoRedo('undo');
  if (!same(await filesOf(worlds.a), startA))
    return {
      broken: `undo of everything does not give the starting package: ${differ(await filesOf(worlds.a), startA)}`,
      saved,
    };
  for (let n = 0; n < guard && redoDepth() > 0; n += 1)
    worlds.a.runtime.controller.undoRedo('redo');
  if (!same(await filesOf(worlds.a), endA))
    return {
      broken: `redo to the end does not give the end of the sequence again: ${differ(await filesOf(worlds.a), endA)}`,
      saved,
    };
  return { saved };
}

const QTI_SHRINK = process.env['QTI_PKG_SHRINK'] !== '0';
const RUNS = Number(process.env['QTI_PKG_RUNS'] ?? 12);
const FIRST = Number(process.env['QTI_PKG_SEED'] ?? 1);

/** The documents of a saved package, for the XSD validation (done in batches for all sequences together: the schema is parsed once per batch). */
function xmlOf(saved: Map<string, Uint8Array>): { manifest: string; docs: Record<string, string> } {
  const docs: Record<string, string> = {};
  let manifest = '';
  for (const [path, bytes] of saved) {
    if (path === cp.MANIFEST_PATH) manifest = cp.bytesToText(bytes);
    else if (path.endsWith('.xml')) docs[path] = cp.bytesToText(bytes);
  }
  return { manifest, docs };
}

/** No reference to a missing file, and the package opens. (The XSD validation is `validateAll`.) */
function referenceProblems(saved: Map<string, Uint8Array>): string[] {
  const out: string[] = [];
  const opened = cp.openPackageData(
    createPackageData([...saved].map(([path, bytes]) => ({ path, bytes }))),
  );
  const pkg = opened.opened?.package;
  if (!pkg) return ['the saved package does not open'];
  for (const msg of cp.checkPackage(pkg))
    if (msg.code === 'cp.file-missing' || msg.severity === 'error')
      out.push(`${msg.code} ${JSON.stringify(msg.params ?? {})}`);
  const index = indexPackage(pkg);
  for (const line of index.byPath.values())
    for (const used of line.uses)
      if (!pkg.files.has(used))
        out.push(`${line.path} points at ${used}, which is not in the package`);
  return out;
}

/** Validates documents in batches (xmllint takes a few hundred at a time); returns the first error per key that fails. */
async function validateAll(
  all: Record<string, string>,
  schema: 'cp-3.0.1' | 'asi-3.0.1',
): Promise<Map<string, string>> {
  const failed = new Map<string, string>();
  const keys = Object.keys(all);
  for (let i = 0; i < keys.length; i += 150) {
    const batch = Object.fromEntries(keys.slice(i, i + 150).map((k) => [k, all[k] as string]));
    for (const [k, r] of Object.entries(await validateXsd(batch, schema)))
      if (!r.valid) failed.set(k, r.errors[0] ?? '');
  }
  return failed;
}

/** Removes operations one at a time while the same kind of break remains (at most `budget` runs): the smallest sequence found. */
async function shrink(ops: readonly Op[], kind: string, budget = 60): Promise<Op[]> {
  let cur = [...ops];
  let left = budget;
  for (let again = true; again && left > 0;) {
    again = false;
    for (let i = 0; i < cur.length && left > 0; i += 1) {
      const without = [...cur.slice(0, i), ...cur.slice(i + 1)];
      left -= 1;
      if (without.length > 0 && (await run(without)).broken?.startsWith(kind)) {
        cur = without;
        again = true;
        break;
      }
    }
  }
  return cur;
}

describe('the package keeps valid and undoable (random sequences through the controller)', () => {
  it(
    `[info§4.1] ${RUNS} sequences from seed ${FIRST}: XSD-valid package, no missing files, undo to the start, redo to the end, same bytes twice`,
    async () => {
      const problems: string[] = [];
      const stats = { runs: 0, tests: 0, stimuli: 0, stimuliLinked: 0, renamed: 0 };
      const manifests: Record<string, string> = {};
      const docs: Record<string, string> = {};
      const origin = new Map<string, { seed: number; ops: Op[] }>();
      for (let seed = FIRST; seed < FIRST + RUNS; seed += 1) {
        const ops = generate(seed);
        const result = await run(ops);
        if (result.broken) {
          const kind = result.broken.split(':')[0] as string;
          const small = QTI_SHRINK ? await shrink(ops, kind) : ops;
          const last = (await run(small)).broken ?? result.broken;
          problems.push(`seed ${seed}: ${last}\n  ${JSON.stringify(small)}`);
          continue;
        }
        const paths = [...(result.saved?.[0]?.keys() ?? [])].join(' ');
        stats.runs += 1;
        if (/tests\/|test\d+\.xml/.test(paths)) stats.tests += 1;
        if (/stimuli\//.test(paths)) stats.stimuli += 1;
        if (/renamed\d+/.test(paths)) stats.renamed += 1;
        for (const [which, saved] of (result.saved ?? []).entries()) {
          const found = referenceProblems(saved);
          if (found.length > 0)
            problems.push(
              `seed ${seed}: ${found.slice(0, 3).join(' | ')}\n  ${JSON.stringify(ops)}`,
            );
          const x = xmlOf(saved);
          const key = `${seed}/${which}`;
          manifests[key] = x.manifest;
          for (const [path, xml] of Object.entries(x.docs)) docs[`${key}/${path}`] = xml;
          origin.set(key, { seed, ops });
        }
      }
      const bad = [
        ...(await validateAll(manifests, 'cp-3.0.1')),
        ...(await validateAll(docs, 'asi-3.0.1')),
      ];
      for (const [key, error] of bad) {
        const seed = Number(key.split('/')[0]);
        problems.push(
          `seed ${seed}: ${key}: ${error}\n  ${JSON.stringify(origin.get(key.split('/').slice(0, 2).join('/'))?.ops)}`,
        );
      }
      process.stderr.write(`package sequences: ${JSON.stringify(stats)}\n`);
      expect(problems.join('\n')).toBe('');
    },
    Math.max(300_000, RUNS * 40_000),
  );
});
