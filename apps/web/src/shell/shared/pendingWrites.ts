/**
 * Text typed into a shared text is written into the package a moment later (not on every key:
 * each write re-reads the package). Before the shell reads the files of a document to save them,
 * it flushes what is still waiting, so that Save right after typing has it.
 */
const pending = new Set<() => void>();

export const pendingWrites = {
  /** Registers the write that is waiting; returns the function that drops it again. */
  add(write: () => void): () => void {
    pending.add(write);
    return () => {
      pending.delete(write);
    };
  },
  /** Runs every waiting write. */
  flush(): void {
    for (const write of [...pending]) write();
  },
};
