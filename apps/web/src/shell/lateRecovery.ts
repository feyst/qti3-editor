import type { RecoverySummary } from '@qti3-editor/platform';

/**
 * A window that crashed only counts as gone once its sign of life is stale (20 s on the desktop). An
 * author who starts the editor again at once would see no "Recovered" work and think it lost, so Start
 * looks a second time after that.
 */
export const LATE_RECOVERY_MS = 25_000;

/** Looks once more for recovery copies after a while; returns the function that calls it off. */
export function lookAgainForRecovery(
  list: () => Promise<readonly RecoverySummary[]>,
  show: (entries: readonly RecoverySummary[]) => void | Promise<void>,
  looked: () => void = () => undefined,
): () => void {
  let cancelled = false;
  const timer = setTimeout(() => {
    void list()
      .then((entries) => (cancelled || entries.length === 0 ? undefined : show(entries)))
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) looked();
      });
  }, LATE_RECOVERY_MS);
  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}
