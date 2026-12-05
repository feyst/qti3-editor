import { useSyncExternalStore } from 'react';

/** Whether the Read aloud bar is open (Ctrl+Shift+Space, the View menu or the button). */
let open = false;
const listeners = new Set<() => void>();

export function setReadAloudOpen(next: boolean): void {
  if (open === next) return;
  open = next;
  for (const l of listeners) l();
}

export const toggleReadAloud = (): void => {
  setReadAloudOpen(!open);
};

export const readAloudIsOpen = (): boolean => open;

export function useReadAloudOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => open,
  );
}
