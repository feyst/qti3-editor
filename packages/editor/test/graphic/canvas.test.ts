// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  type AreaCanvasHandle,
  type CanvasArea,
  type CanvasCommand,
  type CanvasState,
  createAreaCanvas,
} from '../../src/view/interactions/graphic/canvas';
import { type Area, circleArea, rectArea } from '../../src/view/interactions/graphic/geometry';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

interface Log {
  draws: { area: Area; targetId: string | null; correctPoint?: { x: number; y: number } }[];
  changes: { id: string; area?: Area; correctPoint?: { x: number; y: number } | null }[];
  selects: (string | null)[];
  deletes: string[];
  commands: {
    command: CanvasCommand;
    payload?: { x?: number; y?: number; areaId?: string | null };
  }[];
  said: string[];
}

const handles: AreaCanvasHandle[] = [];
afterEach(() => {
  for (const h of handles.splice(0)) h.destroy();
});

function setup(areas: CanvasArea[] = [], extra: Partial<CanvasState> = {}) {
  const log: Log = { draws: [], changes: [], selects: [], deletes: [], commands: [], said: [] };
  const host = document.createElement('div');
  document.body.append(host);
  const canvas = createAreaCanvas(host, {
    t,
    announce: (x) => log.said.push(x),
    onDraw: (e) => log.draws.push(e),
    onChange: (e) => log.changes.push(e),
    onSelect: (id) => log.selects.push(id),
    onDelete: (id) => log.deletes.push(id),
    onCommand: (command, payload) =>
      log.commands.push({ command, ...(payload ? { payload } : {}) }),
  });
  handles.push(canvas);
  const state: CanvasState = {
    image: { src: 'images/plant.png', alt: 'A plant', width: 600, height: 380 },
    areas,
    ...extra,
  };
  canvas.update(state);
  const key = (k: string, init: KeyboardEventInit = {}) => {
    canvas.stage.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }),
    );
  };
  const pointer = (
    type: string,
    x: number,
    y: number,
    target: Element = canvas.stage.querySelector('svg') as Element,
  ) => {
    target.dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }),
    );
  };
  return { canvas, log, key, pointer, state, host };
}

const roots: CanvasArea = {
  id: 'A3',
  area: rectArea({ x: 236, y: 266 }, { x: 366, y: 356 }),
  name: 'Roots',
};
const leaves: CanvasArea = {
  id: 'A2',
  area: rectArea({ x: 190, y: 140 }, { x: 412, y: 216 }),
  name: 'Leaves',
};

describe('structure', () => {
  it('is one application with one tab stop, an svg that is hidden from the tree, and a pen line it is described by', () => {
    const { canvas } = setup();
    const { stage } = canvas;
    expect(stage.getAttribute('role')).toBe('application');
    expect(stage.getAttribute('aria-roledescription')).toBe(
      'editor.graphic.canvas.roledescription',
    );
    expect(stage.getAttribute('aria-label')).toContain('"alt":"A plant"');
    expect(stage.tabIndex).toBe(0);
    const svg = stage.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 600 380');
    const described = document.getElementById(stage.getAttribute('aria-describedby') ?? '');
    expect(described?.className).toContain('qe-canvas-penline');
    // the only focusable thing inside the stage is the stage itself
    expect(stage.querySelectorAll('[tabindex]')).toHaveLength(0);
  });
  it('keeps its DOM between updates (R1)', () => {
    const { canvas, state } = setup([roots]);
    const stage = canvas.stage;
    const penline = canvas.element.querySelector('.qe-canvas-penline');
    canvas.update({ ...state, areas: [roots, leaves] });
    expect(canvas.stage).toBe(stage);
    expect(canvas.element.querySelector('.qe-canvas-penline')).toBe(penline);
  });
  it('shows a not drawn area only as the placeholder of a new question', () => {
    const placeholder: CanvasArea = {
      id: 'A1',
      area: rectArea({ x: 225, y: 140 }, { x: 375, y: 240 }),
      placed: false,
    };
    const only = setup([placeholder]);
    expect(only.canvas.stage.querySelector('.qe-canvas-area-placeholder')).not.toBeNull();
    expect(
      only.canvas.stage
        .querySelector('.qe-canvas-area-placeholder')
        ?.getAttribute('pointer-events'),
    ).toBe('none');
    const withOthers = setup([roots, { ...placeholder, id: 'A4' }]);
    expect(withOthers.canvas.stage.querySelectorAll('.qe-canvas-area')).toHaveLength(1);
  });
  it('draws the first area on top (it wins on overlap)', () => {
    const { canvas } = setup([leaves, roots]);
    const ids = [...canvas.stage.querySelectorAll('[data-area-id]')].map((e) =>
      e.getAttribute('data-area-id'),
    );
    expect(ids).toEqual(['A3', 'A2']);
  });
});

