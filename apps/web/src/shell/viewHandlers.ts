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

/** The local keys of the rules table, now also Item menu commands. */
export type RulesCommand = 'wrap' | 'read' | 'insertFunction';
/** The keys of the test outline's View settings, now also View › Test outline. */
export type OutlineCommand = 'showAll' | 'showHeadings' | 'showSettings';

export interface ViewHandlers {
  /** Edit › Move up / Move down (Alt+Shift+arrows) in the rules table and the test outline. */
  move: MoveHandler;
  /** Item › Put the rule in If…, Read this rule, Insert function… (rules table). */
  rules: { can(command: RulesCommand): boolean; run(command: RulesCommand): void };
  /** View › Test outline: Show everything, Show parts and sections only, Show settings. */
  outline: {
    run(command: OutlineCommand): void;
    /** Which of the three is on now (for the radio and checkbox marks). */
    checked(command: OutlineCommand): boolean;
  };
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

/** What the menu shows of a handler, as one string: when it changes, the menu is built again. */
function signature(name: keyof ViewHandlers, handler: ViewHandlers[keyof ViewHandlers]): string {
  switch (name) {
    case 'rules': {
      const h = handler as ViewHandlers['rules'];
      return (['wrap', 'read', 'insertFunction'] as const).map((c) => String(h.can(c))).join();
    }
    case 'outline': {
      const h = handler as ViewHandlers['outline'];
      return (['showAll', 'showHeadings', 'showSettings'] as const)
        .map((c) => String(h.checked(c)))
        .join();
    }
    default:
      return String((handler as { can(): boolean }).can());
  }
}

/** Registers the handler for as long as the component is mounted; always calls the latest closure. */
export function useViewHandler<K extends keyof ViewHandlers>(
  name: K,
  handler: ViewHandlers[K],
): void {
  const latest = useRef(handler);
  const announced = useRef<string | null>(null);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const proxy = Object.fromEntries(
      Object.keys(latest.current).map((key) => [
        key,
        (...args: unknown[]) =>
          (latest.current as unknown as Record<string, (...a: unknown[]) => unknown>)[key]?.(
            ...args,
          ),
      ]),
    ) as unknown as ViewHandlers[K];
    handlers.set(name, proxy);
    announced.current = null;
    for (const l of listeners) l();
    return () => {
      if (handlers.get(name) === proxy) handlers.delete(name);
      for (const l of listeners) l();
    };
  }, [name]);
  // The menu reads the state when the shell store changes; a view has its own state (the selected
  // row), so it says when what the menu shows turns over.
  useEffect(() => {
    const now = signature(name, latest.current);
    if (announced.current === now) return;
    announced.current = now;
    for (const l of listeners) l();
  });
}
