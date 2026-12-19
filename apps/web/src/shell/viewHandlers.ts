import { useEffect, useRef } from 'react';

/**
 * What a view lends to a menu command that is not about the page (toegankelijkheid P1-5: a key
 * that works in a view must be in the menu, and a menu item must do what its key does). The view
 * registers while it is on screen; the command is ready while a handler is registered and says it
 * can run.
 */
export interface MoveHandler {
  can(): boolean;
  run(direction: 'up' | 'down'): void;
}

export interface ViewHandlers {
  /** Edit › Move up / Move down (Alt+Shift+arrows) in the rules table and the test outline. */
  move: MoveHandler;
  /** Item › Calculate score (F9) in Try scoring. */
  calculate: { can(): boolean; run(): void };
}

const handlers = new Map<keyof ViewHandlers, ViewHandlers[keyof ViewHandlers]>();
const listeners = new Set<() => void>();

export const viewHandler = <K extends keyof ViewHandlers>(name: K): ViewHandlers[K] | undefined =>
  handlers.get(name) as ViewHandlers[K] | undefined;

/** Called when a view registers or unregisters; the shell uses it to refresh command states. */
export function onViewHandlersChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Registers the handler for as long as the component is mounted; always calls the latest closure. */
export function useViewHandler<K extends keyof ViewHandlers>(
  name: K,
  handler: ViewHandlers[K],
): void {
  const latest = useRef(handler);
  const announced = useRef<boolean | null>(null);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const proxy = {
      can: () => latest.current.can(),
      run: (...args: unknown[]) => {
        (latest.current.run as (...a: unknown[]) => void)(...args);
      },
    } as ViewHandlers[K];
    handlers.set(name, proxy);
    announced.current = null;
    for (const l of listeners) l();
    return () => {
      if (handlers.get(name) === proxy) handlers.delete(name);
      for (const l of listeners) l();
    };
  }, [name]);
  // The menu reads the state when the shell store changes; a view has its own state (the selected
  // row), so it says when `can` turns over.
  useEffect(() => {
    const can = latest.current.can();
    if (announced.current === can) return;
    announced.current = can;
    for (const l of listeners) l();
  });
}
