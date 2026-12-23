import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import {
  cp,
  parseDocument,
  validateDocuments,
  validatePackage,
  type PackageInfo,
} from '@qti3-editor/qti-model';
import type { XmlDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { convertedFindings, qti2CorpusAvailable } from './qti2-corpus';
import {
  EXAMPLES_DIR,
  REPO_ROOT,
  listExamples,
  readExample,
  skipWithoutSpec,
  type Example,
} from '../index';

/**
 * The validation layer (docs/validatieregels.md) over the official examples. The examples are
 * supposed to be good QTI, so a finding is either a rule that is wrong or an example that
 * breaks the spec. Both need a decision, so the current findings are pinned in
 * `validation-baseline.json` per rule and example: a NEW finding fails the test (regression or
 * new rule), a baseline entry that no longer occurs fails it too (stale). The file is reviewed
 * by the spec-analist; `status` says whether that happened.
 *
 * Refresh after a deliberate change: `UPDATE_VALIDATION_BASELINE=1 pnpm --filter
 * @qti3-editor/conformance test -- src/validation/corpus.test.ts`, then review the diff.
 */
const BASELINE = join(REPO_ROOT, 'packages/conformance/validation-baseline.json');

interface BaselineRule {
  /**
   * `unreviewed` until the spec-analist has judged each document. Reviewed:
   * - `example-violates-spec`: the rule is right, the official example breaks the spec;
   * - `rule-too-strict`: the rule is wrong (fix the rule and drop the entry);
   * - `authoring-expected`: an AUTH rule (ADR 0022, editor policy) that flags the example on
   *   purpose; the example is fine QTI, the editor would still show the hint;
   * - `warning-confirmed`: a spec rule at warning level that the spec-analist confirmed as a
   *   correct warning (the example is allowed by the XSD but discouraged or incomplete).
   */
  readonly status:
    | 'unreviewed'
    | 'example-violates-spec'
    | 'rule-too-strict'
    | 'authoring-expected'
    | 'warning-confirmed';
  readonly note?: string;
  readonly documents: readonly string[];
  /**
   * Why a finding on a converted QTI 2.x example is right (or what is wrong with the example), by
   * document id; `qti2:*`, `qti21:*` and `qti2-package:*` stand for every document of that kind.
   * Every `qti2*` document needs one.
   */
  readonly reasons?: Readonly<Record<string, string>>;
}

const isConverted = (id: string): boolean => id.startsWith('qti2');
const reasonFor = (entry: BaselineRule, id: string): string | undefined =>
  entry.reasons?.[id] ?? entry.reasons?.[`${id.split(':')[0] ?? ''}:*`];
type Baseline = Readonly<Record<string, BaselineRule>>;

/** Nearest directory (below the examples root) with an `imsmanifest.xml`: a content package. */
function packageDir(absPath: string): string | undefined {
  let dir = dirname(absPath);
  while (dir.startsWith(EXAMPLES_DIR) && dir !== EXAMPLES_DIR) {
    if (existsSync(join(dir, 'imsmanifest.xml'))) return dir;
    dir = dirname(dir);
  }
  return undefined;
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? listFiles(join(dir, d.name)) : [join(dir, d.name)],
  );
}

const slash = (p: string): string => p.split('\\').join('/');

/**
 * Findings per document id. Examples in a content package (nearest `imsmanifest.xml`) are
 * validated as a package with `readPackage` and `validatePackage`: the manifest rules (PKG-xx) and
 * rules that look at other files (CAT-03, TEST-07) run as in the editor, and the manifest is part
 * of the corpus. Examples outside a package are validated on their own. Problems that
 * `readPackage` itself reports as errors would be reported under `READ-PACKAGE` (none today).
 */
