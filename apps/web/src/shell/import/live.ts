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
  byPath: ReadonlyMap<string, OpenCounts>;
  /** What belongs to no file: the package and its packing list. */
  general: OpenCounts;
  /** Of `byPath`, what only the check of the package sees (the PKG rules). */
  ofPackage: ReadonlyMap<string, OpenCounts>;
} {
  const ofPackage = new Map<string, { errors: number; warnings: number }>();
  const byPath = new Map<string, { errors: number; warnings: number }>();
  const general = { errors: 0, warnings: 0 };
  let errors = 0;
  let warnings = 0;
  for (const group of list.groups)
    for (const entry of group.entries) {
      if (entry.severity === 'error') errors += 1;
      else if (entry.severity === 'warning') warnings += 1;
      else continue;
      let at = general;
      if (entry.path !== null) {
        at = byPath.get(entry.path) ?? { errors: 0, warnings: 0 };
        byPath.set(entry.path, at);
      }
      if (entry.severity === 'error') at.errors += 1;
      else at.warnings += 1;
      if (entry.path === null || !entry.rule.startsWith('PKG-')) continue;
      const only = ofPackage.get(entry.path) ?? { errors: 0, warnings: 0 };
      ofPackage.set(entry.path, only);
      if (entry.severity === 'error') only.errors += 1;
      else only.warnings += 1;
    }
  return { now: { errors, warnings }, byPath, general, ofPackage };
}

const NOTHING: ReadonlyMap<string, OpenCounts> = new Map();

/**
 * What is open in the whole package (the count of the status bar on the packing list) and per
 * document, from one check that counts the drafts as the status bar does. `ready` is false until
 * that check has run: the bar must not say "nothing is left" before it was counted.
 */
export function useOpenInPackage(
  doc: Doc,
  /** Also on a document page, for what only the package check knows about it. */
  always = false,
): {
  now: OpenCounts;
  byPath: ReadonlyMap<string, OpenCounts>;
  general: OpenCounts;
  ofPackage: ReadonlyMap<string, OpenCounts>;
  ready: boolean;
} {
  const loaded = usePackage();
  const drafts = useDraftPaths();
  const scope = always || packagePageScope(doc.view) !== null;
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
    ? { ...done, ready: true }
    : {
        ofPackage: NOTHING,
        now: { errors: 0, warnings: 0 },
        byPath: NOTHING,
        general: { errors: 0, warnings: 0 },
        ready: false,
      };
}
