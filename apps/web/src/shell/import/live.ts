import { useMemo } from 'react';
import { attentionOf } from '../package/attention';
import { usePackage } from '../package/usePackageEdit';
import { usePackageProblemCounts } from '../package/problemCounts';
import { computeProblems, countBySeverity } from '../problems';
import type { Doc } from '../store';
import type { OpenCounts } from './report';

/** What is open in one converted question now: the count of the status bar and the Problems panel. */
export function openOfDoc(doc: Doc): OpenCounts {
  const { errors, warnings } = countBySeverity(computeProblems(doc));
  return { errors, warnings };
}

/** What is open in the whole package: the count of the status bar on the packing list. */
export function useOpenOfPackage(doc: Doc): OpenCounts {
  const counts = usePackageProblemCounts(doc);
  return { errors: counts?.errors ?? 0, warnings: counts?.warnings ?? 0 };
}

/** What is open per document of the package (errors and warnings of "Not right yet"), by path. */
export function useOpenByPath(active: boolean): ReadonlyMap<string, number> {
  const loaded = usePackage();
  return useMemo(() => {
    const out = new Map<string, number>();
    if (!active || !loaded) return out;
    for (const group of attentionOf(loaded.pkg, loaded.index).groups)
      for (const entry of group.entries)
        if (entry.severity !== 'note' && entry.path !== null)
          out.set(entry.path, (out.get(entry.path) ?? 0) + 1);
    return out;
  }, [active, loaded]);
}
