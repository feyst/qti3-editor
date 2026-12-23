import { useSyncExternalStore } from 'react';

/**
 * A change of the package reached the file of a shared text that is open in a tab (Replace all in
 * the whole package, or its undo): the tab reads its page from the file again. A count per tab.
 */
const counts = new Map<string, number>();
const listeners = new Set<() => void>();

export const sharedReload = {
  bump(docId: string): void {
    counts.set(docId, (counts.get(docId) ?? 0) + 1);
    for (const l of [...listeners]) l();
  },
  use(docId: string): number {
    return useSyncExternalStore(
      (cb) => {
        listeners.add(cb);
        return () => {
          listeners.delete(cb);
        };
      },
      () => counts.get(docId) ?? 0,
    );
  },
};
