import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 1099px)';

/** True below 1100 px: Package and Properties become drawers (schil.md section 12). */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const mq = window.matchMedia(QUERY);
      mq.addEventListener('change', listener);
      return () => {
        mq.removeEventListener('change', listener);
      };
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
