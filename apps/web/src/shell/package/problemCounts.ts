import { useEffect, useState } from 'react';
import { attentionOf } from './attention';
import { usePackage } from './usePackageEdit';
import type { Doc } from '../store';

/** How many reports of the packing list ("Not right yet") there are, by kind. */
export interface PackageProblemCounts {
  readonly errors: number;
  readonly warnings: number;
  readonly notes: number;
  /** What the counts are about: the whole package, or the test on the page. */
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

export function usePackageProblemCounts(doc: Doc | null): PackageProblemCounts | null {
  const loaded = usePackage();
  const scope = packagePageScope(doc?.view);
  const [counts, setCounts] = useState<PackageProblemCounts | null>(null);
  // The check of a whole package is not small: it runs when the page is quiet, not in the key
  // press that changed something (the focus of an outline row would wait for it).
  useEffect(() => {
    if (!scope || !loaded) return undefined;
    const timer = window.setTimeout(() => {
      const list = attentionOf(loaded.pkg, loaded.index);
      const groups = scope === 'test' ? list.groups.filter((g) => g.scope === 'test') : list.groups;
      const entries = groups.flatMap((g) => g.entries);
      const count = (severity: string) => entries.filter((e) => e.severity === severity).length;
      setCounts({
        errors: count('error'),
        warnings: count('warning'),
        notes: count('note'),
        scope,
      });
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [loaded, scope]);
  if (!scope) return null;
  // Until the first count is in, the packing list says nothing about problems rather than "none".
  return counts?.scope === scope ? counts : { errors: 0, warnings: 0, notes: 0, scope };
}
