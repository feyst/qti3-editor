import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocument, validateDocuments } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, listExamples, readExample, skipWithoutSpec } from '../index';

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
  /** `unreviewed` until the spec-analist has judged each document: rule bug or example bug. */
  readonly status: 'unreviewed' | 'example-violates-spec' | 'rule-too-strict';
  readonly note?: string;
  readonly documents: readonly string[];
}
type Baseline = Readonly<Record<string, BaselineRule>>;

describe.skipIf(skipWithoutSpec('examples'))('validation layer over the official examples', () => {
  it('reports exactly the findings pinned in validation-baseline.json', () => {
    const docs = listExamples()
      .filter((e) => e.qti3 && e.kind !== 'manifest' && !e.knownInvalid)
      .map((e) => ({ id: e.id, doc: parseDocument(readExample(e)) }));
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
