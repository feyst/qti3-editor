/**
 * Where the areas of a graphic associate stand (concept C9 for Citolab; 9.6.2 and 10.0.0-next.106).
 *
 * The player centres an area on `left`/`top`, and sets those to the first two coords. That is the
 * centre of a circle or an ellipse, but the first corner of a rectangle or polygon: the area then
 * stands half its size up and to the left, and can cover what is above the question. Its lines end
 * at `left`/`top` too, in pixels, so the centre of the shape is written there.
 */

/** The centre of a shape, in the coordinates of the picture (info§5.29: `shape` and `coords`). */
function centreOf(shape: string | null, coords: readonly number[]): [number, number] | null {
  if (coords.some(Number.isNaN)) return null;
  if (shape === 'rect' && coords.length === 4) {
    const [left, top, right, bottom] = coords as [number, number, number, number];
    return [(left + right) / 2, (top + bottom) / 2];
  }
  if (shape === 'poly' && coords.length >= 6) {
    const middle = (values: number[]): number => (Math.min(...values) + Math.max(...values)) / 2;
    return [
      middle(coords.filter((_, i) => i % 2 === 0)),
      middle(coords.filter((_, i) => i % 2 === 1)),
    ];
  }
  const [x, y] = coords;
  return (shape === 'circle' || shape === 'ellipse') && y !== undefined ? [x ?? 0, y] : null;
}

/** Puts each area of a graphic associate on its shape; safe to call again and again. */
export function placeAreas(interaction: Element): void {
  const img = interaction.querySelector('img');
  if (!img) return;
  const natural = Number(img.getAttribute('width')) || img.naturalWidth;
  // A picture shown smaller than its size: the player draws its lines in shown pixels.
  const scale = natural && img.clientWidth ? img.clientWidth / natural : 1;
  let moved = false;
  for (const area of Array.from(
    interaction.querySelectorAll<HTMLElement>('qti-associable-hotspot'),
  )) {
    const coords = (area.getAttribute('coords') ?? '').split(',').map(Number);
    const centre = centreOf(area.getAttribute('shape'), coords);
    if (!centre) continue;
    const [left, top] = centre.map((v) => `${String(Math.round(v * scale))}px`) as [string, string];
    if (area.style.left === left && area.style.top === top) continue;
    area.style.left = left;
    area.style.top = top;
    moved = true;
  }
  // The lines already drawn are placed from the areas.
  if (moved) (interaction as { requestUpdate?: () => void }).requestUpdate?.();
}
