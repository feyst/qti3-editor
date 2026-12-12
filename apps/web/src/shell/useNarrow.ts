import { useEffect, useState } from 'react';

export interface Layout {
  /** Package and Properties are drawers (effective width below 1100 px). */
  narrow: boolean;
  /** One column with a More menu in the toolbar (effective width below 700 px). */
  compact: boolean;
  /** The menu bar folds into one Menu button (effective width below 400 px, WCAG 1.4.10). */
  tiny: boolean;
}

const compute = (scale: number): Layout => {
  const effective = window.innerWidth / scale;
  return { narrow: effective < 1100, compact: effective < 700, tiny: effective < 400 };
};

/**
 * Layout class from the effective viewport width: window width divided by the Interface
 * size, so a larger interface reflows the same way as a smaller window (schil.md section 12).
 */
export function useLayout(scale: number): Layout {
  const [layout, setLayout] = useState(() => compute(scale));
  useEffect(() => {
    const update = () => {
      setLayout((prev) => {
        const next = compute(scale);
        return prev.narrow === next.narrow &&
          prev.compact === next.compact &&
          prev.tiny === next.tiny
          ? prev
          : next;
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
    };
  }, [scale]);
  return layout;
}
