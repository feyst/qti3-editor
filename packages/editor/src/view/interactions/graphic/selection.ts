/**
 * Which area of a graphic object is chosen. This is UI state of the object, not of the document:
 * it never makes the item "changed" and has no undo. The panel on the page writes it, the Properties
 * panel of the app reads it (`This area`) and is told when it changes.
 */

const chosen = new WeakMap<HTMLElement, string | null>();
const listeners = new Set<() => void>();

/** The id of the chosen area of the object whose frame is `frame`, or `null`. */
export const selectedArea = (frame: Element | null | undefined): string | null =>
  frame instanceof HTMLElement ? (chosen.get(frame) ?? null) : null;

export function setSelectedArea(frame: HTMLElement, id: string | null): void {
  if ((chosen.get(frame) ?? null) === id) return;
  chosen.set(frame, id);
  for (const fn of Array.from(listeners)) fn();
}

/** Calls `fn` whenever a chosen area changes; returns the way to stop. */
export function subscribeSelectedArea(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
