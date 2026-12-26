import { useEffect, useState } from 'react';
import { useShell, useShellState } from '../context';
import { attentionOf } from './attention';
import { useCountedPackage } from './usePackageEdit';
import type { Doc } from '../store';

/** How many reports of the packing list ("Not right yet") there are, by kind. */
export interface PackageProblemCounts {
  readonly errors: number;
  readonly warnings: number;
  readonly notes: number;
  /** Of the notes, the work not done yet (shown as "To do"). */
  readonly todo: number;
  /** The page the counts are for; the counts are those of the whole package, which is what export checks. */
  readonly scope: 'package' | 'test';
  /** Not counted yet: the zeros are not an answer, so nothing may say "No problems". */
  readonly pending: boolean;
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

/** The last count of each window, so a list that opens takes over what the status bar counted. */
const lastCounted = new WeakMap<object, PackageProblemCounts & { of: string }>();

export function usePackageProblemCounts(doc: Doc | null): PackageProblemCounts | null {
  const loaded = useCountedPackage();
  const scope = packagePageScope(doc?.view);
  // The counts of another package are no answer for this one.
  const of = useShellState((s) => `${s.pkg?.where ?? ''}\n${s.pkg?.name ?? ''}`);
  const { controller } = useShell();
  const [counts, setCounts] = useState<(PackageProblemCounts & { of: string }) | null>(
    () => lastCounted.get(controller) ?? null,
  );
  // The check of a whole package is not small: it runs when the page is quiet, not in the key
  // press that changed something (the focus of an outline row would wait for it).
  useEffect(() => {
    if (!scope || !loaded) return undefined;
    const timer = window.setTimeout(() => {
      const list = attentionOf(loaded.pkg, loaded.index);
      // The test counts what "Export for delivery" checks: the whole package. A status bar that says
      // "No problems" must not be followed by an export that refuses (walkthrough 18).
      // The numbers of the list itself, so the two can never differ (doorloop L2).
      const { errors, warnings, notes, todo } = list;
      const counted = { errors, warnings, notes, todo, scope, of, pending: false };
      lastCounted.set(controller, counted);
      setCounts(counted);
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [loaded, scope, of, controller]);
  if (!scope) return null;
  // Until the first count is in, the packing list says nothing about problems rather than "none".
  return counts?.scope === scope && counts.of === of
    ? counts
    : { errors: 0, warnings: 0, notes: 0, todo: 0, scope, pending: loaded !== null };
}