describe('pen', () => {
  it('Arrow keys move the pen one step; Shift five steps; Ctrl one pixel', () => {
    const { canvas, key } = setup();
    const start = canvas.getPen();
    key('ArrowRight');
    expect(canvas.getPen()).toEqual({ x: start.x + 10, y: start.y });
    key('ArrowDown', { shiftKey: true });
    expect(canvas.getPen()).toEqual({ x: start.x + 10, y: start.y + 50 });
    key('ArrowLeft', { ctrlKey: true });
    expect(canvas.getPen().x).toBe(start.x + 9);
    key('ArrowUp', { metaKey: true });
    expect(canvas.getPen().y).toBe(start.y + 49);
  });
  it('stays inside the picture', () => {
    const { canvas, key } = setup();
    for (let i = 0; i < 100; i += 1) key('ArrowLeft', { shiftKey: true });
    expect(canvas.getPen().x).toBe(0);
  });
  it('the step control changes the step; snap puts points on the step grid', () => {
    const { canvas, key, log } = setup();
    const step = canvas.element.querySelector<HTMLSelectElement>('.qe-canvas-step');
    if (!step) throw new Error('no step');
    step.value = '20';
    step.dispatchEvent(new Event('change'));
    expect(canvas.getView().step).toBe(20);
    const snap = canvas.element.querySelector<HTMLInputElement>('[data-control-id="graphic.snap"]');
    if (!snap) throw new Error('no snap');
    snap.checked = true;
    snap.dispatchEvent(new Event('change'));
    key('ArrowRight', { ctrlKey: true }); // 301
    key(' ');
    expect(log.said.at(-1)).toContain('"x":300');
  });
});

describe('pen in a large picture', () => {
  it('[WCAG 2.4.7 | WCAG 2.1.1] the view follows the pen at 100% when the picture is larger than the stage', () => {
    const { canvas, key } = setup([], {
      image: { src: 'images/map.png', alt: 'A map', width: 1600, height: 1200 },
    });
    Object.defineProperties(canvas.stage, {
      clientWidth: { value: 500 },
      clientHeight: { value: 400 },
      scrollLeft: { value: 0, writable: true },
      scrollTop: { value: 0, writable: true },
    });
    // The pen starts in the middle (800, 600): the first step brings it into view.
    key('ArrowDown');
    expect(canvas.stage.scrollLeft).toBeGreaterThan(300);
    expect(canvas.stage.scrollTop).toBeGreaterThan(200);
    const top = canvas.stage.scrollTop;
    for (let i = 0; i < 5; i += 1) key('ArrowDown');
    expect(canvas.stage.scrollTop).toBe(top + 50);
  });
});

describe('drawing', () => {
  it('Space sets points; Enter finishes: one point is a circle, two a rectangle, three a free shape', () => {
    const one = setup();
    one.key(' ');
    one.key('Enter');
    expect(one.log.draws[0]?.area).toMatchObject({ shape: 'circle', r: 30 });

    const two = setup();
    two.key(' ');
    two.key('ArrowRight', { shiftKey: true });
    two.key('ArrowDown', { shiftKey: true });
    two.key(' ');
    two.key('Enter');
    expect(two.log.draws[0]?.area.shape).toBe('rect');

    const three = setup();
    three.key(' ');
    three.key('ArrowRight', { shiftKey: true });
    three.key(' ');
    three.key('ArrowDown', { shiftKey: true });
    three.key(' ');
    three.key('Enter');
    expect(three.log.draws[0]?.area).toMatchObject({ shape: 'poly' });
    expect(three.log.draws[0]?.area.points).toHaveLength(3);
  });
  it('Enter without points only says so', () => {
    const { key, log } = setup();
    key('Enter');
    expect(log.draws).toHaveLength(0);
    expect(log.said.at(-1)).toBe('editor.graphic.canvas.said.needPoint');
  });
  it('Backspace takes the last point back; Esc cancels the drawing, then goes to the atom', () => {
    const { key, log } = setup();
    key(' ');
    key('ArrowRight');
    key(' ');
    key('Backspace');
    expect(log.said.at(-1)).toContain('pointSet');
    key('Enter');
    expect(log.draws[0]?.area.shape).toBe('circle'); // one point was left
    key(' ');
    key('Escape');
    expect(log.said.at(-1)).toBe('editor.graphic.canvas.said.cancelled');
    key('Escape');
    expect(log.commands.at(-1)?.command).toBe('to-atom');
  });
  it('select point: the first point is the correct point of a drawn circle', () => {
    const { key, log } = setup([], { kind: 'select-point' });
    key(' ');
    key('Enter');
    expect(log.draws[0]?.correctPoint).toBeDefined();
  });
  it('a drawing for a not drawn area carries its id (F2 on a row)', () => {
    const placeholder: CanvasArea = {
      id: 'A1',
      area: rectArea({ x: 225, y: 140 }, { x: 375, y: 240 }),
      placed: false,
    };
    const { canvas, key, log } = setup([placeholder]);
    canvas.startPen('A1');
    expect(canvas.stage.dataset['mode']).toBe('draw');
    key(' ');
    key('ArrowRight', { shiftKey: true });
    key(' ');
    key('Enter');
    expect(log.draws[0]?.targetId).toBe('A1');
  });
});

