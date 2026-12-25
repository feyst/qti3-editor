import type { Translate } from '../../types';
import { h, setAttr, setText } from '../dom';
import {
  type Area,
  areaFromPoints,
  bounds,
  circleArea,
  CIRCLE_RADIUS,
  interior,
  movePoint,
  pointsOf,
  type Pt,
  rectArea,
  resize,
  translate,
} from './geometry';
import { resolveMediaSrc } from '../../mediaSrc';
import { altInSentence } from './areas';

/**
 * The drawing component of the graphic interactions (grafisch.md section 2): a picture with a pen.
 * One `role="application"` stage with one tab stop, one `<svg>` inside it, and the pen line below.
 * The component keeps its own view state (pen, step, zoom, drawing in progress, chosen area and
 * point); the areas themselves belong to the host, which passes them in with `update()` and gets
 * every change back through the callbacks. The DOM of the stage and the pen line is made once, so
 * the focus stays (R1); the svg content is redrawn.
 */

export interface CanvasImage {
  src: string;
  alt: string;
  /** Width and height of the picture as it stands in the item: the unit of every coordinate. */
  width: number;
  height: number;
}

export interface CanvasArea {
  id: string;
  area: Area;
  /** The name of the area (read to students who cannot see it); empty for select point rows. */
  name?: string;
  /** `false`: not drawn yet. Only a single placeholder of a new question is shown on the picture. */
  placed?: boolean;
  /** Hotspot: marked correct (drawn green). */
  correct?: boolean;
  /** Graphic order: the place in the key, drawn as a number on the area. */
  number?: number;
  /** Select point and position object: the correct point of this area (drawn as a cross). */
  correctPoint?: Pt | null;
  /** Select point: the area only scores (drawn dotted green) and has no name. */
  scoring?: boolean;
}

export interface CanvasPair {
  from: string;
  to: string;
}

export interface CanvasPiece {
  id: string;
  /** The area (by id) this piece lies on (graphic gap match). */
  areaId: string;
  label: string;
}

export type CanvasKind = 'areas' | 'select-point' | 'position-object';

export interface CanvasState {
  image: CanvasImage;
  areas: readonly CanvasArea[];
  kind?: CanvasKind;
  /** Applied when it differs from the last value the host passed. */
  selectedId?: string | null;
  /** Lines between the areas of correct pairs (graphic associate). */
  pairs?: readonly CanvasPair[];
  /** Pieces on areas (graphic gap match). */
  pieces?: readonly CanvasPiece[];
}

/** What the host handles itself (keys that belong to the row, not to the pen). */
export type CanvasCommand =
  'correct-point' | 'mark-correct' | 'row-up' | 'row-down' | 'to-row' | 'to-atom' | 'row-menu';

export interface CanvasCommandPayload {
  /** The pen position (T) in picture pixels. */
  x?: number;
  y?: number;
  /** The chosen area, when there is one. */
  areaId?: string | null;
}

export interface CanvasView {
  step: 20 | 10 | 5 | 1;
  snap: boolean;
  grid: boolean;
  zoom: 100 | 150 | 200;
}

export interface CanvasOptions {
  t: Translate;
  /** Says something through the one `role=status` of the page. */
  announce(text: string): void;
  /** A finished drawing. The host decides where it goes (grafisch.md 2.5). */
  onDraw(e: { area: Area; targetId: string | null; correctPoint?: Pt }): void;
  /** An area or its correct point was changed (moved, resized, point edited). One call per gesture. */
  onChange(e: { id: string; area?: Area; correctPoint?: Pt | null }): void;
  onSelect(id: string | null): void;
  /** Delete on a chosen area. */
  onDelete(id: string): void;
  onCommand(command: CanvasCommand, payload?: CanvasCommandPayload): void;
  /** Initial pen settings, and a call when they change (so the host can keep them per object). */
  view?: Partial<CanvasView>;
  onView?(view: CanvasView): void;
}

export interface AreaCanvasHandle {
  /** The element to put in the panel. */
  readonly element: HTMLElement;
  /** The `role="application"` stage: the one tab stop and the focus target. */
  readonly stage: HTMLElement;
  update(state: CanvasState): void;
  /** Focus on the stage. */
  focus(): void;
  /** Chooses an area. A not drawn area starts drawing (F2 and the pen button of a row). */
  startPen(areaId: string | null): void;
  getView(): CanvasView;
  getPen(): Pt;
  destroy(): void;
}

type Mode = 'free' | 'draw' | 'area' | 'point';

const SVG = 'http://www.w3.org/2000/svg';
const STEPS = [20, 10, 5, 1] as const;
const ZOOMS = [100, 150, 200] as const;
let counter = 0;

