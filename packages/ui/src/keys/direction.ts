/** Is this element in a part of the screen that runs from right to left? The nearest `dir` decides. */
export const isRtl = (el: EventTarget | null | undefined): boolean =>
  el instanceof Element && el.closest('[dir]')?.getAttribute('dir') === 'rtl';

/** The x of a point `offset` in from the side where a row or button starts, for a menu there. */
export function startX(el: Element | null | undefined, offset = 0): number {
  const box = el?.getBoundingClientRect();
  if (isRtl(el)) return (box?.right ?? 0) - offset;
  return (box?.left ?? 0) + offset;
}

/**
 * The key of a keyboard event read in the direction of its text: where the screen runs from right to
 * left, the left arrow goes on and the right arrow goes back, so the two change places. Use it where an
 * arrow means "next", "previous", "into" or "out of"; never for a position on a picture.
 */
export function inlineKey(event: { readonly key: string; readonly target: EventTarget | null }) {
  const { key } = event;
  if ((key !== 'ArrowLeft' && key !== 'ArrowRight') || !isRtl(event.target)) return key;
  return key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
}