describe('areas', () => {
  it('keys 1 to 9 choose an area and move to area mode; no such area says so', () => {
    const { canvas, key, log } = setup([leaves, roots]);
    key('2');
    expect(log.selects.at(-1)).toBe('A3');
    expect(canvas.stage.dataset['mode']).toBe('area');
    key('9');
    expect(log.said.at(-1)).toContain('noArea');
  });
  it('arrows move the area, Shift resizes a rectangle, Ctrl is one pixel', () => {
    const { key, log } = setup([roots]);
    key('1');
    key('ArrowRight');
    expect(log.changes.at(-1)?.area?.points[0]).toEqual({ x: 246, y: 266 });
    key('ArrowDown', { ctrlKey: true });
    expect(log.changes.at(-1)?.area?.points[0]).toEqual({ x: 236, y: 267 });
    key('ArrowRight', { shiftKey: true });
    expect(log.changes.at(-1)?.area?.points[1]).toEqual({ x: 376, y: 356 });
  });
  it('Shift+arrows on a circle change the radius; on a free shape they say it is resized point by point', () => {
    const circle: CanvasArea = { id: 'C', area: circleArea({ x: 100, y: 100 }, 30) };
    const c = setup([circle]);
    c.key('1');
    c.key('ArrowRight', { shiftKey: true });
    expect(c.log.changes.at(-1)?.area?.r).toBe(40);
    const poly: CanvasArea = {
      id: 'P',
      area: {
        shape: 'poly',
        unit: 'px',
        points: [
          { x: 10, y: 10 },
          { x: 60, y: 10 },
          { x: 30, y: 50 },
        ],
      },
    };
    const p = setup([poly]);
    p.key('1');
    p.key('ArrowRight', { shiftKey: true });
    expect(p.log.changes).toHaveLength(0);
    expect(p.log.said.at(-1)).toBe('editor.graphic.canvas.said.resizedPointByPoint');
  });
  it('Delete removes the area; Esc, Enter and F2 go to the row; Ctrl+Enter marks it correct; Alt+Shift+arrows move the row', () => {
    const { key, log } = setup([roots]);
    key('1');
    key('Escape');
    key('Enter');
    key('F2');
    expect(log.commands.map((c) => c.command)).toEqual(['to-row', 'to-row', 'to-row']);
    key('Enter', { ctrlKey: true });
    key('ArrowUp', { altKey: true, shiftKey: true });
    key('ArrowDown', { altKey: true, shiftKey: true });
    key('F10', { shiftKey: true });
    expect(log.commands.slice(3).map((c) => c.command)).toEqual([
      'mark-correct',
      'row-up',
      'row-down',
      'row-menu',
    ]);
    key('Delete');
    expect(log.deletes).toEqual(['A3']);
  });
  it('T is the correct point at the pen; in an area it goes to its correct point', () => {
    const { canvas, key, log } = setup([{ ...roots, correctPoint: { x: 300, y: 300 } }], {
      kind: 'select-point',
    });
    key('t');
    expect(log.commands.at(-1)).toMatchObject({
      command: 'correct-point',
      payload: { x: canvas.getPen().x },
    });
    key('1');
    key('t');
    expect(canvas.stage.dataset['mode']).toBe('point');
    expect(log.said.at(-1)).toContain('"i":3');
  });
});

