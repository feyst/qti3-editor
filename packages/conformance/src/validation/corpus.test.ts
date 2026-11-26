import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { parseDocument, validateDocuments, type PackageInfo } from '@qti3-editor/qti-model';
import type { XmlDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { EXAMPLES_DIR, REPO_ROOT, listExamples, readExample, skipWithoutSpec } from '../index';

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
}
type Baseline = Readonly<Record<string, BaselineRule>>;

/**
 * Package context for an example inside a content package (nearest directory with an
 * `imsmanifest.xml`), so that rules that look at other files (CAT-03) run as in the editor.
 * Examples outside a package get no context.
 */
function packageContext(
  absPath: string,
  cache: Map<string, PackageInfo>,
): { info: PackageInfo; documentPath: string } | undefined {
  let dir = dirname(absPath);
  while (dir.startsWith(EXAMPLES_DIR) && dir !== EXAMPLES_DIR) {
    if (existsSync(join(dir, 'imsmanifest.xml'))) break;
    dir = dirname(dir);
  }
  if (!dir.startsWith(EXAMPLES_DIR) || dir === EXAMPLES_DIR) return undefined;
  let info = cache.get(dir);
  if (!info) {
    const entries = listFiles(dir).map((f) => relative(dir, f).split('\\').join('/'));
    info = { entries, documents: new Map<string, XmlDocument>() };
    cache.set(dir, info);
  }
  return { info, documentPath: relative(dir, absPath).split('\\').join('/') };
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? listFiles(join(dir, d.name)) : [join(dir, d.name)],
  );
}

describe.skipIf(skipWithoutSpec('examples'))('validation layer over the official examples', () => {
  it('reports exactly the findings pinned in validation-baseline.json', () => {
    const packages = new Map<string, PackageInfo>();
    const docs = listExamples()
      .filter((e) => e.qti3 && e.kind !== 'manifest' && !e.knownInvalid)
      .map((e) => {
        const pkg = packageContext(e.absPath, packages);
        return {
          id: e.id,
          doc: parseDocument(readExample(e)),
          ...(pkg ? { options: { package: pkg.info, documentPath: pkg.documentPath } } : {}),
        };
      });
    const found = new Map<string, Set<string>>();
    for (const r of validateDocuments(docs)) {
      for (const p of r.problems) {
        if (p.severity === 'note') continue;
        const set = found.get(p.ruleId) ?? new Set<string>();
        set.add(r.id);
        found.set(p.ruleId, set);
      }
    }
    const old = JSON.parse(readFileSync(BASELINE, 'utf8')) as Baseline;
    if (process.env['UPDATE_VALIDATION_BASELINE'] === '1') {
      const next: Record<string, BaselineRule> = {};
      for (const rule of [...found.keys()].sort()) {
        const prev = old[rule];
        next[rule] = {
          status: prev?.status ?? 'unreviewed',
          ...(prev?.note ? { note: prev.note } : {}),
          documents: [...(found.get(rule) ?? [])].sort(),
        };
      }
      writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`);
      return;
    }
    const added: string[] = [];
    const stale: string[] = [];
    for (const [rule, ids] of found) {
      for (const id of ids) if (!old[rule]?.documents.includes(id)) added.push(`${rule} ${id}`);
    }
    for (const [rule, entry] of Object.entries(old)) {
      for (const id of entry.documents) if (!found.get(rule)?.has(id)) stale.push(`${rule} ${id}`);
    }
    expect({ added, stale }).toEqual({ added: [], stale: [] });
  });
});
