import { useLayoutEffect, useRef, useState } from 'react';

/**
 * A table that may be wider than the window (the points table at 200 % zoom, walkthrough zicht
 * 2026-12-23 K1). Gives the ref for the table and whether it is wider than its room. A wider table
 * scrolls sideways on its own (`[data-wider]` in scoring.css shades the side with more), takes the
 * focus so the arrow keys scroll it (WCAG 2.1.1, 1.4.10), and a line above it says so. `shown`:
 * whether the table is there now (it comes with the first question).
 */
export function useSideScroll<T extends HTMLElement>(shown = true) {
  const ref = useRef<T>(null);
  const [wider, setWider] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    const room = el?.parentElement;
    if (!el || !room) return;
    // The width of the content against the room it has; the same whether it scrolls itself or not.
    const update = () => {
      setWider(el.scrollWidth > room.clientWidth + 1);
    };
    update();
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    watch?.observe(room);
    watch?.observe(el);
    return () => {
      watch?.disconnect();
    };
  }, [shown]);
  return [ref, shown && wider] as const;
}
