import { useEffect, useMemo, useState } from 'react';
import { useShell, useShellState } from '../context';
import { attentionOf } from './attention';
import { useLivePackage } from './usePackageEdit';
import type { Doc } from '../store';

/** How many reports of the packing list ("Not right yet") there are, by kind. */
export interface PackageProblemCounts {
  readonly errors: number;
  readonly warnings: number;
  readonly notes: number;
  /** Of the notes, the work not done yet in a new test (shown as "To do"). */
  readonly todo: number;
  /** The page the counts are for; the counts are those of the whole package, which is what export checks. */
  readonly scope: 'package' | 'test';
}

/**
 * The one answer to "are there problems?" on the pages that are not a question: the packing list,
 * the sheet of shared texts and the test show the reports of the package, the same as "Not right
 * yet" (ADR 0051), never the empty list of a question ("No problems in this item." was wrong
 * there, walkthrough H5). `null` on a question page: those have their own list.
 */
export function packagePageScope(
  view: Doc['view'] | undefined,
): PackageProblemCounts['scope'] | null {
  return view === 'test'
    ? 'test'
    : view === 'package' || view === 'shared' || view === 'sharedText'
      ? 'package'
      : null;
}

/**
 * The package paths of the open documents that are drafts (a new test, until its first save): what
 * they lack is a to-do note, not an error.
 */
export function useDraftPaths(): ReadonlySet<string> {
  const { controller } = useShell();
  const docs = useShellState((s) => s.docs);
  const key = docs
    .filter((d) => d.draft)
    .map((d) => controller.pathOfDoc(d.id))
    .join('\n');
  return useMemo(() => new Set(key === '' ? [] : key.split('\n')), [key]);
}

export function usePackageProblemCounts(doc: Doc | null): PackageProblemCounts | null {
  const loaded = useLivePackage();
  const drafts = useDraftPaths();
  const scope = packagePageScope(doc?.view);
  const [counts, setCounts] = useState<PackageProblemCounts | null>(null);
  // The check of a whole package is not small: it runs when the page is quiet, not in the key
  // press that changed something (the focus of an outline row would wait for it).
  useEffect(() => {
    if (!scope || !loaded) return undefined;
    const timer = window.setTimeout(() => {
      const list = attentionOf(loaded.pkg, loaded.index, false, drafts);
      // The test counts what "Export for delivery" checks: the whole package. A status bar that says
      // "No problems" must not be followed by an export that refuses (walkthrough 18).
      const entries = list.groups.flatMap((g) => g.entries);
      const count = (severity: string) => entries.filter((e) => e.severity === severity).length;
      setCounts({
        errors: count('error'),
        warnings: count('warning'),
        notes: count('note'),
        todo: entries.filter((e) => e.todo === true).length,
        scope,
      });
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [loaded, scope, drafts]);
  if (!scope) return null;
  // Until the first count is in, the packing list says nothing about problems rather than "none".
  return counts?.scope === scope ? counts : { errors: 0, warnings: 0, notes: 0, todo: 0, scope };
}