function s<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  className = '',
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  if (className) el.setAttribute('class', className);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export function createAreaCanvas(host: HTMLElement, options: CanvasOptions): AreaCanvasHandle {
  const { t } = options;
  const uid = `qe-canvas-${String(counter++)}`;
  const view: CanvasView = { step: 10, snap: false, grid: false, zoom: 100, ...options.view };
  let state: CanvasState | null = null;
  let lastHostSelected: string | null | undefined;
  let mode: Mode = 'free';
  let pen: Pt = { x: 0, y: 0 };
  let pending: Pt[] = [];
  let drawingFor: string | null = null;
  let selectedId: string | null = null;
  let pointIndex = 0;
  /** A change shown while a mouse gesture is running; sent to the host when it ends. */
  let preview: { id: string; area?: Area; correctPoint?: Pt | null } | null = null;
  let mouse: {
    kind: 'rubber' | 'area' | 'handle' | 'none';
    start: Pt;
    area?: CanvasArea;
    index?: number;
    moved: boolean;
  } | null = null;
  let rubberTo: Pt | null = null;

  // ---- DOM, made once ---------------------------------------------------------------------------
  const root = h('div', 'qe-canvas');
  // The picture scrolls in the element that has the focus, so the keyboard can reach it (2.1.1).
  const stage = h('div', 'qe-canvas-stage qe-canvas-scroll', {
    role: 'application',
    tabindex: '0',
    'aria-roledescription': t('editor.graphic.canvas.roledescription'),
    'aria-describedby': `${uid}-pen`,
    'data-canvas-stage': '',
  });
  const svg = s('svg', { 'aria-hidden': 'true', focusable: 'false' }, 'qe-canvas-svg');
  stage.append(svg);
  const penLine = h('div', 'qe-canvas-penline', { id: `${uid}-pen`, role: 'group' });
  setAttr(penLine, 'aria-label', t('editor.graphic.canvas.penLine'));
  const posText = h('span', 'qe-canvas-pos');
  const hintText = h('span', 'qe-canvas-hint');
  const stepSelect = h('select', 'qe-input qe-canvas-step', {
    'data-control-id': 'graphic.step',
    'aria-label': t('editor.graphic.canvas.step'),
  });
  for (const v of STEPS) {
    const o = h('option', '', { value: String(v) });
    o.textContent = `${String(v)} px`;
    stepSelect.append(o);
  }
  const snapLabel = h('label', 'qe-check');
  const snapBox = h('input', 'qe-checkbox', {
    type: 'checkbox',
    'data-control-id': 'graphic.snap',
  });
  snapLabel.append(snapBox, h('span', ''));
  const gridLabel = h('label', 'qe-check');
  const gridBox = h('input', 'qe-checkbox', {
    type: 'checkbox',
    'data-control-id': 'graphic.grid',
  });
  gridLabel.append(gridBox, h('span', ''));
  const zoomSelect = h('select', 'qe-input qe-canvas-zoom', {
    'data-control-id': 'graphic.zoom',
    'aria-label': t('editor.graphic.canvas.zoom'),
  });
  for (const v of ZOOMS) {
    const o = h('option', '', { value: String(v) });
    o.textContent = `${String(v)} %`;
    zoomSelect.append(o);
  }
  penLine.append(posText, hintText, stepSelect, snapLabel, gridLabel, zoomSelect);
  root.append(stage, penLine);
  host.append(root);
  setText(snapLabel.lastElementChild as Element, t('editor.graphic.canvas.snap'));
  setText(gridLabel.lastElementChild as Element, t('editor.graphic.canvas.grid'));

  const layers = {
    image: s('g', {}, 'qe-canvas-layer-image'),
    grid: s('g', {}, 'qe-canvas-layer-grid'),
    areas: s('g', {}, 'qe-canvas-layer-areas'),
    links: s('g', {}, 'qe-canvas-layer-links'),
    numbers: s('g', {}, 'qe-canvas-layer-numbers'),
    points: s('g', {}, 'qe-canvas-layer-points'),
    handles: s('g', {}, 'qe-canvas-layer-handles'),
    rubber: s('g', {}, 'qe-canvas-layer-rubber'),
    pen: s('g', {}, 'qe-canvas-layer-pen'),
  };
  svg.append(
    layers.image,
    layers.grid,
    layers.areas,
    layers.links,
    layers.numbers,
    layers.points,
    layers.handles,
    layers.rubber,
    layers.pen,
  );

  // ---- helpers ----------------------------------------------------------------------------------
  const size = () => ({ width: state?.image.width ?? 0, height: state?.image.height ?? 0 });
  const areas = (): readonly CanvasArea[] => state?.areas ?? [];
  const selected = (): CanvasArea | undefined => areas().find((a) => a.id === selectedId);
  const indexOf = (id: string | null): number => areas().findIndex((a) => a.id === id);
  const areaOf = (c: CanvasArea): Area =>
    preview?.id === c.id && preview.area ? preview.area : c.area;
  const correctPointOf = (c: CanvasArea): Pt | null =>
    preview?.id === c.id && preview.correctPoint !== undefined
      ? preview.correctPoint
      : (c.correctPoint ?? null);
  const pointsOfChosen = (c: CanvasArea): Pt[] => {
    const cp = correctPointOf(c);
    return [...pointsOf(areaOf(c)), ...(cp ? [cp] : [])];
  };
  const clampPt = (p: Pt): Pt => {
    const { width, height } = size();
    return { x: clamp(Math.round(p.x), 0, width), y: clamp(Math.round(p.y), 0, height) };
  };
  const snapPt = (p: Pt): Pt =>
    view.snap
      ? { x: Math.round(p.x / view.step) * view.step, y: Math.round(p.y / view.step) * view.step }
      : p;
  const say = (key: string, params?: Record<string, string | number>) => {
    options.announce(t(key, params));
  };
  const emitView = () => {
    options.onView?.({ ...view });
  };

  // Position object: the rows are objects, placed with T (walkthrough graphic 2026-12-24, K3).
  const objects = (): boolean => state?.kind === 'position-object';
  const word = (key: string): string => (objects() ? `${key}.object` : key);

  function chooseArea(id: string | null, announce = true): void {
    selectedId = id;
    pointIndex = 0;
    const c = selected();
    if (!c) {
      mode = pending.length > 0 ? 'draw' : 'free';
      options.onSelect(null);
      render();
      return;
    }
    pending = [];
    if (c.placed === false) {
      mode = 'draw';
      drawingFor = c.id;
      if (announce) say(word('editor.graphic.canvas.said.drawing'), { n: indexOf(c.id) + 1 });
    } else {
      mode = 'area';
      drawingFor = null;
      if (announce) say(word('editor.graphic.canvas.said.areaSelected'), { n: indexOf(c.id) + 1 });
    }
    options.onSelect(c.id);
    render();
  }

  function finishDrawing(extra?: { correctPoint?: Pt }): void {
    const area = areaFromPoints(pending);
    if (!area) {
      say('editor.graphic.canvas.said.needPoint');
      return;
    }
    const first = pending[0] as Pt;
    const target = drawingFor;
    pending = [];
    drawingFor = null;
    mode = 'free';
    options.onDraw({
      area,
      targetId: target,
      ...(extra?.correctPoint
        ? { correctPoint: extra.correctPoint }
        : state?.kind === 'select-point'
          ? { correctPoint: first }
          : {}),
    });
    render();
  }

  function abortDrawing(): void {
    pending = [];
    drawingFor = null;
    rubberTo = null;
    mode = selected() && selected()?.placed !== false ? 'area' : 'free';
    say('editor.graphic.canvas.said.cancelled');
    render();
  }

  function commit(change: { id: string; area?: Area; correctPoint?: Pt | null }): void {
    preview = null;
    options.onChange(change);
  }

  function scrollToPen(p: Pt): void {
    if (view.zoom === 100) return;
    const k = view.zoom / 100;
    const margin = 24;
    const left = p.x * k;
    const top = p.y * k;
    if (left < stage.scrollLeft + margin) stage.scrollLeft = Math.max(0, left - margin);
    else if (left > stage.scrollLeft + stage.clientWidth - margin && stage.clientWidth > 0)
      stage.scrollLeft = left - stage.clientWidth + margin;
    if (top < stage.scrollTop + margin) stage.scrollTop = Math.max(0, top - margin);
    else if (top > stage.scrollTop + stage.clientHeight - margin && stage.clientHeight > 0)
      stage.scrollTop = top - stage.clientHeight + margin;
  }

  // ---- drawing ----------------------------------------------------------------------------------
  function shapeElement(area: Area, extra: string, id?: string): SVGElement {
    const cls = `qe-canvas-area ${extra}`.trim();
    const { width, height } = size();
    let el: SVGElement;
    const b = bounds(area);
    switch (area.shape) {
      case 'rect':
        el = s(
          'rect',
          { x: b.left, y: b.top, width: b.right - b.left, height: b.bottom - b.top },
          cls,
        );
        break;
      case 'circle': {
        const c = area.points[0] as Pt;
        el = s('circle', { cx: c.x, cy: c.y, r: area.r ?? 0 }, cls);
        break;
      }
      case 'ellipse': {
        const c = area.points[0] as Pt;
        el = s('ellipse', { cx: c.x, cy: c.y, rx: area.rx ?? 0, ry: area.ry ?? 0 }, cls);
        break;
      }
      case 'poly':
        el = s(
          'polygon',
          { points: area.points.map((p) => `${String(p.x)},${String(p.y)}`).join(' ') },
          cls,
        );
        break;
      default:
        el = s('rect', { x: 0, y: 0, width, height }, cls);
    }
    if (id !== undefined) el.setAttribute('data-area-id', id);
    return el;
  }

  function render(): void {
    if (!state) return;
    const { image } = state;
    const k = view.zoom / 100;
    svg.setAttribute('viewBox', `0 0 ${String(image.width)} ${String(image.height)}`);
    svg.setAttribute('width', String(image.width * k));
    svg.setAttribute('height', String(image.height * k));
    setAttr(
      stage,
      'aria-label',
      t('editor.graphic.canvas.label', { alt: altInSentence(image.alt) }),
    );
    stage.dataset['mode'] = mode;

    // image
    const href = resolveMediaSrc(image.src);
    const img = layers.image.firstElementChild;
    if (img && img.getAttribute('href') === href) {
      img.setAttribute('width', String(image.width));
      img.setAttribute('height', String(image.height));
    } else {
      layers.image.replaceChildren(
        s('image', { href, x: 0, y: 0, width: image.width, height: image.height }),
      );
    }

    // grid
    layers.grid.replaceChildren();
    if (view.grid) {
      for (let x = view.step; x < image.width; x += view.step)
        layers.grid.append(
          s('line', { x1: x, y1: 0, x2: x, y2: image.height }, 'qe-canvas-gridline'),
        );
      for (let y = view.step; y < image.height; y += view.step)
        layers.grid.append(
          s('line', { x1: 0, y1: y, x2: image.width, y2: y }, 'qe-canvas-gridline'),
        );
    }

    // areas: the first one wins on overlap, so it is drawn last (on top)
    layers.areas.replaceChildren();
    const list = areas();
    const onlyPlaceholder = list.length === 1 && list[0]?.placed === false;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const c = list[i] as CanvasArea;
      const placed = c.placed !== false;
      if (!placed && !onlyPlaceholder) continue;
      const cls = [
        placed ? '' : 'qe-canvas-area-placeholder',
        c.correct ? 'qe-canvas-area-correct' : '',
        c.scoring ? 'qe-canvas-area-scoring' : '',
        c.id === selectedId ? 'qe-canvas-area-selected' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const el = shapeElement(areaOf(c), cls, placed ? c.id : undefined);
      if (!placed) {
        el.setAttribute('pointer-events', 'none');
        const b = bounds(areaOf(c));
        const label = s(
          'text',
          { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 },
          'qe-canvas-placeholder-text',
        );
        label.textContent = t('editor.graphic.canvas.notDrawn');
        label.setAttribute('pointer-events', 'none');
        layers.areas.append(el, label);
      } else layers.areas.append(el);
    }

    // pairs and pieces
    layers.links.replaceChildren();
    for (const pair of state.pairs ?? []) {
      const a = list.find((c) => c.id === pair.from);
      const b = list.find((c) => c.id === pair.to);
      if (!a || !b || a.placed === false || b.placed === false) continue;
      const p = interior(areaOf(a), size());
      const q = interior(areaOf(b), size());
      layers.links.append(s('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y }, 'qe-canvas-pair'));
    }
    for (const piece of state.pieces ?? []) {
      const on = list.find((c) => c.id === piece.areaId);
      if (!on || on.placed === false) continue;
      const p = interior(areaOf(on), size());
      const label = s('text', { x: p.x, y: p.y }, 'qe-canvas-piece');
      label.textContent = piece.label;
      layers.links.append(label);
    }

    // numbers
    layers.numbers.replaceChildren();
    for (const c of list) {
      if (c.number === undefined || c.placed === false) continue;
      const p = interior(areaOf(c), size());
      const label = s('text', { x: p.x, y: p.y }, 'qe-canvas-number');
      label.textContent = String(c.number);
      layers.numbers.append(label);
    }

    // correct points
    layers.points.replaceChildren();
    for (const c of list) {
      const cp = correctPointOf(c);
      if (!cp || c.placed === false) continue;
      const r = 6;
      const g = s('g', {}, 'qe-canvas-correct-point');
      g.append(
        s('line', { x1: cp.x - r, y1: cp.y - r, x2: cp.x + r, y2: cp.y + r }),
        s('line', { x1: cp.x - r, y1: cp.y + r, x2: cp.x + r, y2: cp.y - r }),
      );
      layers.points.append(g);
    }

    // handles of the chosen area
    layers.handles.replaceChildren();
    const c = selected();
    if (c && c.placed !== false && (mode === 'area' || mode === 'point')) {
      const pts = pointsOfChosen(c);
      const own = pointsOf(areaOf(c)).length;
      const hr = 5 / k;
      pts.forEach((p, i) => {
        const correct = i >= own;
        layers.handles.append(
          s(
            correct ? 'circle' : 'rect',
            correct
              ? { cx: p.x, cy: p.y, r: hr, 'data-handle': i }
              : { x: p.x - hr, y: p.y - hr, width: hr * 2, height: hr * 2, 'data-handle': i },
            `qe-canvas-handle${correct ? ' qe-canvas-handle-correct' : ''}${
              mode === 'point' && i === pointIndex ? ' qe-canvas-handle-chosen' : ''
            }`,
          ),
        );
      });
      const a = areaOf(c);
      if (a.shape === 'poly') {
        a.points.forEach((p, i) => {
          const n = a.points[(i + 1) % a.points.length] as Pt;
          layers.handles.append(
            s(
              'circle',
              { cx: (p.x + n.x) / 2, cy: (p.y + n.y) / 2, r: hr * 0.7, 'data-insert': i },
              'qe-canvas-insert',
            ),
          );
        });
      }
    }

    // rubber band, pending points and the pen
    layers.rubber.replaceChildren();
    layers.pen.replaceChildren();
    const target = rubberTo ?? pen;
    if (mouse?.kind === 'rubber' && rubberTo) {
      const r = rectArea(mouse.start, rubberTo);
      layers.rubber.append(shapeElement(r, 'qe-canvas-rubber'));
    } else if (mode === 'draw' && pending.length > 0) {
      const all = [...pending, target];
      if (pending.length === 1)
        layers.rubber.append(shapeElement(rectArea(pending[0] as Pt, target), 'qe-canvas-rubber'));
      else
        layers.rubber.append(
          s(
            'polygon',
            { points: all.map((p) => `${String(p.x)},${String(p.y)}`).join(' ') },
            'qe-canvas-rubber qe-canvas-area',
          ),
        );
      for (const p of pending)
        layers.rubber.append(s('circle', { cx: p.x, cy: p.y, r: 4 / k }, 'qe-canvas-pending'));
    }
    if (mode === 'free' || mode === 'draw') {
      layers.pen.append(
        s('line', { x1: pen.x, y1: 0, x2: pen.x, y2: image.height }, 'qe-canvas-cross'),
        s('line', { x1: 0, y1: pen.y, x2: image.width, y2: pen.y }, 'qe-canvas-cross'),
        s('circle', { cx: pen.x, cy: pen.y, r: 3 / k }, 'qe-canvas-pen'),
      );
    }

    // pen line
    setText(posText, t('editor.graphic.canvas.pen', { x: pen.x, y: pen.y }));
    const n = indexOf(selectedId) + 1;
    const sel = selected();
    const hint =
      mode === 'free'
        ? t(word('editor.graphic.canvas.hint.free'), { step: view.step })
        : mode === 'draw' && objects() && pending.length === 0
          ? t('editor.graphic.canvas.hint.objectNotPlaced', { n })
          : mode === 'draw'
            ? t('editor.graphic.canvas.hint.draw', { count: pending.length })
            : mode === 'area'
              ? t(word('editor.graphic.canvas.hint.area'), { n })
              : t('editor.graphic.canvas.hint.point', {
                  i: pointIndex + 1,
                  n: sel ? pointsOfChosen(sel).length : 0,
                  area: n,
                });
    setText(hintText, hint);
    if (stepSelect.value !== String(view.step)) stepSelect.value = String(view.step);
    snapBox.checked = view.snap;
    gridBox.checked = view.grid;
    if (zoomSelect.value !== String(view.zoom)) zoomSelect.value = String(view.zoom);
  }

  // ---- keyboard ---------------------------------------------------------------------------------
  const ARROWS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  function setPen(p: Pt): void {
    pen = clampPt(p);
    scrollToPen(pen);
    render();
  }

  function removePoint(c: CanvasArea): void {
    const a = areaOf(c);
    if (a.shape !== 'poly') return;
    if (a.points.length <= 3) {
      say('editor.graphic.canvas.said.minPoints');
      return;
    }
    const next: Area = { ...a, points: a.points.filter((_, i) => i !== pointIndex) };
    pointIndex = Math.min(pointIndex, next.points.length - 1);
    if (pointIndex < 0) pointIndex = 0;
    commit({ id: c.id, area: next });
    say('editor.graphic.canvas.said.pointRemoved', { count: next.points.length });
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.target !== stage) return;
    const c = selected();
    const ctrl = e.ctrlKey || e.metaKey;
    const arrow = ARROWS[e.key];
    const handled = (): void => {
      e.preventDefault();
      e.stopPropagation();
    };

    // keys that belong to the host
    if (e.key === 'F10' && e.shiftKey) {
      handled();
      options.onCommand('row-menu', { areaId: selectedId });
      return;
    }
    if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && c) {
      handled();
      options.onCommand(e.key === 'ArrowUp' ? 'row-up' : 'row-down', { areaId: selectedId });
      return;
    }
    if (e.key === 'F2' && c) {
      handled();
      options.onCommand('to-row', { areaId: selectedId });
      return;
    }
    if (e.key === 'Enter' && ctrl && c && (mode === 'area' || mode === 'point')) {
      handled();
      options.onCommand('mark-correct', { areaId: selectedId });
      return;
    }

    if (arrow) {
      handled();
      const [ux, uy] = arrow;
      if (mode === 'free' || mode === 'draw') {
        const amount = ctrl ? 1 : view.step * (e.shiftKey ? 5 : 1);
        const next = { x: pen.x + ux * amount, y: pen.y + uy * amount };
        const clamped = clampPt(next);
        if (clamped.x !== next.x || clamped.y !== next.y) say('editor.graphic.canvas.said.edge');
        setPen(clamped);
        return;
      }
      if (!c) return;
      const amount = ctrl ? 1 : view.step;
      if (mode === 'area') {
        if (e.shiftKey && !ctrl) {
          const next = resize(areaOf(c), ux * amount, uy * amount);
          if (!next) say('editor.graphic.canvas.said.resizedPointByPoint');
          else {
            preview = { id: c.id, area: next };
            commit({ id: c.id, area: next });
          }
          return;
        }
        const moved = translate(areaOf(c), ux * amount, uy * amount, size());
        const cp = correctPointOf(c);
        // the correct point travels with its area
        const dx =
          moved.points[0] && areaOf(c).points[0]
            ? moved.points[0].x - (areaOf(c).points[0] as Pt).x
            : 0;
        const dy =
          moved.points[0] && areaOf(c).points[0]
            ? moved.points[0].y - (areaOf(c).points[0] as Pt).y
            : 0;
        commit({
          id: c.id,
          area: moved,
          ...(cp ? { correctPoint: clampPt({ x: cp.x + dx, y: cp.y + dy }) } : {}),
        });
        scrollToPen(moved.points[0] ?? pen);
        return;
      }
      // point
      const pts = pointsOfChosen(c);
      const p = pts[pointIndex];
      if (!p) return;
      const to = clampPt({ x: p.x + ux * amount, y: p.y + uy * amount });
      const own = pointsOf(areaOf(c)).length;
      if (pointIndex >= own) commit({ id: c.id, correctPoint: to });
      else commit({ id: c.id, area: movePoint(areaOf(c), pointIndex, to) });
      scrollToPen(to);
      return;
    }

    // keys 1 to 9 choose an area
    if (/^[1-9]$/.test(e.key) && !ctrl && !e.altKey) {
      handled();
      const n = Number(e.key);
      const target = areas()[n - 1];
      if (!target) say('editor.graphic.canvas.said.noArea', { n });
      else chooseArea(target.id);
      return;
    }

    switch (e.key) {
      case ' ':
        if (mode === 'free' || mode === 'draw') {
          handled();
          const p = clampPt(snapPt(pen));
          pending.push(p);
          mode = 'draw';
          say('editor.graphic.canvas.said.pointSet', { n: pending.length, x: p.x, y: p.y });
          render();
        }
        return;
      case 'Enter':
        handled();
        if (mode === 'draw') finishDrawing();
        else if (mode === 'free') say('editor.graphic.canvas.said.needPoint');
        else options.onCommand('to-row', { areaId: selectedId });
        return;
      case 'Backspace':
        handled();
        if (mode === 'draw' && pending.length > 0) {
          pending.pop();
          if (pending.length === 0 && drawingFor === null) mode = 'free';
          render();
        } else if (mode === 'point' && c) removePoint(c);
        return;
      case 'Delete':
        handled();
        if (mode === 'area' && c) options.onDelete(c.id);
        else if (mode === 'point' && c) removePoint(c);
        return;
      case 'Escape':
        handled();
        if (mode === 'draw' && (pending.length > 0 || drawingFor !== null)) abortDrawing();
        else if (mode === 'point') {
          mode = 'area';
          render();
        } else if (c) options.onCommand('to-row', { areaId: selectedId });
        else options.onCommand('to-atom', {});
        return;
      case 'PageDown':
      case 'PageUp':
        handled();
        if (!c) return;
        if (mode === 'area') {
          const pts = pointsOfChosen(c);
          if (pts.length === 0) return;
          pointIndex = e.key === 'PageDown' ? 0 : pts.length - 1;
          mode = 'point';
        } else if (mode === 'point') {
          const pts = pointsOfChosen(c);
          pointIndex = clamp(pointIndex + (e.key === 'PageDown' ? 1 : -1), 0, pts.length - 1);
        } else return;
        {
          const pts = pointsOfChosen(c);
          const p = pts[pointIndex];
          if (p) scrollToPen(p);
          say('editor.graphic.canvas.said.pointSelected', { i: pointIndex + 1, n: pts.length });
        }
        render();
        return;
      case 'Home':
        if (mode === 'point') {
          handled();
          mode = 'area';
          render();
        }
        return;
      case 'Insert':
      case '+':
        if (mode === 'point' && c) {
          handled();
          const a = areaOf(c);
          if (a.shape !== 'poly' || pointIndex >= a.points.length) return;
          const p = a.points[pointIndex] as Pt;
          const n = a.points[(pointIndex + 1) % a.points.length] as Pt;
          const mid = { x: Math.round((p.x + n.x) / 2), y: Math.round((p.y + n.y) / 2) };
          const points = [...a.points];
          points.splice(pointIndex + 1, 0, mid);
          pointIndex += 1;
          commit({ id: c.id, area: { ...a, points } });
          say('editor.graphic.canvas.said.pointInserted', { count: points.length });
        }
        return;
      case 't':
      case 'T':
        if (!ctrl && !e.altKey) {
          handled();
          if (mode === 'area' && c && correctPointOf(c)) {
            pointIndex = pointsOfChosen(c).length - 1;
            mode = 'point';
            say('editor.graphic.canvas.said.pointSelected', {
              i: pointIndex + 1,
              n: pointsOfChosen(c).length,
            });
            render();
          } else if (mode === 'free' || mode === 'draw' || mode === 'area') {
            options.onCommand('correct-point', {
              x: pen.x,
              y: pen.y,
              areaId: mode === 'area' ? selectedId : null,
            });
          }
        }
        return;
      default:
    }
  }

  // ---- mouse ------------------------------------------------------------------------------------
  function toImage(e: MouseEvent): Pt {
    const rect = svg.getBoundingClientRect();
    const { width, height } = size();
    const sx = rect.width > 0 ? width / rect.width : 1;
    const sy = rect.height > 0 ? height / rect.height : 1;
    return clampPt({ x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy });
  }

  function onPointerDown(e: MouseEvent): void {
    if (!state) return;
    stage.focus({ preventScroll: true }); // R8: a click on the picture keeps the focus in the page
    const target = e.target instanceof Element ? e.target : null;
    const p = toImage(e);
    const handle = target?.closest('[data-handle]');
    const insert = target?.closest('[data-insert]');
    const areaEl = target?.closest('[data-area-id]');
    const c = selected();
    if (handle && c) {
      pointIndex = Number(handle.getAttribute('data-handle'));
      mode = 'point';
      mouse = { kind: 'handle', start: p, area: c, index: pointIndex, moved: false };
      render();
      return;
    }
    if (insert && c) {
      const a = areaOf(c);
      const i = Number(insert.getAttribute('data-insert'));
      if (a.shape === 'poly') {
        const q = a.points[i] as Pt;
        const n = a.points[(i + 1) % a.points.length] as Pt;
        const points = [...a.points];
        points.splice(i + 1, 0, { x: Math.round((q.x + n.x) / 2), y: Math.round((q.y + n.y) / 2) });
        pointIndex = i + 1;
        mode = 'point';
        commit({ id: c.id, area: { ...a, points } });
        say('editor.graphic.canvas.said.pointInserted', { count: points.length });
      }
      return;
    }
    if (areaEl && !(mode === 'draw' && pending.length > 0)) {
      const id = areaEl.getAttribute('data-area-id');
      const hitArea = areas().find((a) => a.id === id);
      if (hitArea) {
        if (hitArea.id !== selectedId) chooseArea(hitArea.id, false);
        mouse = { kind: 'area', start: p, area: hitArea, moved: false };
        return;
      }
    }
    if (state.kind === 'position-object') {
      options.onCommand('correct-point', { x: p.x, y: p.y, areaId: selectedId });
      return;
    }
    // empty place: a rubber band or a point of a free shape
    mouse = { kind: 'rubber', start: p, moved: false };
    try {
      svg.setPointerCapture((e as PointerEvent).pointerId);
    } catch {
      /* not every environment can capture */
    }
  }

  function onPointerMove(e: MouseEvent): void {
    if (!mouse || !state) return;
    const p = toImage(e);
    const dist = Math.hypot(p.x - mouse.start.x, p.y - mouse.start.y);
    if (mouse.kind === 'rubber') {
      if (dist > 5) mouse.moved = true;
      if (mouse.moved) {
        rubberTo = view.snap ? snapPt(p) : p;
        render();
      }
      return;
    }
    if (dist > 2) mouse.moved = true;
    if (!mouse.moved || !mouse.area) return;
    const c = mouse.area;
    if (mouse.kind === 'area') {
      const moved = translate(c.area, p.x - mouse.start.x, p.y - mouse.start.y, size());
      const first = c.area.points[0];
      const cp = c.correctPoint ?? null;
      const dx = first && moved.points[0] ? moved.points[0].x - first.x : 0;
      const dy = first && moved.points[0] ? moved.points[0].y - first.y : 0;
      preview = {
        id: c.id,
        area: moved,
        ...(cp ? { correctPoint: { x: cp.x + dx, y: cp.y + dy } } : {}),
      };
    } else if (mouse.index !== undefined) {
      const to = view.snap ? snapPt(p) : p;
      const own = pointsOf(c.area).length;
      preview =
        mouse.index >= own
          ? { id: c.id, correctPoint: to }
          : { id: c.id, area: movePoint(c.area, mouse.index, to) };
    }
    render();
  }

  function onPointerUp(e: MouseEvent): void {
    const m = mouse;
    mouse = null;
    if (!m || !state) return;
    const p = toImage(e);
    if (m.kind === 'rubber') {
      rubberTo = null;
      if (m.moved) {
        const a = rectArea(snapPt(m.start), snapPt(p));
        const target = drawingFor;
        pending = [];
        drawingFor = null;
        mode = 'free';
        options.onDraw({ area: a, targetId: target });
        render();
        return;
      }
      // a click: a point of a free shape
      if (selectedId !== null && mode !== 'draw') {
        selectedId = null;
        options.onSelect(null);
      }
      const q = snapPt(p);
      const last = pending[pending.length - 1];
      if (last && Math.hypot(q.x - last.x, q.y - last.y) <= 4) {
        render();
        return;
      }
      const firstPoint = pending[0];
      if (
        firstPoint &&
        pending.length >= 3 &&
        Math.hypot(q.x - firstPoint.x, q.y - firstPoint.y) <= 8
      ) {
        finishDrawing();
        return;
      }
      pending.push(q);
      pen = q;
      mode = 'draw';
      say('editor.graphic.canvas.said.pointSet', { n: pending.length, x: q.x, y: q.y });
      render();
      return;
    }
    if (m.moved && preview) {
      const done = preview;
      preview = null;
      options.onChange(done);
    } else preview = null;
    render();
  }

  function onDoubleClick(e: MouseEvent): void {
    if (!state) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('[data-handle], [data-insert]')) return;
    const p = toImage(e);
    // the first click of the double click set a point: it becomes the middle of the circle
    pending = [];
    mode = 'free';
    const dTarget = drawingFor;
    drawingFor = null;
    mouse = null;
    rubberTo = null;
    options.onDraw({
      area: circleArea(snapPt(p), CIRCLE_RADIUS),
      targetId: dTarget,
      ...(state.kind === 'select-point' ? { correctPoint: snapPt(p) } : {}),
    });
    render();
  }

  function onFocusOut(e: FocusEvent): void {
    const next = e.relatedTarget;
    if (next instanceof Node && stage.contains(next)) return;
    // one lone point disappears when the picture loses the focus
    if (pending.length === 1 && drawingFor === null) {
      pending = [];
      mode = selected() ? 'area' : 'free';
      render();
    }
  }

  stage.addEventListener('keydown', onKeyDown);
  svg.addEventListener('pointerdown', onPointerDown as EventListener);
  svg.addEventListener('pointermove', onPointerMove as EventListener);
  svg.addEventListener('pointerup', onPointerUp as EventListener);
  svg.addEventListener('dblclick', onDoubleClick as EventListener);
  stage.addEventListener('focusout', onFocusOut);
  stage.addEventListener('focus', () => {
    render();
  });
  stepSelect.addEventListener('change', () => {
    view.step = Number(stepSelect.value) as CanvasView['step'];
    emitView();
    render();
  });
  snapBox.addEventListener('change', () => {
    view.snap = snapBox.checked;
    emitView();
    render();
  });
  gridBox.addEventListener('change', () => {
    view.grid = gridBox.checked;
    emitView();
    render();
  });
  zoomSelect.addEventListener('change', () => {
    view.zoom = Number(zoomSelect.value) as CanvasView['zoom'];
    emitView();
    render();
  });
  // keys inside the pen line belong to the controls, not to the page
  penLine.addEventListener('keydown', (e) => {
    e.stopPropagation();
  });

  return {
    element: root,
    stage,
    update(next) {
      const first = state === null;
      state = next;
      if (first) {
        pen = clampPt({ x: next.image.width / 2, y: next.image.height / 2 });
        pen = snapPt(pen);
      }
      if (next.selectedId !== undefined && next.selectedId !== lastHostSelected) {
        lastHostSelected = next.selectedId;
        if (next.selectedId !== selectedId) {
          selectedId = next.selectedId;
          pointIndex = 0;
          const c = selected();
          if (!c) mode = pending.length > 0 ? 'draw' : 'free';
          else if (c.placed === false) {
            mode = 'draw';
            drawingFor = c.id;
          } else mode = 'area';
        }
      }
      if (selectedId !== null && !selected()) {
        selectedId = null;
        mode = pending.length > 0 ? 'draw' : 'free';
      }
      if (drawingFor !== null && !areas().some((a) => a.id === drawingFor)) drawingFor = null;
      // an area that was drawn since the last update is no longer a placeholder to draw for
      const c = selected();
      if (mode === 'draw' && drawingFor !== null && c?.placed !== false && c?.id === drawingFor) {
        drawingFor = null;
        mode = 'area';
      }
      if (mode === 'point') {
        const c2 = selected();
        if (!c2 || pointIndex >= pointsOfChosen(c2).length) mode = c2 ? 'area' : 'free';
      }
      preview = null;
      render();
    },
    focus() {
      stage.focus({ preventScroll: true });
    },
    startPen(areaId) {
      if (areaId === null) {
        selectedId = null;
        mode = 'free';
        options.onSelect(null);
        render();
      } else chooseArea(areaId);
      stage.focus({ preventScroll: true });
    },
    getView: () => ({ ...view }),
    getPen: () => ({ ...pen }),
    destroy() {
      root.remove();
    },
  };
}
