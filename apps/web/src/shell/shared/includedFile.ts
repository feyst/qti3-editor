import { useShellState } from '../context';
import type { Doc } from '../store';

/**
 * The tab of a flow file is a shared text (a stimulus, one of the documents of the package) or an
 * included file (an xi:include fragment, ADR 0019): the panels name it for what it is
 * (walkthrough 2026-12-25c, M2 and L3).
 */
export function useIsIncludedFile(doc: Doc | null): boolean {
  return useShellState(
    (s) => doc?.view === 'sharedText' && !(s.pkg?.items.some((i) => i.id === doc.id) ?? false),
  );
}
