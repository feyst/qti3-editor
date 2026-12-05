import type { Translate } from '../../types';
import { h } from '../dom';
import type { AreaRow, ImageInfo } from './areas';
import type { Area } from './geometry';
import { resolveMediaSrc } from '../../mediaSrc';

/**
 * The picture of Try it for the graphic interactions that have areas to click (hotspot, graphic
 * order, graphic associate): the student sees the picture with the outlines of the areas, as a
 * player shows them, never a list of their names. The name of an area (`hotspot-label`) is only its
 * accessible name, the way a player reads it to a student who cannot see the picture.
 */

const SVG = 'http://www.w3.org/2000/svg';

/** The SVG shape of an area in picture pixels; `null` for an area without geometry. */
export function areaSvg(area: Area, className: string): SVGElement | null {
  const make = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.setAttribute('class', className);
    return el;
  };
  const p0 = area.points[0] ?? { x: 0, y: 0 };
  const p1 = area.points[1] ?? p0;
  switch (area.shape) {
    case 'rect':
      return make('rect', {
        x: String(Math.min(p0.x, p1.x)),
        y: String(Math.min(p0.y, p1.y)),
        width: String(Math.abs(p1.x - p0.x)),
        height: String(Math.abs(p1.y - p0.y)),
      });
    case 'circle':
      return make('circle', { cx: String(p0.x), cy: String(p0.y), r: String(area.r ?? 0) });
    case 'ellipse':
      return make('ellipse', {
        cx: String(p0.x),
        cy: String(p0.y),
        rx: String(area.rx ?? 0),
        ry: String(area.ry ?? 0),
      });
    case 'poly':
      return make('polygon', {
        points: area.points.map((q) => `${String(q.x)},${String(q.y)}`).join(' '),
      });
    default:
      return null;
  }
}

export interface TryArea {
  id: string;
  /** The clickable shape: `role="button"`, `aria-pressed`, the area name as its accessible name. */
  el: SVGElement;
  /** Where a mark (an order number) goes: the top left of the area. */
  at: { x: number; y: number };
}

export interface TryPicture {
  root: HTMLElement;
  areas: TryArea[];
  /** Puts a short mark (such as "2") on an area, or removes it with `null`. */
  mark: (id: string, text: string | null) => void;
}

/**
 * Builds the picture with one focusable shape per drawn area. `onPress` runs on a click, Enter or
 * Space; the caller keeps the state and sets `aria-pressed`.
 */
export function tryPicture(
  t: Translate,
  image: ImageInfo,
  rows: readonly AreaRow[],
  label: string,
  onPress: (id: string) => void,
): TryPicture {
  const root = h('div', 'qe-try-stage qe-try-areas', { role: 'group', 'aria-label': label });
  root.style.width = `${String(image.width)}px`;
  root.style.aspectRatio = `${String(image.width)} / ${String(image.height)}`;
  const img = h('img', 'qe-try-img', {
    src: resolveMediaSrc(image.src),
    alt: '',
    'aria-hidden': 'true',
  });
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${String(image.width)} ${String(image.height)}`);
  svg.setAttribute('class', 'qe-try-svg qe-try-hits');
  const marks = document.createElementNS(SVG, 'g');
  marks.setAttribute('aria-hidden', 'true');
  const areas: TryArea[] = [];
  rows.forEach((row, i) => {
    if (!row.placed) return;
    const whole = row.area.shape === 'default';
    const el = whole
      ? areaSvg(
          {
            shape: 'rect',
            unit: 'px',
            points: [
              { x: 0, y: 0 },
              { x: image.width, y: image.height },
            ],
          },
          'qe-try-hit',
        )
      : areaSvg(row.area, 'qe-try-hit');
    if (!el) return;
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-pressed', 'false');
    el.setAttribute(
      'aria-label',
      row.name.trim() || t('editor.graphic.row.placeholderName', { n: i + 1 }),
    );
    el.dataset['id'] = row.id;
    el.addEventListener('click', () => {
      onPress(row.id);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      onPress(row.id);
    });
    svg.append(el);
    const xs = row.area.points.map((p) => p.x);
    const ys = row.area.points.map((p) => p.y);
    const r = row.area.r ?? row.area.rx ?? 0;
    const ry = row.area.r ?? row.area.ry ?? 0;
    areas.push({
      id: row.id,
      el,
      at: whole
        ? { x: 0, y: 0 }
        : {
            x: Math.min(...xs) - (xs.length === 1 ? r : 0),
            y: Math.min(...ys) - (ys.length === 1 ? ry : 0),
          },
    });
  });
  svg.append(marks);
  root.append(img, svg);
  const mark = (id: string, text: string | null) => {
    marks.querySelector(`[data-for="${CSS.escape(id)}"]`)?.remove();
    const area = areas.find((a) => a.id === id);
    if (!area || text === null) return;
    const g = document.createElementNS(SVG, 'g');
    g.dataset['for'] = id;
    // A pill that fits the text: round for one character, wider for a name.
    const w = Math.max(22, 12 + text.length * 8);
    const c = document.createElementNS(SVG, 'rect');
    c.setAttribute('x', String(area.at.x + 1));
    c.setAttribute('y', String(area.at.y + 1));
    c.setAttribute('width', String(w));
    c.setAttribute('height', '22');
    c.setAttribute('rx', '11');
    c.setAttribute('class', 'qe-try-badge');
    const tx = document.createElementNS(SVG, 'text');
    tx.setAttribute('x', String(area.at.x + 1 + w / 2));
    tx.setAttribute('y', String(area.at.y + 17));
    tx.setAttribute('text-anchor', 'middle');
    tx.setAttribute('class', 'qe-try-badge-text');
    tx.textContent = text;
    g.append(c, tx);
    marks.append(g);
  };
  return { root, areas, mark };
}