function findings(): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  const add = (rule: string, id: string, severity: string): void => {
    if (severity === 'note') return;
    const set = found.get(rule) ?? new Set<string>();
    set.add(id);
    found.set(rule, set);
  };
  const loose: { id: string; doc: XmlDocument }[] = [];
  const groups = new Map<string, Example[]>();
  for (const e of listExamples()) {
    if (!e.qti3 || e.kind === 'manifest' || e.knownInvalid) continue;
    const dir = packageDir(e.absPath);
    if (dir === undefined) loose.push({ id: e.id, doc: parseDocument(readExample(e)) });
    else groups.set(dir, [...(groups.get(dir) ?? []), e]);
  }
  for (const r of validateDocuments(loose))
    for (const p of r.problems) add(p.ruleId, r.id, p.severity);

  const dirs = new Set([
    ...groups.keys(),
    ...listExamples()
      .filter((e) => e.kind === 'manifest' && e.qti3)
      .map((e) => dirname(e.absPath)),
  ]);
  for (const dir of dirs) {
    // Not part of the package (ADR 0025): Finder junk, README files and the root-level zip.
    const files = listFiles(dir).filter((f) => {
      const name = f.slice(dir.length + 1);
      return (
        !name.endsWith('.DS_Store') &&
        !/(^|\/)readme(\.[a-z]+)?$/i.test(name) &&
        !(name.endsWith('.zip') && !name.includes('/'))
      );
    });
    const read = cp.readPackage(
      new Map(files.map((f) => [slash(relative(dir, f)), new Uint8Array(readFileSync(f))])),
    );
    for (const m of read.messages) if (m.severity === 'error') add('READ-PACKAGE', m.code, 'error');
    if (!read.package) continue;
    const idOf = (path: string): string => slash(relative(EXAMPLES_DIR, join(dir, path)));
    const byPath = new Map(
      (groups.get(dir) ?? []).map((e) => [slash(relative(dir, e.absPath)), e]),
    );
    const documents = new Map<string, XmlDocument>(
      [...byPath].map(([path, e]) => [path, parseDocument(readExample(e))]),
    );
    const info: PackageInfo = {
      entries: files.map((f) => slash(relative(dir, f))),
      manifest: read.package.manifest,
      documents,
    };
    for (const [path, problems] of validatePackage(info)) {
      for (const p of problems) add(p.ruleId, idOf(path), p.severity);
    }
  }
  // What a teacher gets after opening an official QTI 2.x example (docs/team/qti2-importtest.md).
  if (qti2CorpusAvailable())
    for (const d of convertedFindings())
      for (const p of d.problems) add(p.ruleId, d.id, p.severity);
  return found;
}

describe.skipIf(skipWithoutSpec('examples'))('validation layer over the official examples', () => {
  it('reports exactly the findings pinned in validation-baseline.json', () => {
    const found = findings();
    const old = JSON.parse(readFileSync(BASELINE, 'utf8')) as Baseline;
    if (process.env['UPDATE_VALIDATION_BASELINE'] === '1') {
      const next: Record<string, BaselineRule> = {};
      for (const rule of [...found.keys()].sort()) {
        const prev = old[rule];
        next[rule] = {
          status: prev?.status ?? 'unreviewed',
          ...(prev?.note ? { note: prev.note } : {}),
          ...(prev?.reasons ? { reasons: prev.reasons } : {}),
          documents: [...(found.get(rule) ?? [])].sort(),
        };
      }
      writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`);
      return;
    }
    const added: string[] = [];
    const stale: string[] = [];
    const unreasoned: string[] = [];
    for (const [rule, ids] of found) {
      for (const id of ids) if (!old[rule]?.documents.includes(id)) added.push(`${rule} ${id}`);
    }
    for (const [rule, entry] of Object.entries(old)) {
      for (const id of entry.documents) {
        // Without the fetched 2.x corpus (local checkout) its documents are not looked at.
        if (isConverted(id) && !qti2CorpusAvailable()) continue;
        if (!found.get(rule)?.has(id)) stale.push(`${rule} ${id}`);
        else if (isConverted(id) && reasonFor(entry, id) === undefined)
          unreasoned.push(`${rule} ${id}`);
      }
    }
    expect({ added, stale, unreasoned }).toEqual({ added: [], stale: [], unreasoned: [] });
  });
});
