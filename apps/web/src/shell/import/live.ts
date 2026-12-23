import { useEffect, useState } from 'react';
import { attentionOf, type AttentionList } from '../package/attention';
import { usePackage } from '../package/usePackageEdit';
import { packagePageScope, useDraftPaths } from '../package/problemCounts';
import { computeProblems, countBySeverity } from '../problems';
import type { Doc } from '../store';
import type { OpenCounts } from './report';

/** What is open in one converted question now: the count of the status bar and the Problems panel. */
export function openOfDoc(doc: Doc): OpenCounts {
  const { errors, warnings } = countBySeverity(computeProblems(doc));
  return { errors, warnings };
}

/** One check of the package says both: what is open in all (the status bar) and per document. */
export function openOf(list: AttentionList): {
  now: OpenCounts;
  byPath: ReadonlyMap<string, number>;
} {
  const byPath = new Map<string, number>();
  let errors = 0;
  let warnings = 0;
  for (const group of list.groups)
    for (const entry of group.entries) {
      if (entry.severity === 'error') errors += 1;
      else if (entry.severity === 'warning') warnings += 1;
      else continue;
      if (entry.path !== null) byPath.set(entry.path, (byPath.get(entry.path) ?? 0) + 1);
    }
  return { now: { errors, warnings }, byPath };
}

const NOTHING: ReadonlyMap<string, number> = new Map();

/**
 * What is open in the whole package (the count of the status bar on the packing list) and per
 * document, from one check that counts the drafts as the status bar does. `ready` is false until
 * that check has run: the bar must not say "nothing is left" before it was counted.
 */
export function useOpenInPackage(doc: Doc): {
  now: OpenCounts;
  byPath: ReadonlyMap<string, number>;
  ready: boolean;
} {
  const loaded = usePackage();
  const drafts = useDraftPaths();
  const scope = packagePageScope(doc.view);
  const [done, setDone] = useState<ReturnType<typeof openOf> | null>(null);
  useEffect(() => {
    if (!scope || !loaded) return undefined;
    // The check of a whole package is not small: it runs when the page is quiet (as the status bar's).
    const timer = window.setTimeout(() => {
      setDone(openOf(attentionOf(loaded.pkg, loaded.index, false, drafts)));
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [loaded, scope, drafts]);
  return done
    ? { now: done.now, byPath: done.byPath, ready: true }
    : { now: { errors: 0, warnings: 0 }, byPath: NOTHING, ready: false };
}