describe('points', () => {
  const poly: CanvasArea = {
    id: 'P',
    area: {
      shape: 'poly',
      unit: 'px',
      points: [
        { x: 10, y: 10 },
        { x: 60, y: 10 },
        { x: 60, y: 60 },
        { x: 10, y: 60 },
      ],
    },
  };
  it('Page Down goes to the first point, Page Up to the last; arrows move a point; Home goes back to the area', () => {
    const { canvas, key, log } = setup([poly]);
    key('1');
    key('PageDown');
    expect(canvas.stage.dataset['mode']).toBe('point');
    key('ArrowRight');
    expect(log.changes.at(-1)?.area?.points[0]).toEqual({ x: 20, y: 10 });
    key('PageDown');
    expect(log.said.at(-1)).toContain('"i":2');
    key('Home');
    expect(canvas.stage.dataset['mode']).toBe('area');
    key('PageUp');
    expect(log.said.at(-1)).toContain('"i":4');
    key('Escape');
    expect(canvas.stage.dataset['mode']).toBe('area');
  });
  it('Insert adds a point halfway; Delete and Backspace remove one but keep three', () => {
    const { key, log } = setup([poly]);
    key('1');
    key('PageDown');
    key('Insert');
    expect(log.changes.at(-1)?.area?.points).toHaveLength(5);
    expect(log.changes.at(-1)?.area?.points[1]).toEqual({ x: 35, y: 10 });
    const tri: CanvasArea = {
      id: 'T',
      area: {
        shape: 'poly',
        unit: 'px',
        points: [
          { x: 10, y: 10 },
          { x: 60, y: 10 },
          { x: 30, y: 50 },
        ],
      },
    };
    const t3 = setup([tri]);
    t3.key('1');
    t3.key('PageDown');
    t3.key('Delete');
    expect(t3.log.changes).toHaveLength(0);
    expect(t3.log.said.at(-1)).toBe('editor.graphic.canvas.said.minPoints');
  });
  it('a rectangle has two points; a circle two (centre, edge)', () => {
    const { key, log } = setup([{ id: 'C', area: circleArea({ x: 100, y: 100 }, 30) }]);
    key('1');
    key('PageDown');
    key('PageDown');
    key('ArrowRight');
    expect(log.changes.at(-1)?.area?.r).toBe(40);
    key('PageDown');
    expect(log.said.at(-1)).toContain('"i":2'); // there is no third point
  });
});

describe('mouse', () => {
  it('a drag longer than 5 px draws a rectangle', () => {
    const { pointer, log, canvas } = setup();
    pointer('pointerdown', 50, 60);
    pointer('pointermove', 120, 140);
    pointer('pointerup', 120, 140);
    expect(log.draws[0]?.area).toMatchObject({ shape: 'rect' });
    expect(document.activeElement).toBe(canvas.stage);
  });
  it('clicks set the points of a free shape; a click near the first point closes it; a click within 4 px of the last does not count', () => {
    const { pointer, log } = setup();
    for (const [x, y] of [
      [50, 50],
      [150, 50],
      [150, 150],
    ] as const) {
      pointer('pointerdown', x, y);
      pointer('pointerup', x, y);
    }
    pointer('pointerdown', 152, 151);
    pointer('pointerup', 152, 151); // too near the last point
    expect(log.draws).toHaveLength(0);
    pointer('pointerdown', 53, 52); // near the first: close
    pointer('pointerup', 53, 52);
    expect(log.draws[0]?.area).toMatchObject({ shape: 'poly' });
    expect(log.draws[0]?.area.points).toHaveLength(3);
  });
  it('a double click draws a circle (and a correct point with select point)', () => {
    const plain = setup();
    plain.pointer('pointerdown', 200, 200);
    plain.pointer('pointerup', 200, 200);
    plain.pointer('dblclick', 200, 200);
    expect(plain.log.draws.at(-1)?.area).toMatchObject({ shape: 'circle', r: 30 });
    const sp = setup([], { kind: 'select-point' });
    sp.pointer('dblclick', 200, 200);
    expect(sp.log.draws.at(-1)?.correctPoint).toEqual({ x: 200, y: 200 });
  });
  it('dragging an area moves it and reports one change when the gesture ends', () => {
    const { canvas, pointer, log } = setup([roots]);
    const el = canvas.stage.querySelector('[data-area-id="A3"]') as Element;
    pointer('pointerdown', 300, 300, el);
    pointer('pointermove', 320, 310);
    expect(log.changes).toHaveLength(0);
    pointer('pointerup', 320, 310);
    expect(log.changes).toHaveLength(1);
    expect(log.changes[0]?.area?.points[0]).toEqual({ x: 256, y: 276 });
    expect(log.selects.at(-1)).toBe('A3');
  });
  it('position object: a click on the stage places the object there', () => {
    const { pointer, log } = setup([], { kind: 'position-object' });
    pointer('pointerdown', 146, 152);
    expect(log.commands.at(-1)).toMatchObject({
      command: 'correct-point',
      payload: { x: 146, y: 152 },
    });
  });
  it('one lone point disappears when the picture loses the focus', () => {
    const { pointer, canvas } = setup();
    pointer('pointerdown', 50, 50);
    pointer('pointerup', 50, 50);
    expect(canvas.stage.dataset['mode']).toBe('draw');
    canvas.stage.dispatchEvent(new FocusEvent('focusout', { relatedTarget: null, bubbles: true }));
    expect(canvas.stage.dataset['mode']).toBe('free');
  });
});
