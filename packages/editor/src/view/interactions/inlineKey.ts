/**
 * The key of a keyboard event in a grid of checkboxes, read in the direction of the grid: from right
 * to left the columns run the other way, so the left and right arrows change places. Not for a
 * position on a picture.
 */
export function inlineKey(event: { readonly key: string; readonly target: EventTarget | null }) {
  const { key, target } = event;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return key;
  if (!(target instanceof Element) || target.closest('[dir]')?.getAttribute('dir') !== 'rtl')
    return key;
  return key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
}
